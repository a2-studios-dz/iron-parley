/** True below the mobile breakpoint (default 700px). */
import { useEffect, useState } from 'react'

export function useIsMobile(breakpoint = 700): boolean {
  const [mobile, setMobile] = useState(() => {
    if (typeof window === 'undefined') return false
    // QA/review override: ?layout=mobile or ?layout=desktop.
    const forced = new URLSearchParams(window.location.search).get('layout')
    if (forced === 'mobile') return true
    if (forced === 'desktop') return false
    return window.innerWidth < breakpoint
  })

  useEffect(() => {
    const update = () => {
      const forced = new URLSearchParams(window.location.search).get('layout')
      if (forced === 'mobile') return setMobile(true)
      if (forced === 'desktop') return setMobile(false)
      setMobile(window.innerWidth < breakpoint)
    }
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [breakpoint])

  return mobile
}
