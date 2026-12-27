'use client'

import { useState } from 'react'
import { formatLongDate } from '@/lib/day'
import type { TripPlan, PlanDay, Gap, Group } from '@/lib/plan'
import type { Loaded, TripItem, TripTask } from '@/lib/types'
import type { EditableStatus } from '@/lib/trip-item-write'
import { listName } from '@/lib/row-text'
import { walkAnchors, walkOrder, walkLabel } from '@/lib/walk'
import ListMove from './ListMove'

// The Plan tab's side panel. Same map, same filters as the Trip tab; this only
// swaps what sits beside the map while the trip is still being planned.
//
// Elisa, 2026-10-18: "see what things I have booked, what things I still have
// left to do", "a to-do per day? and a to-do overall?", "highly modular in
// terms of the views i can make". Every section folds away on its own and the
// page remembers which, in the URL.

export const STATUS_DOT: Record<string, string> = {
  Confirmed: '#34C759',
  Assigned: '#0A84FF',
  'Reservation Pending': '#FF9F0A',
  Shortlisted: '#FFD60A',
  Researching: '#8E8E93',
}

// Confirmed with no reservation: her "have to go that day" level.
const CONFIRMED_DOT = '#5AC8FA'

export type Section = 'summary' | 'todo' | 'coverage' | 'days'

function shortDate(d: string | null): string {
  return d ? formatLongDate(d, { month: 'short', day: 'numeric' }) : ''
}

function Dot({ status }: { status: string | null }) {
  return <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full" style={{ background: STATUS_DOT[status ?? ''] ?? '#8E8E93' }} />
}

function Heading({ id, title, count, hidden, onToggle }: {
  id: Section; title: string; count?: number; hidden: Set<Section>; onToggle: (s: Section) => void
}) {
  const open = !hidden.has(id)
  return (
    <button onClick={() => onToggle(id)} className="flex w-full items-center gap-2 py-1 text-left">
      <span className="text-[10px] text-white/30">{open ? '▾' : '▸'}</span>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-white/50">{title}</span>
      {count !== undefined && <span className="text-[10px] text-white/30">{count}</span>}
    </button>
  )
}

function ItemRow({ item, number, selected, onSelect, sub, move }: {
  item: TripItem; number?: number; selected: boolean; onSelect: (i: TripItem) => void; sub?: string
  move?: React.ReactNode
}) {
  const row = (
    <button
      onClick={() => onSelect(item)}
      className={`flex w-full gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors ${selected ? 'bg-amber-400/10' : 'hover:bg-white/5'}`}
    >
      {number !== undefined
        ? <span className="mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-gray-950" style={{ background: STATUS_DOT[item.status ?? ''] ?? '#8E8E93' }}>{number}</span>
        : <Dot status={item.status} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-white/90">{item.name}</span>
        {sub && <span className="block truncate text-[11px] text-white/40">{sub}</span>}
      </span>
    </button>
  )
  return move ? <div>{row}<div className="pl-[1.375rem]">{move}</div></div> : row
}

function GapRow({ gap, withDate }: { gap: Gap; withDate: boolean }) {
  return (
    <p className="flex gap-2 px-1.5 py-1 text-[13px] text-white/70">
      <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full border border-orange-300/70" />
      <span>{withDate ? `${shortDate(gap.date)} - ` : ''}{gap.text}</span>
    </p>
  )
}

interface Props {
  plan: TripPlan
  tasks: Loaded<TripTask[]>
  legsError: string | null
  day: PlanDay | null
  /** Set while the map colours pins by day: the same colour marks the day here. */
  dayColour?: (date: string) => string | undefined
  numbers: Map<string, number>
  onSelectDate: (date: string | null) => void
  selected: TripItem | null
  onSelect: (item: TripItem) => void
  hidden: Set<Section>
  onToggleSection: (s: Section) => void
  showConsidering: boolean
  matches: (i: TripItem) => boolean
  groups: Set<Group>
  onPickGroup: (group: Group) => void
  /** Turns off every filter (types, legs, search, groups). */
  onClearFilters: () => void
  passcode: string
  /** A one-tap move between Shortlisted and Assigned was saved. */
  onMoved: (item: TripItem) => void
}

// When filters hide a day's plans, say so: "Nothing planned" next to a hidden
// plan read as missing data. Elisa, 2026-10-18, with the Hotel chip on: "it
// says nothing is planned for dates other than dec 27 but that is not true".
function Hidden({ count, onClear }: { count: number; onClear: () => void }) {
  return (
    <p className="mt-0.5 text-xs text-white/40">
      {count} planned, hidden by your filters.{' '}
      <span
        role="button"
        tabIndex={0}
        onClick={e => { e.stopPropagation(); onClear() }}
        onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); onClear() } }}
        className="cursor-pointer text-amber-400 underline"
      >
        Show all
      </span>
    </p>
  )
}

