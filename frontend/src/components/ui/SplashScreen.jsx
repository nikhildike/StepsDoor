/**
 * SplashScreen.jsx — Full-screen branded intro shown once on app load.
 *
 * Opening: logo appears instantly with no animation.
 * Closing: the logo blurs, shrinks, and flies to the top-left corner where
 * the navbar logo lives — giving the impression it "merges" into it.
 * The background fades out in sync.
 *
 * Animation timeline (ms):
 *  0       — overlay mounts, logo visible immediately (no enter effect)
 *  1800    — `exiting` state set → logo blurs + shrinks toward navbar position;
 *             background overlay fades out
 *  2200    — animation complete → `onDone()` fires, component unmounts
 *
 * Props:
 *  onDone {() => void} — called when the exit animation finishes; parent
 *                        should unmount this component at that point.
 *
 * Used by: App.jsx (mounted once on first render, then removed).
 */
import { useEffect, useState } from 'react'
import { useTheme } from '@/hooks/useTheme'
import logoDark  from '@/assets/stepsdoor logo dark background.jpg'
import logoLight from '@/assets/stepsdoor logo light background.jpg'

/**
 * SplashScreen component — see file-level docstring for full details.
 *
 * @param {{ onDone: () => void }} props
 * @returns {JSX.Element} Full-viewport splash overlay.
 */
export default function SplashScreen({ onDone }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  // `exiting` triggers the merge-into-navbar exit animation.
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    // After the hold period, begin the exit animation.
    const exitTimer = setTimeout(() => setExiting(true), 1800)

    // Once the exit animation finishes, notify the parent to unmount.
    const doneTimer = setTimeout(() => onDone(), 2200)

    return () => {
      clearTimeout(exitTimer)
      clearTimeout(doneTimer)
    }
  }, [onDone])

  return (
    <div
      style={{
        position:       'fixed',
        inset:          0,
        zIndex:         9999,
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        background:     isDark ? '#0f172a' : '#f8fafc',
        // Background fades out as the logo flies away
        opacity:    exiting ? 0 : 1,
        transition: exiting ? 'opacity 400ms ease-in-out' : 'none',
        overflow:   'hidden',
      }}
    >
      {/* ── Blurred radial glow orbs (always visible, no enter animation) ── */}
      {/* Top-left orb — brand blue/indigo */}
      <div style={{
        position:     'absolute',
        top:          '-10%',
        left:         '-10%',
        width:        '55vw',
        height:       '55vw',
        borderRadius: '50%',
        background:   isDark
          ? 'radial-gradient(circle, rgba(99,102,241,0.35) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(99,102,241,0.18) 0%, transparent 70%)',
        filter:       'blur(48px)',
        pointerEvents:'none',
      }} />

      {/* Bottom-right orb — teal/cyan accent */}
      <div style={{
        position:     'absolute',
        bottom:       '-15%',
        right:        '-10%',
        width:        '60vw',
        height:       '60vw',
        borderRadius: '50%',
        background:   isDark
          ? 'radial-gradient(circle, rgba(20,184,166,0.30) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(20,184,166,0.15) 0%, transparent 70%)',
        filter:       'blur(60px)',
        pointerEvents:'none',
      }} />

      {/* Centre halo directly behind the logo */}
      <div style={{
        position:     'absolute',
        width:        '40vw',
        height:       '40vw',
        borderRadius: '50%',
        background:   isDark
          ? 'radial-gradient(circle, rgba(139,92,246,0.22) 0%, transparent 65%)'
          : 'radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 65%)',
        filter:       'blur(40px)',
        pointerEvents:'none',
      }} />

      {/* ── Logo ────────────────────────────────────────────────────────── */}
      {/*
        On exit the logo shrinks to ~4% of its size and translates toward
        the top-left corner where the navbar logo sits, while blurring — this
        creates the illusion of merging into the navbar logo.
        The translate values move it from the viewport centre to roughly the
        navbar logo position (top-left, ~80 px from left, ~28 px from top).
      */}
      <img
        src={isDark ? logoDark : logoLight}
        alt="StepsDoor"
        style={{
          position:     'relative',   // above the orb layers
          width:        'calc(100vw - 4rem)',
          height:       'calc(100vh - 4rem)',
          objectFit:    'cover',
          // Fade all four edges into the background so there's no hard border
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 55%, transparent 90%)',
          maskImage:       'radial-gradient(ellipse at center, black 55%, transparent 90%)',
          borderRadius:    '0',   // mask handles the soft edge; hard radius no longer needed
          boxShadow:       'none',
          // Exit: fly to navbar logo position with blur + shrink
          opacity:    exiting ? 0   : 1,
          transform:  exiting
            ? 'translate(-47vw, -46vh) scale(0.04)'
            : 'translate(0, 0) scale(1)',
          filter:     exiting ? 'blur(10px)' : 'blur(0px)',
          transition: exiting
            ? 'transform 400ms cubic-bezier(0.4, 0, 1, 1), filter 350ms ease-in, opacity 350ms ease-in'
            : 'none',
          transformOrigin: 'center center',
        }}
      />
    </div>
  )
}
