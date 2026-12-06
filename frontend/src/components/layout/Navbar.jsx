/**
 * Navbar.jsx
 *
 * Desktop-only (`hidden md:block`) sticky top header for public pages: brand
 * logo/home link, primary nav links, the GlobalSearch box, role-aware auth
 * actions (Dashboard/My Store/Sign out, or Sign in/Post a Job), and a
 * dark-mode toggle. Rendered once inside PublicLayout so it's present on
 * every public page on desktop viewports; MobileBottomNav covers the same
 * role on small screens.
 */
import { Link, NavLink } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import GlobalSearch from '@/components/layout/GlobalSearch'
import logoLight from '@/assets/stepsdoor logo light background.jpg'
import logoDark  from '@/assets/stepsdoor logo dark background.jpg'

// Primary nav links. `companyOnly: true` marks links (Pricing) that should
// only be shown to anonymous visitors and signed-in company users, not to
// seekers or store owners (see filtering logic below).
const NAV_LINKS = [
  { to: '/jobs',        label: 'Jobs'        },
  { to: '/shopping',      label: 'Shopping'       },
  { to: '/retail-stores', label: 'Retail Stores'  },
  { to: '/services',    label: 'Services'    },
  { to: '/tenders',     label: 'Tenders'     },
  { to: '/pricing',     label: 'Pricing', companyOnly: true },
]

/**
 * Navbar
 *
 * Desktop sticky top navigation header for the public site.
 *
 * Props: none — reads auth state via useAuthStore/useAuth and theme via useTheme.
 *
 * Rendered once inside PublicLayout; visible only at `md`+ breakpoints
 * (mobile uses MobileBottomNav instead).
 */
export default function Navbar() {
  const { token, user } = useAuthStore()
  const { signOut } = useAuth()
  const { theme, toggle } = useTheme()
  // Role flags derived from the signed-in user (all false/undefined for anonymous visitors)
  const isSeeker  = token && user && !user.is_company && !user.is_store_owner
  const isCompany = token && user?.is_company
  // Where "Dashboard" goes for each signed-in role. Every role needs it: without it,
  // a job seeker or contractor who opens a public page (Services, Tenders...) had no
  // way back to their dashboard menu. Store owners are also is_company, so check them first.
  const dashboardTo = user?.is_store_owner ? '/store' : user?.is_company ? '/dashboard' : '/seeker'

  // Hide company-only links (Pricing) from seekers and store owners
  const links = NAV_LINKS.filter(l => !(l.companyOnly && (isSeeker || (token && user?.is_store_owner))))

  return (
    <header className="hidden md:block border-b bg-white sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo — fills the full navbar height (cut to cut); switches light/dark variant with theme */}
        <Link to="/" className="h-full flex items-center">
          {/* Gradient mask fades all four edges so the JPG background blends
              into the navbar colour regardless of which logo variant is shown */}
          <img
            src={theme === 'dark' ? logoDark : logoLight}
            alt="StepsDoor"
            className="h-full w-auto object-contain [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,black_55%,transparent_100%)]"
          />
        </Link>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {/* Primary nav links, filtered by role above; active route is highlighted via NavLink's isActive */}
          {links.map(({ to, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <GlobalSearch />
          {/* Auth actions: role-aware shortcuts + sign out when authenticated, sign in / post-a-job CTA otherwise */}
          {token ? (
            <>
              <Link to={dashboardTo} className="text-sm font-medium text-primary hover:underline">Dashboard</Link>
              <button onClick={signOut} className="text-sm text-muted-foreground hover:text-foreground">Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium hover:text-primary">Sign in</Link>
              <Link to="/register" className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90">Post a Job</Link>
            </>
          )}
          {/* Dark mode toggle — icon reflects the mode you'd switch TO on click */}
          <button
            onClick={toggle}
            aria-label="Toggle dark mode"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  )
}
