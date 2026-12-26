'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { rememberPage } from '@/lib/last-view'

export default function RememberPage() {
  const pathname = usePathname()
  useEffect(() => { rememberPage(pathname) }, [pathname])
  return null
}
