'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

export default function ServiceWorkerRegistration() {
  const pathname = usePathname()
  const first = useRef(true)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])

  // The worker saves a page as it is loaded, but only once it is in charge:
  // not on the very first visit, and never when a page is reached by a tap
  // inside the app. Both are handed to it here.
  useEffect(() => {
    if (!('serviceWorker' in navigator) || pathname === '/login') return
    const wasFirst = first.current
    first.current = false
    if (wasFirst && navigator.serviceWorker.controller) return
    let timer: ReturnType<typeof setTimeout> | undefined
    navigator.serviceWorker.ready.then(registration => {
      timer = setTimeout(() => {
        if (!navigator.onLine) return
        const files = performance.getEntriesByType('resource')
          .map(entry => new URL(entry.name, location.href))
          .filter(url => url.origin === location.origin && url.pathname.startsWith('/_next/'))
          .map(url => url.pathname + url.search)
        registration.active?.postMessage({ type: 'save-page', path: pathname, files: Array.from(new Set(files)) })
      }, 2500)
    }).catch(() => {})
    return () => { if (timer) clearTimeout(timer) }
  }, [pathname])

  return null
}
