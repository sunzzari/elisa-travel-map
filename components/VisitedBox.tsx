'use client'

import { useState } from 'react'
import type { TripItem } from '@/lib/types'

const TRANSPORT = new Set(['Flight', 'Train', 'Ferry', 'Car Rental'])

export const canBeVisited = (item: TripItem) =>
  !!item.status && item.status !== 'Cancelled' && !TRANSPORT.has(item.type ?? '')

// Writes only `Visited On`, through the same route as every other trip save.
export default function VisitedBox({ item, day, passcode, onSaved, light = false }: {
  item: TripItem
  /** The day a new tick is recorded against. */
  day: string
  passcode: string
  onSaved: (item: TripItem) => void
  /** On the white map popup. */
  light?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!canBeVisited(item)) return null
  const on = !!item.visitedOn

  async function toggle() {
    setBusy(true); setError(null)
    try {
      const res = await fetch(`/api/trip-items/${item.id.replace(/-/g, '')}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', ...(passcode ? { 'x-edit-passcode': passcode } : {}) },
        body: JSON.stringify({ visitedOn: on ? null : day }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? `Not saved (${res.status})`); return }
      onSaved(json.item)
    } catch {
      setError('No connection. Nothing was saved.')
    } finally {
      setBusy(false)
    }
  }

  const ink = light ? (on ? '#6b7280' : '#b45309') : undefined
  return (
    <span className="flex flex-shrink-0 flex-col items-center">
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={on}
        aria-label={`Visited, ${item.name}`}
        data-visited={on ? 'on' : 'off'}
        style={ink ? { color: ink } : undefined}
        className={`flex h-10 w-12 flex-col items-center justify-center gap-0.5 rounded-md text-[9px] font-medium disabled:opacity-40 ${
          light ? '' : on ? 'text-white/45' : 'text-amber-300 hover:bg-white/5'
        }`}
      >
        <svg width="17" height="17" viewBox="0 0 14 14" aria-hidden="true">
          <rect x="1" y="1" width="12" height="12" rx="3" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" />
          {on && <path d="M4 7.2l2 2L10 5" fill="none" stroke={light ? '#fff' : '#030712'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        {busy ? 'Saving' : 'Visited'}
      </button>
      {error && <span className={`max-w-[9rem] text-center text-[10px] ${light ? 'text-red-600' : 'text-red-400'}`}>{error}</span>}
    </span>
  )
}