export default function PlanPanel(props: Props) {
  const { plan, day } = props
  return day ? <DayView {...props} day={day} /> : <TripView {...props} />
}

function TripView({ plan, tasks, legsError, onSelectDate, selected, onSelect, hidden, onToggleSection, matches, groups, onPickGroup, onClearFilters, dayColour }: Props) {
  const openTasks = tasks.ok ? tasks.value : []
  const todoCount = openTasks.length + plan.toBook.length
  return (
    <div className="space-y-4 px-4 py-4">
      <section>
        <Heading id="summary" title="Where it stands" hidden={hidden} onToggle={onToggleSection} />
        {!hidden.has('summary') && (
          <div className="mt-1 grid grid-cols-4 gap-1.5">
            {([
              ['booked', 'Reserved', plan.counts.booked, STATUS_DOT.Confirmed],
              ['confirmed', 'Confirmed', plan.counts.confirmed, CONFIRMED_DOT],
              ['planned', 'Assigned', plan.counts.planned, STATUS_DOT.Assigned],
              ['considering', 'Shortlisted', plan.counts.considering, STATUS_DOT.Shortlisted],
            ] as [Group, string, number, string][]).map(([id, label, n, color]) => {
              // Tap a tile to show only that group (same four as the chip row);
              // tap it again to show all.
              const on = groups.size === 1 && groups.has(id)
              return (
                <button
                  key={id}
                  onClick={() => onPickGroup(id)}
                  aria-pressed={on}
                  className={`rounded-lg px-2 py-1.5 text-left transition-colors ${on ? 'bg-white/15 ring-1' : 'bg-white/5 hover:bg-white/10'}`}
                  style={on ? { ['--tw-ring-color' as string]: color } : undefined}
                >
                  <p className="text-lg font-semibold leading-tight tabular-nums" style={{ color }}>{n}</p>
                  <p className="text-[10px] text-white/40">{label}{on ? ' only' : ''}</p>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <Heading id="todo" title="To do" count={todoCount} hidden={hidden} onToggle={onToggleSection} />
        {!hidden.has('todo') && (
          <div className="mt-1">
            {!tasks.ok && <p className="rounded-md bg-red-500/10 px-2 py-1.5 text-xs text-red-300">{tasks.error}. Your tasks are not shown.</p>}
            {openTasks.map(task => (
              <a key={task.id} href={task.url} target="_blank" rel="noreferrer" className="flex gap-2 rounded-md px-1.5 py-1.5 hover:bg-white/5">
                <span className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-sm border border-white/40" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] text-white/90">{task.title}</span>
                  <span className="block text-[11px] text-white/40">
                    {[task.workStatus, task.dueDate ? `due ${shortDate(task.dueDate)}` : task.targetDate ? `aim ${shortDate(task.targetDate)}` : ''].filter(Boolean).join(' - ')}
                  </span>
                </span>
              </a>
            ))}
            {plan.toBook.map(item => (
              <ItemRow key={item.id} item={item} selected={selected?.id === item.id} onSelect={onSelect}
                sub={`Needs booking - ${shortDate(item.assignedToDate ?? item.date)}`} />
            ))}
            {tasks.ok && todoCount === 0 && <p className="px-1.5 text-xs text-white/35">Nothing open.</p>}
          </div>
        )}
      </section>

      <section>
        <Heading id="coverage" title="Gaps from your dates" count={plan.gaps.length} hidden={hidden} onToggle={onToggleSection} />
        {!hidden.has('coverage') && (
          <div className="mt-1">
            {legsError && <p className="rounded-md bg-red-500/10 px-2 py-1.5 text-xs text-red-300">{legsError}. Leg gaps are not checked.</p>}
            {plan.gaps.map(g => <GapRow key={`${g.kind}-${g.date}`} gap={g} withDate />)}
            {plan.gaps.length === 0 && <p className="px-1.5 text-xs text-white/35">Every night has a booked hotel and every leg a booked way in.</p>}
          </div>
        )}
      </section>

      <section>
        <Heading id="days" title="Day by day" count={plan.days.length} hidden={hidden} onToggle={onToggleSection} />
        {!hidden.has('days') && (
          <div className="mt-1 space-y-1">
            {plan.days.length === 0 && <p className="px-1.5 text-xs text-white/35">This trip has no dates yet.</p>}
            {plan.days.map(d => {
              const stops = d.committed.filter(c => c.item.type !== 'Hotel' && matches(c.item))
              const dayTodo = d.toBook.length + d.gaps.length
              return (
                <button key={d.date} onClick={() => onSelectDate(d.date)} className="block w-full rounded-lg border border-white/10 px-3 py-2 text-left transition-colors hover:bg-white/5">
                  <div className="flex items-baseline gap-2">
                    {dayColour?.(d.date) && <span className="h-2.5 w-2.5 flex-shrink-0 self-center rounded-full" style={{ background: dayColour(d.date) }} />}
                    <span className="text-sm font-semibold text-amber-300">{formatLongDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    <span className="truncate text-[11px] text-white/35">{d.leg}</span>
                    {dayTodo > 0 && <span className="ml-auto flex-shrink-0 rounded-full bg-orange-400/15 px-1.5 text-[10px] text-orange-300">{dayTodo} to do</span>}
                  </div>
                  {d.isNight && (
                    <p className="text-[11px] text-white/45">{d.hotel ? `Sleeping at ${d.hotel.name}` : 'No hotel booked'}</p>
                  )}
                  {stops.length === 0 && d.committed.some(c => c.item.type !== 'Hotel')
                    ? <Hidden count={d.committed.filter(c => c.item.type !== 'Hotel').length} onClear={onClearFilters} />
                    : stops.length > 0
                    ? <p className="mt-0.5 truncate text-xs text-white/70">{stops.map(s => s.item.name).join(' · ')}</p>
                    : <p className="mt-0.5 text-xs text-white/30">Nothing planned</p>}
                  {d.considering.length > 0 && <p className="text-[11px] text-white/30">{d.considering.length} shortlisted</p>}
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

function DayView({ plan, day, numbers, onSelectDate, selected, onSelect, showConsidering, matches, onClearFilters, passcode, onMoved }: Props & { day: PlanDay }) {
  const index = plan.days.findIndex(d => d.date === day.date)
  const prev = plan.days[index - 1]
  const next = plan.days[index + 1]
  const committed = day.committed.filter(c => matches(c.item))
  const considering = day.considering.filter(matches)
  const [showAll, setShowAll] = useState(false)
  // Nearest first from the day's Reserved stops, else that night's hotel.
  const nearest = walkOrder(considering, walkAnchors(day.committed.map(c => c.item), day.hotel))
  const shownConsidering = showAll ? nearest : nearest.slice(0, 8)

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center gap-2">
        <button disabled={!prev} onClick={() => prev && onSelectDate(prev.date)} className="h-8 w-8 flex-shrink-0 rounded-lg bg-white/10 text-white/70 disabled:opacity-25" aria-label="Previous day">‹</button>
        <div className="min-w-0 flex-1 text-center">
          <p className="font-display text-lg leading-tight text-amber-300">{formatLongDate(day.date)}</p>
          <p className="text-[11px] text-white/40">Day {day.dayNumber} of {day.totalDays}{day.leg ? ` - ${day.leg}` : ''}</p>
        </div>
        <button disabled={!next} onClick={() => next && onSelectDate(next.date)} className="h-8 w-8 flex-shrink-0 rounded-lg bg-white/10 text-white/70 disabled:opacity-25" aria-label="Next day">›</button>
      </div>
      <button onClick={() => onSelectDate(null)} className="text-xs text-white/40 underline hover:text-white/70">Back to the whole trip</button>

      {(day.toBook.length > 0 || day.gaps.length > 0) && (
        <section className="rounded-lg border border-orange-400/30 bg-orange-400/10 px-2 py-1.5">
          <p className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-orange-400">To do for this day</p>
          {day.toBook.map(item => (
            <ItemRow key={item.id} item={item} selected={selected?.id === item.id} onSelect={onSelect} sub="Needs booking" />
          ))}
          {day.gaps.map(g => <GapRow key={g.kind} gap={g} withDate={false} />)}
        </section>
      )}

      {day.isNight && day.hotel && (
        <button onClick={() => onSelect(day.hotel!)} className="block w-full rounded-lg border border-blue-400/30 bg-blue-400/10 px-3 py-2 text-left">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-400">Sleeping tonight</p>
          <p className="text-sm font-semibold text-white">{day.hotel.name}</p>
          <p className="text-[11px] text-white/45">{listName(day.hotel) ?? day.hotel.status}{day.hotel.confirmationNumber ? ` - ${day.hotel.confirmationNumber}` : ''}</p>
        </button>
      )}

      <section>
        <p className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">Reserved, Confirmed and Assigned</p>
        {committed.filter(c => c.item.type !== 'Hotel').map(({ item, time }) => (
          <ItemRow key={item.id} item={item} number={numbers.get(item.id)} selected={selected?.id === item.id} onSelect={onSelect}
            sub={[time.label, item.type, listName(item), item.status === 'Reservation Pending' ? 'requested' : null].filter(Boolean).join(' - ')}
            move={<ListMove item={item} day={day.date} passcode={passcode} onSaved={onMoved} />} />
        ))}
        {committed.filter(c => c.item.type !== 'Hotel').length === 0 && (() => {
          const all = day.committed.filter(c => c.item.type !== 'Hotel').length
          return all > 0
            ? <div className="px-1.5"><Hidden count={all} onClear={onClearFilters} /></div>
            : <p className="px-1.5 text-xs text-white/35">Nothing assigned yet.</p>
        })()}
      </section>

      <section>
        <p className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
          Shortlisted{day.leg ? ` in ${day.leg}` : ''} <span className="text-white/30">{considering.length}, nearest first</span>
          {!showConsidering && <span className="ml-1 normal-case tracking-normal text-white/30">(switched off)</span>}
        </p>
        {shownConsidering.map(w => (
          <ItemRow key={w.item.id} item={w.item} selected={selected?.id === w.item.id} onSelect={onSelect}
            sub={[w.item.type, walkLabel(w)].filter(Boolean).join(' - ')}
            move={<ListMove item={w.item} day={day.date} passcode={passcode} onSaved={onMoved} />} />
        ))}
        {considering.length > 8 && (
          <button onClick={() => setShowAll(v => !v)} className="px-1.5 text-xs text-amber-400 underline">
            {showAll ? 'Show fewer' : `Show all ${considering.length}`}
          </button>
        )}
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Status editor. Her click is her word: this is how a candidate becomes a plan.

// Confirmed and Reserved are both status Confirmed; Reserved ticks Reservation Made.
const CHOICES: { key: string; status: EditableStatus; made?: boolean; label: string }[] = [
  { key: 'Shortlisted', status: 'Shortlisted', label: 'Shortlisted' },
  { key: 'Assigned', status: 'Assigned', label: 'Assigned' },
  { key: 'Confirmed', status: 'Confirmed', made: false, label: 'Confirmed' },
  { key: 'Reserved', status: 'Confirmed', made: true, label: 'Reserved' },
  { key: 'Cancelled', status: 'Cancelled', label: 'Drop' },
]
const DATED = new Set(['Assigned', 'Reservation Pending', 'Confirmed'])

const field = 'w-full rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white placeholder:text-white/25 focus:border-amber-400/40 focus:outline-none'

export function StatusEditor({ item, dates, defaultDate, passcode, onSaved, onClose, compact = false }: {
  item: TripItem
  dates: string[]
  defaultDate: string | null
  passcode: string
  onSaved: (item: TripItem) => void
  onClose: () => void
  /** Inside the map popup: the popup already shows the name, so skip the header. */
  compact?: boolean
}) {
  const [status, setStatus] = useState<EditableStatus>((item.status as EditableStatus | null) ?? 'Shortlisted')
  const [made, setMade] = useState(item.reservationMade)
  const [date, setDate] = useState(item.assignedToDate ?? item.date ?? defaultDate ?? dates[0] ?? '')
  const [endDate, setEndDate] = useState(item.assignedToDateEnd ?? item.dateEnd ?? '')
  const [time, setTime] = useState(item.timeText)
  const [confirmation, setConfirmation] = useState(item.confirmationNumber)
  const [bookedVia, setBookedVia] = useState(item.bookedVia)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isHotel = item.type === 'Hotel'
  const dated = DATED.has(status)

  async function save() {
    setBusy(true); setError(null)
    const body: Record<string, unknown> = { status }
    if (dated) {
      body.date = date
      if (isHotel && endDate) body.endDate = endDate
      body.time = time
    }
    if (status === 'Confirmed') { body.reservationMade = made; body.confirmationNumber = confirmation; body.bookedVia = bookedVia }
    try {
      const res = await fetch(`/api/trip-items/${item.id.replace(/-/g, '')}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', ...(passcode ? { 'x-edit-passcode': passcode } : {}) },
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? `Save failed (${res.status})`); return }
      onSaved(json.item)
    } catch {
      setError('No connection. Nothing was saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-amber-400/25 bg-gray-900 p-3">
      {!compact && <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{item.name}</p>
          <p className="text-[11px] text-white/40">{[item.type, item.legCity, listName(item)].filter(Boolean).join(' - ')}</p>
        </div>
        <a href={item.url} target="_blank" rel="noreferrer" className="flex-shrink-0 text-[11px] text-amber-400 hover:underline">Notion</a>
        <button onClick={onClose} className="flex-shrink-0 text-xs text-white/40 hover:text-white" aria-label="Close">✕</button>
      </div>}
      {compact && <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">Plan this</p>}

      <div className="flex flex-wrap gap-1">
        {CHOICES.map(c => (
          <button key={c.key} onClick={() => { setStatus(c.status); if (c.made !== undefined) setMade(c.made) }}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium ${(status === c.status && (c.made === undefined || c.made === made)) || (c.status === 'Shortlisted' && status === 'Researching') ? 'border-amber-400 bg-amber-400 text-gray-950' : 'border-white/15 text-white/70 hover:bg-white/5'}`}>
            {c.label}
          </button>
        ))}
      </div>

      {dated && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-0.5 block text-[10px] uppercase tracking-wider text-white/40">{isHotel ? 'Check in' : 'Day'}</span>
            <select value={date} onChange={e => setDate(e.target.value)} className={field}>
              {dates.map(d => <option key={d} value={d}>{formatLongDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}</option>)}
            </select>
          </label>
          {isHotel ? (
            <label className="block">
              <span className="mb-0.5 block text-[10px] uppercase tracking-wider text-white/40">Check out</span>
              <select value={endDate} onChange={e => setEndDate(e.target.value)} className={field}>
                <option value="">-</option>
                {dates.filter(d => d > date).map(d => <option key={d} value={d}>{formatLongDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}</option>)}
              </select>
            </label>
          ) : (
            <label className="block">
              <span className="mb-0.5 block text-[10px] uppercase tracking-wider text-white/40">Time (optional)</span>
              <input value={time} onChange={e => setTime(e.target.value)} placeholder="7:30pm or evening" className={field} />
            </label>
          )}
        </div>
      )}

      {status === 'Confirmed' && made && (
        <div className="grid grid-cols-2 gap-2">
          <input value={confirmation} onChange={e => setConfirmation(e.target.value)} placeholder="Confirmation #" className={field} />
          <input value={bookedVia} onChange={e => setBookedVia(e.target.value)} placeholder="Booked via" className={field} />
        </div>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
      <button onClick={save} disabled={busy || (dated && !date)} className="w-full rounded-lg bg-amber-400 py-2 text-sm font-semibold text-gray-950 disabled:opacity-40">
        {busy ? 'Saving...' : 'Save to Notion'}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Compact status control for the map popup: a small dropdown where the status
// pill was. Elisa, 2026-10-18: "for the planned vs. booked. you can make a
// small drop down next to assigned", and three choices instead of four.
// Day and time show for anything with a day; Save appears once something changes.

type Choice = 'idea' | 'planned' | 'confirmed' | 'booked'
const CHOICE_STATUS: Record<Choice, EditableStatus> = { idea: 'Shortlisted', planned: 'Assigned', confirmed: 'Confirmed', booked: 'Confirmed' }
const CHOICE_COLOR: Record<Choice, string> = { idea: '#eab308', planned: '#3B82F6', confirmed: '#0891b2', booked: '#22c55e' }

function choiceOf(item: TripItem): Choice {
  if (item.status === 'Confirmed') return item.reservationMade ? 'booked' : 'confirmed'
  if (item.status === 'Assigned' || item.status === 'Reservation Pending') return 'planned'
  return 'idea'
}

export function StatusControl({ item, dates, defaultDate, passcode, onSaved }: {
  item: TripItem
  dates: string[]
  defaultDate: string | null
  passcode: string
  onSaved: (item: TripItem) => void
}) {
  const start = choiceOf(item)
  const startDate = item.assignedToDate ?? item.date ?? ''
  const [choice, setChoice] = useState<Choice>(start)
  const [date, setDate] = useState(startDate || defaultDate || dates[0] || '')
  const [endDate, setEndDate] = useState(item.assignedToDateEnd ?? item.dateEnd ?? '')
  const [time, setTime] = useState(item.timeText)
  const [confirmation, setConfirmation] = useState(item.confirmationNumber)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isHotel = item.type === 'Hotel'
  const dated = choice !== 'idea'
  const dirty = choice !== start || (dated && (date !== startDate || time !== item.timeText ||
    (isHotel && endDate !== (item.assignedToDateEnd ?? item.dateEnd ?? '')) ||
    (choice === 'booked' && confirmation !== item.confirmationNumber)))

  async function send(status: EditableStatus) {
    setBusy(true); setError(null)
    const body: Record<string, unknown> = { status }
    if (status === 'Confirmed') body.reservationMade = choice === 'booked'
    if (status === 'Assigned' || status === 'Confirmed') {
      body.date = date
      if (isHotel && endDate) body.endDate = endDate
      body.time = time
    }
    if (status === 'Confirmed') body.confirmationNumber = confirmation
    try {
      const res = await fetch(`/api/trip-items/${item.id.replace(/-/g, '')}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', ...(passcode ? { 'x-edit-passcode': passcode } : {}) },
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? `Save failed (${res.status})`); return }
      onSaved(json.item)
    } catch {
      setError('No connection. Nothing was saved.')
    } finally {
      setBusy(false)
    }
  }

  const input: React.CSSProperties = { fontSize: 12, padding: '4px 6px', border: '1px solid #e5e7eb', borderRadius: 6, background: '#fff', color: '#111', minWidth: 0 }
  const fmt = (d: string) => formatLongDate(d, { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <div style={{ display: 'contents' }}>
      <select
        value={choice}
        onChange={e => setChoice(e.target.value as Choice)}
        aria-label="Status"
        style={{ fontSize: 11, fontWeight: 600, padding: '2px 6px', borderRadius: 12, border: 'none', cursor: 'pointer',
          background: CHOICE_COLOR[choice], color: choice === 'idea' ? '#111' : '#fff' }}
      >
        <option value="idea">Shortlisted</option>
        <option value="planned">Assigned</option>
        <option value="confirmed">Confirmed</option>
        <option value="booked">Reserved</option>
      </select>
      {(dirty || dated) && (
        <div style={{ width: '100%', display: 'grid', gap: 6, marginTop: 4 }}>
          {dated && (
            <div style={{ display: 'flex', gap: 6 }}>
              <select value={date} onChange={e => setDate(e.target.value)} style={{ ...input, flex: 1 }} aria-label={isHotel ? 'Check in' : 'Day'}>
                {dates.map(d => <option key={d} value={d}>{fmt(d)}</option>)}
              </select>
              {isHotel
                ? <select value={endDate} onChange={e => setEndDate(e.target.value)} style={{ ...input, flex: 1 }} aria-label="Check out">
                    <option value="">Check out</option>
                    {dates.filter(d => d > date).map(d => <option key={d} value={d}>{fmt(d)}</option>)}
                  </select>
                : <input value={time} onChange={e => setTime(e.target.value)} placeholder="Time" style={{ ...input, width: 80 }} aria-label="Time" />}
            </div>
          )}
          {choice === 'booked' && (
            <input value={confirmation} onChange={e => setConfirmation(e.target.value)} placeholder="Confirmation #" style={input} />
          )}
          {dirty && <button onClick={() => send(CHOICE_STATUS[choice])} disabled={busy || (dated && !date)}
            style={{ fontSize: 12, fontWeight: 600, padding: '5px 10px', borderRadius: 6, border: 'none', background: '#111827', color: '#fff', cursor: 'pointer', opacity: busy ? 0.5 : 1 }}>
            {busy ? 'Saving...' : 'Save'}
          </button>}
        </div>
      )}
      {error && <div style={{ width: '100%', fontSize: 11, color: '#dc2626' }}>{error}</div>}
      {!dirty && (
        <button onClick={() => send('Cancelled')} disabled={busy}
          style={{ fontSize: 11, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', padding: '2px 4px' }}>
          Drop
        </button>
      )}
    </div>
  )
}
