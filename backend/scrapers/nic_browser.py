"""
Headless-browser reader for NIC eProcurement portals on the new GePNIC 2.x interface.

In late 2026 NIC replaced the server-rendered home page of every eProcurement
portal (mahatenders.gov.in, etenders.hry.nic.in, eprocure.gov.in, ...) with a
JavaScript single-page app. The "Latest Tenders" box and each tender's detail
page now only exist after the page's own scripts have run, so this module opens
the portal in headless Chromium (Playwright) and does what a visitor does:

  1. Open the portal's classic `/nicgep/app` (or `/eprocure/app`) page and click
     its "Home" link. The page's script knows where the new home lives — the
     domain root on most portals, `/nggepnic/` on eprocure.gov.in — so this
     works without hardcoding per-portal paths.
  2. Read the 10 rows of the "Latest Tenders" box (`<latest-tenders>` element).
  3. For each row: click its title, press "Expand All" on the detail page so
     every section is rendered, and keep the page HTML. Then go back home for
     the next row.

Only rendered page HTML leaves this module; parsing into Tender items stays in
`scrapers.spiders.generic_tender_spider`, so it can be tested against saved
pages without a browser.

Playwright's sync API is used, and `collect_latest_tenders()` is meant to run in
a worker thread (the spider calls it through `asyncio.to_thread`): the sync API
refuses to run on a thread that already has an asyncio loop, which Scrapy's
reactor thread does.
"""
import asyncio
import logging
import sys
import time
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)

# Rows of the home page's "Latest Tenders" ticker. Each row is
# <th>title</th><td>reference no.</td><td>closing date</td><td>opening date</td>;
# clicking the <th> opens that tender's detail page.
LATEST_ROWS = 'latest-tenders tbody tr'

# Resource types not needed to read text; skipping them keeps each visit light
# on the portal and on the worker.
_BLOCKED_RESOURCES = {'image', 'font', 'media'}


@dataclass
class RenderedTender:
    """One "Latest Tenders" row and the HTML of its fully expanded detail page."""
    listing: dict  # the home-page row: title, reference_number, submission_deadline, opening_date
    html: str      # page.content() of the detail page after "Expand All"


@dataclass
class PortalRender:
    """Everything one browser visit to a portal produced."""
    home_url: str = ''                                    # where the new UI's home page lives (shown to users as source_url)
    tenders: list = field(default_factory=list)           # RenderedTender per row whose detail page opened
    errors: list = field(default_factory=list)            # human-readable problems; the spider logs each as an ERROR


def _row_listing(row):
    """Read one Latest Tenders row's cells into the listing dict the spider uses as a fallback."""
    title = ' '.join(row.locator('th').first.inner_text().split())
    cells = [' '.join(t.split()) for t in row.locator('td').all_inner_texts()]
    cells += [''] * (3 - len(cells))  # tolerate a short row rather than crash the whole visit
    return {
        'title': title,
        'reference_number': cells[0],
        'submission_deadline': cells[1],
        'opening_date': cells[2],
    }


def _open_home(page, app_url, timeout_ms):
    """
    Get from the classic app page to the new UI's home page and wait for its tender rows.

    Returns the home page URL. Raises Playwright's TimeoutError when the rows
    never appear (portal down, under maintenance, or redesigned again).
    """
    page.goto(app_url, wait_until='networkidle')
    home_link = page.get_by_text('Home', exact=True).first
    if home_link.count():
        # dispatch_event, not click(): the link sits in a header that animates in.
        home_link.dispatch_event('click')
        page.wait_for_load_state('networkidle')
    page.locator(f'{LATEST_ROWS} th').first.wait_for(timeout=timeout_ms)
    return page.url


def _open_detail(page, row, timeout_ms):
    """
    Click a Latest Tenders row and return the detail page HTML with every section expanded.

    The rows scroll as a ticker and never count as "stable" for a real click,
    hence dispatch_event. The detail sections (fees, work item, critical dates)
    are collapsed panels that Vuetify only renders once opened, so "Expand All"
    is pressed and we wait for the Critical Dates table before reading.
    """
    row.locator('th').first.dispatch_event('click')
    page.locator('span', has_text='Tender ID').first.wait_for(timeout=timeout_ms)
    expand = page.get_by_text('Expand All', exact=True)
    if expand.count():
        expand.first.dispatch_event('click')
    page.locator('td', has_text='Bid Submission End Date').first.wait_for(timeout=timeout_ms)
    return page.content()


def _start_playwright():
    """
    Start Playwright's sync API on the current (worker) thread.

    Playwright runs its own private asyncio loop and launches Chromium as a
    subprocess. On Windows, Scrapy's asyncio reactor installs the selector
    event-loop policy, whose loops can't spawn subprocesses (NotImplementedError),
    so the loop is created under the Proactor policy, which is restored right after.
    """
    from playwright.sync_api import sync_playwright

    if sys.platform != 'win32':
        return sync_playwright().start()
    previous = asyncio.get_event_loop_policy()
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
    try:
        return sync_playwright().start()  # its loop is created here, under the Proactor policy
    finally:
        asyncio.set_event_loop_policy(previous)


def collect_latest_tenders(app_url, delay_seconds=3.0, timeout_ms=60_000, max_rows=10):
    """
    Visit one NIC portal in headless Chromium and return its latest tenders' detail pages.

    Args:
        app_url: the portal's classic NIC app URL, e.g. https://mahatenders.gov.in/nicgep/app.
        delay_seconds: pause between detail pages (the crawl's DOWNLOAD_DELAY), to stay polite.
        timeout_ms: how long to wait for any one page element before giving up on it.
        max_rows: cap on rows read; the box holds 10.

    Returns a PortalRender. Never raises for portal problems: a home page that
    won't load leaves `tenders` empty with an error, and a detail page that
    won't open is recorded and skipped so the other rows are still read.
    Called (in a worker thread) by GenericTenderSpider.parse for portals on the
    new interface.
    """
    # Imported here so the classic-portal path and the test suite don't need a browser installed.
    from playwright.sync_api import Error as PlaywrightError

    result = PortalRender()
    pw = _start_playwright()
    try:
        browser = pw.chromium.launch(headless=True)
        try:
            page = browser.new_page()
            page.set_default_timeout(timeout_ms)
            page.set_default_navigation_timeout(timeout_ms + 30_000)
            page.route('**/*', lambda route: route.abort()
                       if route.request.resource_type in _BLOCKED_RESOURCES else route.continue_())

            try:
                result.home_url = _open_home(page, app_url, timeout_ms)
            except PlaywrightError as exc:
                result.errors.append(f'Latest Tenders never appeared after opening {app_url}: {exc.message.splitlines()[0]}')
                return result

            row_count = min(page.locator(LATEST_ROWS).count(), max_rows)
            for index in range(row_count):
                if index:
                    time.sleep(delay_seconds)
                    # Back to the home page (a hash change on the SPA) for the next row.
                    page.goto(result.home_url, wait_until='networkidle')
                    page.locator(f'{LATEST_ROWS} th').first.wait_for()
                rows = page.locator(LATEST_ROWS)
                if index >= rows.count():
                    break  # the box shrank between visits; nothing left to read
                row = rows.nth(index)
                listing = _row_listing(row)
                try:
                    result.tenders.append(RenderedTender(listing, _open_detail(page, row, timeout_ms)))
                except PlaywrightError as exc:
                    result.errors.append(
                        f"Detail page for '{listing['title'][:60]}' did not load: {exc.message.splitlines()[0]}"
                    )
        finally:
            browser.close()
    finally:
        pw.stop()
    return result
