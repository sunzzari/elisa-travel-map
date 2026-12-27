'use client'

import { useState } from 'react'
import { formatLongDate } from '@/lib/day'
import type { TripItem } from '@/lib/types'

// One tap between Shortlisted and Assigned. Her tap is her word. It goes
// through the same writer as the Plan tab's status editor, never sets Reserved
// and never shows on a Reserved row.

const SHORTLISTED = ['Shortlisted', 'Researching']

export default function ListMove({ item, day, passcode, onSaved }: {
  item: TripItem
  /** The picked day a shortlisted place is assigned to; none, no Assign button. */
  day: string | null
  passcode: string
  onSaved: (item: TripItem) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (item.type === 'Hotel') return null
  const toAssigned = SHORTLISTED.includes(item.status ?? '') && !!day
  const toShortlisted = item.status === 'Assigned'
  if (!toAssigned && !toShortlisted) return null

  async function move() {
    setBusy(true); setError(null)
    const body = toAssigned
      ? { status: 'Assigned', date: day, from: [item.status] }
      : { status: 'Shortlisted', from: ['Assigned'] }
    try {
      const res = await fetch(`/api/trip-items/${item.id.replace(/-/g, '')}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', ...(passcode ? { 'x-edit-passcode': passcode } : {}) },
        body: JSON.stringify(body),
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

  return (
    <span className="flex flex-wrap items-center gap-2 pb-1.5">
      <button
        onClick={move}
        disabled={busy}
        data-move={toAssigned ? 'assign' : 'shortlist'}
        className="whitespace-nowrap rounded-full border border-amber-400/50 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-400/10 disabled:opacity-40"
      >
        {busy ? 'Saving...' : toAssigned ? `Assign to ${formatLongDate(day!, { month: 'short', day: 'numeric' })}` : 'Back to Shortlisted'}
      </button>
      {error && <span className="text-[10px] text-red-400">{error}</span>}
    </span>
  )
}
