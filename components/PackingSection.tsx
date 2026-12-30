'use client'

import { useEffect, useState, type ReactNode } from 'react'
import type { Loaded, PackingItem } from '@/lib/types'
import { ALL_POUCHES, POUCHES, isDone, stillToPack, type Packer } from '@/lib/packing'

// The trip's packing list, its own mode beside Plan and Trip (no map).
// Elisa, 2026-11-08:
//   "mark clearly the items that are shared that only one of us needs to pack
//    vs. the ones that we both need to pack vs the ones that are individual"
//   "i dont want you to get rid of the item once ive checked it"
//   "a one page view that cathy and elisa both look at. like item then column
//    cathy elisa"
//   "add an easy way for elisa to see her remining things and cathy to see her
//    remaining things. ... one person changing the view should only change
//    thiers. instead of the show toggles just make filters and sort"
// Elisa, 2026-12-19: "make filter and sort easier so that me (elsia) can see
//   everything left i have to pack"; items grouped by pouch (Notion `Pouch`).
//
// The rows are the Notion Trip Packing copies /notion-trip-packing made.
// Done-ness uses the same rule as the Notion boards (lib/packing.ts).

type View = 'elisa' | 'cathy' | 'all'
type Status = 'all' | 'unpacked' | 'packed'
type GroupBy = 'pouch' | 'bag' | 'category' | 'none'
type Sort = 'name' | 'who' | 'unpacked-first'
interface ViewPrefs { view: View; status: Status; groupBy: GroupBy; sort: Sort; who: string; category: string; compartment: string; pouch: string; q: string }
const DEFAULT_PREFS: ViewPrefs = { view: 'elisa', status: 'all', groupBy: 'pouch', sort: 'name', who: 'all', category: 'all', compartment: 'all', pouch: 'all', q: '' }
const COMPARTMENT_ORDER = ['Backpack', 'Carry-On', 'Lole', 'Checked Bag', 'Wear']
const NONE = 'none'
const NO_POUCH = 'No pouch'
const NO_BAG = 'Bag not set'
const ADD_CATEGORIES = ['Clothes', 'Tech', 'Toiletries', 'Liquids', 'First Aid', 'Misc', 'Family', 'Wedding']
// Saved per browser, so one person's view never changes the other's.
const PREFS_KEY = 'packing-view-v2'
function readPrefs(): ViewPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS
  } catch {
    return DEFAULT_PREFS
  }
}
function writePrefs(p: ViewPrefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)) } catch {}
}
const WHO_ORDER = ['Each', 'Shared', 'Elisa', 'Cathy']
const PEOPLE: Packer[] = ['Elisa', 'Cathy']
const VIEW_PERSON: Record<View, Packer | null> = { elisa: 'Elisa', cathy: 'Cathy', all: null }

// Colours match the Notion select options (Each blue, Shared green, Elisa purple, Cathy orange).
const WHO: Record<string, { label: string; className: string }> = {
  Each: { label: 'We both pack', className: 'bg-sky-500/15 text-sky-300 ring-sky-400/40' },
  Shared: { label: 'One of us', className: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/40' },
  Elisa: { label: 'Elisa only', className: 'bg-violet-500/15 text-violet-300 ring-violet-400/40' },
  Cathy: { label: 'Cathy only', className: 'bg-orange-500/15 text-orange-300 ring-orange-400/40' },
}
const whoKey = (item: PackingItem) => item.who || 'Shared'

const packsIt = (item: PackingItem, person: Packer) =>
  item.who === 'Elisa' || item.who === 'Cathy' ? item.who === person : true

function groupKey(item: PackingItem, by: GroupBy): string {
  if (by === 'pouch') return item.pouch || NO_POUCH
  if (by === 'bag') return item.compartments.join(', ') || NO_BAG
  if (by === 'category') return item.category
  return ''
}
function groupRank(key: string, by: GroupBy): number {
  if (by === 'pouch') return key === NO_POUCH ? 99 : (ALL_POUCHES.indexOf(key) + 1 || 98)
  if (by === 'bag') return key === NO_BAG ? 99 : (COMPARTMENT_ORDER.indexOf(key.split(', ')[0]) + 1 || 98)
  return 0
}

function Box({ on, label, disabled, onClick }: { on: boolean; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`flex h-5 w-5 items-center justify-center rounded border text-[11px] font-bold transition-colors ${on ? 'border-emerald-400 bg-emerald-400 text-gray-950' : 'border-white/40 hover:border-white/70'} ${disabled ? 'opacity-50' : ''}`}
    >
      {on ? '✓' : ''}
    </button>
  )
}

export default function PackingSection({ packing, passcode, tripId }: { packing: Loaded<PackingItem[]>; passcode: string; tripId: string }) {
  const [items, setItems] = useState<PackingItem[]>(packing.ok ? packing.value : [])
  const [saving, setSaving] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [prefs, setPrefsState] = useState<ViewPrefs>(DEFAULT_PREFS)
  useEffect(() => setPrefsState(readPrefs()), [])
  const [moreFilters, setMoreFilters] = useState(false)
  // Rows ticked since the view last changed stay put, so a tick never makes
  // the row jump away under her finger.
  const [sticky, setSticky] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState<string | null>(null)
  const [confirmingGroup, setConfirmingGroup] = useState<string | null>(null)
  const [removed, setRemoved] = useState<PackingItem | null>(null)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ name: '', category: '', who: '', bag: '', pouch: '' })
  const [addError, setAddError] = useState<string | null>(null)
  const [addBusy, setAddBusy] = useState(false)

  const wrap = (children: ReactNode) => <div className="mx-auto max-w-3xl px-4 py-5" data-section="packing">{children}</div>

  if (!packing.ok) {
    return wrap(<p className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-300">{packing.error}. Your packing list is not shown.</p>)
  }
  if (items.length === 0) {
    return wrap(<p className="text-sm text-white/50">No packing list yet. Ask Claude to make the packing list.</p>)
  }

  const headers = { 'content-type': 'application/json', ...(passcode ? { 'x-edit-passcode': passcode } : {}) }
  const markSaving = (id: string, on: boolean) =>
    setSaving(s => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n })

  async function saveTick(item: PackingItem, person: Packer, packed: boolean) {
    const key = person === 'Elisa' ? 'elisaPacked' : 'cathyPacked'
    markSaving(item.id, true)
    try {
      const res = await fetch(`/api/packing/${item.id}`, { method: 'PATCH', headers, body: JSON.stringify({ person, packed }) })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Notion did not save this')
      setItems(list => list.map(i => (i.id === item.id ? body.item : i)))
    } catch (err) {
      setItems(list => list.map(i => (i.id === item.id ? { ...i, [key]: item[key] } : i)))
      setError(`${item.name}: ${err instanceof Error ? err.message : 'not saved'}`)
    } finally {
      markSaving(item.id, false)
    }
  }

  async function tick(item: PackingItem, person: Packer) {
    const key = person === 'Elisa' ? 'elisaPacked' : 'cathyPacked'
    const packed = !item[key]
    setError(null)
    setSticky(s => new Set(s).add(item.id))
    setItems(list => list.map(i => (i.id === item.id ? { ...i, [key]: packed } : i)))
    await saveTick(item, person, packed)
  }

  // Ticks every item in the group this person still owes. Saved one at a time
  // to stay under Notion's rate limit.
  async function packAll(list: PackingItem[], person: Packer) {
    setConfirmingGroup(null)
    setError(null)
    const key = person === 'Elisa' ? 'elisaPacked' : 'cathyPacked'
    const ids = new Set(list.map(i => i.id))
    setSticky(s => new Set([...s, ...ids]))
    setItems(all => all.map(i => (ids.has(i.id) ? { ...i, [key]: true } : i)))
    for (const item of list) await saveTick(item, person, true)
  }

  async function remove(item: PackingItem) {
    setConfirming(null)
    setError(null)
    setItems(list => list.filter(i => i.id !== item.id))
    try {
      const res = await fetch(`/api/packing/${item.id}`, { method: 'DELETE', headers })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Notion did not remove this')
      setRemoved(item)
    } catch (err) {
      setItems(list => [...list, item])
      setError(`${item.name}: ${err instanceof Error ? err.message : 'not removed'}`)
    }
  }

  async function undoRemove() {
    const item = removed
    if (!item) return
    setRemoved(null)
    try {
      const res = await fetch(`/api/packing/${item.id}`, { method: 'PATCH', headers, body: JSON.stringify({ restore: true }) })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Notion did not restore this')
      setItems(list => [...list, body.item ?? item])
    } catch (err) {
      setError(`${item.name}: ${err instanceof Error ? err.message : 'not restored'}. It is in Notion Trash.`)
    }
  }

  async function changeBag(item: PackingItem, value: string) {
    const compartments = value ? value.split(', ') : []
    const before = item
    setError(null)
    markSaving(item.id, true)
    setSticky(s => new Set(s).add(item.id))
    setItems(list => list.map(i => (i.id === item.id ? { ...i, compartments } : i)))
    try {
      const res = await fetch(`/api/packing/${item.id}`, { method: 'PATCH', headers, body: JSON.stringify({ compartments }) })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Notion did not save the bag')
      setItems(list => list.map(i => (i.id === item.id ? body.item : i)))
    } catch (err) {
      setItems(list => list.map(i => (i.id === item.id ? before : i)))
      setError(`${item.name}: ${err instanceof Error ? err.message : 'bag not saved'}`)
    } finally {
      markSaving(item.id, false)
    }
  }

  // An item already in two bags keeps that pair as its own choice so opening the menu changes nothing.
  const bagSelect = (item: PackingItem, extra = '') => {
    const current = item.compartments.join(', ')
    return (
      <select
        aria-label={`Bag for ${item.name}`}
        value={current}
        disabled={saving.has(item.id)}
        onChange={e => changeBag(item, e.target.value)}
        className={`rounded border border-transparent bg-transparent py-0.5 text-[11px] hover:border-white/20 focus:border-amber-400/50 focus:outline-none ${current ? 'text-white/70' : 'text-white/30'} ${extra}`}
      >
        <option value="">Not set</option>
        {COMPARTMENT_ORDER.map(c => <option key={c} value={c}>{c}</option>)}
        {item.compartments.length > 1 && <option value={current}>{current}</option>}
      </select>
    )
  }

  async function add() {
    setAddError(null)
    if (!draft.name.trim()) return setAddError('Give it a name')
    if (!draft.who) return setAddError('Say who packs it')
    if (!draft.category) return setAddError('Pick a category')
    setAddBusy(true)
    try {
      const res = await fetch('/api/packing', {
        method: 'POST',
        headers,
        body: JSON.stringify({ tripId, name: draft.name.trim(), category: draft.category, who: draft.who, compartments: draft.bag ? [draft.bag] : [], pouch: draft.pouch }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Notion did not save this item')
      setItems(list => [...list, body.item])
      setSticky(s => new Set(s).add(body.item.id))
      setDraft({ ...draft, name: '' })
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Not saved')
    } finally {
      setAddBusy(false)
    }
  }

  const setPrefs = (patch: Partial<ViewPrefs>) => {
    const next = { ...prefs, ...patch }
    setPrefsState(next)
    writePrefs(next)
    setSticky(new Set())
    setConfirmingGroup(null)
  }
  const person = VIEW_PERSON[prefs.view]
  const left = { Elisa: items.filter(i => stillToPack(i, 'Elisa')).length, Cathy: items.filter(i => stillToPack(i, 'Cathy')).length }
  const done = items.filter(isDone).length
  const categories = Array.from(new Set(items.map(i => i.category))).sort()
  const compartments = Array.from(new Set(items.flatMap(i => i.compartments)))
    .sort((a, b) => (COMPARTMENT_ORDER.indexOf(a) + 1 || 99) - (COMPARTMENT_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b))
  const pouches = ALL_POUCHES.filter(p => items.some(i => i.pouch === p))
  const q = prefs.q.trim().toLowerCase()

  // Every filter except "still to pack", so a group can say how much of it is left.
  const base = items
    .filter(i => prefs.who === 'all' || whoKey(i) === prefs.who)
    .filter(i => prefs.category === 'all' || i.category === prefs.category)
    .filter(i => prefs.compartment === 'all' || (prefs.compartment === NONE ? i.compartments.length === 0 : i.compartments.includes(prefs.compartment)))
    .filter(i => prefs.pouch === 'all' || (prefs.pouch === NONE ? !i.pouch : i.pouch === prefs.pouch))
    .filter(i => !q || i.name.toLowerCase().includes(q))
  const remaining = (i: PackingItem) => (person ? stillToPack(i, person) : !isDone(i))
  const viewOk = (i: PackingItem) => {
    if (person) return stillToPack(i, person)
    if (prefs.status === 'unpacked') return !isDone(i)
    if (prefs.status === 'packed') return isDone(i)
    return true
  }
  const shown = base.filter(i => sticky.has(i.id) || viewOk(i))
  const byName = (a: PackingItem, b: PackingItem) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  const sorted = [...shown].sort((a, b) => {
    if (prefs.sort === 'who') return WHO_ORDER.indexOf(whoKey(a)) - WHO_ORDER.indexOf(whoKey(b)) || byName(a, b)
    if (prefs.sort === 'unpacked-first') return Number(isDone(a)) - Number(isDone(b)) || byName(a, b)
    return byName(a, b)
  })
  const groups = new Map<string, PackingItem[]>()
  for (const item of sorted) {
    const k = groupKey(item, prefs.groupBy)
    groups.set(k, [...(groups.get(k) ?? []), item])
  }
  const sections = [...groups.entries()].sort(([a], [b]) => groupRank(a, prefs.groupBy) - groupRank(b, prefs.groupBy) || a.localeCompare(b))
  const groupScope = (key: string) => base.filter(i => groupKey(i, prefs.groupBy) === key && (!person || packsIt(i, person)))
  const filtered = prefs.status !== 'all' || prefs.who !== 'all' || prefs.category !== 'all' || prefs.compartment !== 'all' || prefs.pouch !== 'all' || !!q
  const select = 'rounded-md border border-white/15 bg-gray-900 px-2 py-1 text-xs text-white/80 focus:border-amber-400/50 focus:outline-none'

  const tabs: [View, ReactNode][] = [
    ['elisa', <><span className="font-semibold text-violet-300">Elisa</span> <span className="text-white/80">{left.Elisa} left</span></>],
    ['cathy', <><span className="font-semibold text-orange-300">Cathy</span> <span className="text-white/80">{left.Cathy} left</span></>],
    ['all', <><span className="font-semibold text-white/90">Everything</span> <span className="text-white/60">{done} of {items.length} done</span></>],
  ]

  return wrap(
    <>
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm" role="tablist" aria-label="Whose list">
        {tabs.map(([id, label]) => {
          const on = prefs.view === id
          return (
            <button
              key={id}
              role="tab"
              aria-selected={on}
              onClick={() => setPrefs({ view: id })}
              className={`rounded-full px-3 py-1 transition-colors ${on ? 'bg-white/15 ring-1 ring-white/30' : 'bg-white/5 hover:bg-white/10'}`}
            >
              {label}
            </button>
          )
        })}
        {!adding && (
          <button onClick={() => setAdding(true)} className="ml-auto rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-gray-950 hover:bg-amber-300">+ Add an item</button>
        )}
      </div>

      {adding && (
        <form onSubmit={e => { e.preventDefault(); add() }} className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-white/5 p-2">
          <input autoFocus value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Item name" className={`${select} w-40`} />
          <select aria-label="New item who" value={draft.who} onChange={e => setDraft({ ...draft, who: e.target.value })} className={select}>
            <option value="">Who packs it?</option>
            {WHO_ORDER.map(k => <option key={k} value={k}>{WHO[k].label}</option>)}
          </select>
          <select aria-label="New item category" value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })} className={select}>
            <option value="">Category</option>
            {ADD_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="New item pouch" value={draft.pouch} onChange={e => setDraft({ ...draft, pouch: e.target.value })} className={select}>
            <option value="">No pouch</option>
            {POUCHES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <select aria-label="New item bag" value={draft.bag} onChange={e => setDraft({ ...draft, bag: e.target.value })} className={select}>
            <option value="">Bag (optional)</option>
            {COMPARTMENT_ORDER.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <button type="submit" disabled={addBusy} className="rounded-md bg-amber-400 px-3 py-1 text-xs font-semibold text-gray-950 disabled:opacity-50">{addBusy ? 'Adding...' : 'Add'}</button>
          <button type="button" onClick={() => { setAdding(false); setAddError(null) }} className="text-xs text-white/50 hover:text-white">Done</button>
          {addError && <span className="w-full text-xs text-red-300">{addError}</span>}
          <span className="w-full text-[10px] text-white/35">This trip only. The master list is not changed.</span>
        </form>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input value={prefs.q} onChange={e => setPrefs({ q: e.target.value })} placeholder="Find an item" className={`${select} w-36`} />
        <label className="flex items-center gap-1 text-[11px] text-white/40">
          Group
          <select aria-label="Group by" value={prefs.groupBy} onChange={e => setPrefs({ groupBy: e.target.value as GroupBy })} className={select}>
            <option value="pouch">By pouch</option>
            <option value="bag">By bag</option>
            <option value="category">By category</option>
            <option value="none">No groups</option>
          </select>
        </label>
        <select aria-label="Pouch" value={prefs.pouch} onChange={e => setPrefs({ pouch: e.target.value })} className={select}>
          <option value="all">Any pouch</option>
          {pouches.map(p => <option key={p} value={p}>{p}</option>)}
          <option value={NONE}>No pouch</option>
        </select>
        <button onClick={() => setMoreFilters(m => !m)} aria-expanded={moreFilters} className="text-[11px] text-white/60 underline hover:text-white">
          {moreFilters ? 'Fewer filters' : 'More filters'}
        </button>
        {filtered && <button onClick={() => setPrefs({ status: 'all', who: 'all', category: 'all', compartment: 'all', pouch: 'all', q: '' })} className="text-[11px] text-amber-400 underline">Clear filters</button>}
        {filtered && <span className="text-[11px] text-white/40">{shown.length} shown</span>}
        {moreFilters && (
          <div className="flex w-full flex-wrap items-center gap-2">
            {prefs.view === 'all' && (
              <select aria-label="Status" value={prefs.status} onChange={e => setPrefs({ status: e.target.value as Status })} className={select}>
                <option value="all">Any status</option>
                <option value="unpacked">Not done</option>
                <option value="packed">Done</option>
              </select>
            )}
            <select aria-label="Who" value={prefs.who} onChange={e => setPrefs({ who: e.target.value })} className={select}>
              <option value="all">Anyone</option>
              {WHO_ORDER.map(k => <option key={k} value={k}>{WHO[k].label}</option>)}
            </select>
            <select aria-label="Category" value={prefs.category} onChange={e => setPrefs({ category: e.target.value })} className={select}>
              <option value="all">All categories</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select aria-label="Bag" value={prefs.compartment} onChange={e => setPrefs({ compartment: e.target.value })} className={select}>
              <option value="all">Any bag</option>
              {compartments.map(c => <option key={c} value={c}>{c}</option>)}
              <option value={NONE}>Bag not set</option>
            </select>
            <label className="flex items-center gap-1 text-[11px] text-white/40">
              Sort
              <select aria-label="Sort" value={prefs.sort} onChange={e => setPrefs({ sort: e.target.value as Sort })} className={select}>
                <option value="name">A to Z</option>
                <option value="who">By who</option>
                <option value="unpacked-first">Not done first</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {error && <p className="mb-3 rounded-md bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
      {removed && (
        <p className="mb-3 flex items-center gap-2 rounded-md bg-white/5 px-3 py-2 text-xs text-white/70">
          Removed {removed.name} from this trip&apos;s list.
          <button onClick={undoRemove} className="font-semibold text-amber-400 underline">Undo</button>
          <button onClick={() => setRemoved(null)} className="ml-auto text-white/40 hover:text-white" aria-label="Dismiss">✕</button>
        </p>
      )}
      {shown.length === 0 && <p className="text-sm text-white/50">{person ? 'Nothing left to pack here.' : 'Nothing matches these filters.'}</p>}

      {shown.length > 0 && (
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-gray-950">
            <tr className="border-b border-white/15 text-[11px] uppercase tracking-wider text-white/45">
              <th className="py-2 pl-1 text-left font-semibold">Item</th>
              <th className="hidden py-2 text-left font-semibold sm:table-cell">Who</th>
              <th className="hidden py-2 text-left font-semibold md:table-cell">Bag</th>
              <th className="w-16 py-2 text-center font-semibold text-violet-300">Elisa</th>
              <th className="w-16 py-2 text-center font-semibold text-orange-300">Cathy</th>
              <th className="w-8 py-2"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          {sections.map(([key, list]) => {
            const scope = groupScope(key)
            const owed = person ? list.filter(i => stillToPack(i, person)) : []
            const isPouch = prefs.groupBy === 'pouch'
            const pouchFilter = key === NO_POUCH ? NONE : key
            return (
              <tbody key={key || 'all'} data-group={key}>
                {key && <tr>
                  <td colSpan={6} className="pb-1 pl-1 pt-4">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider">
                      {isPouch ? (
                        <button
                          onClick={() => setPrefs({ pouch: prefs.pouch === pouchFilter ? 'all' : pouchFilter })}
                          aria-pressed={prefs.pouch === pouchFilter}
                          className="font-semibold text-white/60 hover:text-white"
                        >
                          {key}
                        </button>
                      ) : (
                        <span className="font-semibold text-white/40">{key}</span>
                      )}
                      <span className="normal-case tracking-normal text-white/35">{scope.filter(remaining).length} of {scope.length} left</span>
                      {person && isPouch && key !== NO_POUCH && owed.length > 0 && (
                        confirmingGroup === key ? (
                          <span className="normal-case tracking-normal">
                            <button onClick={() => packAll(owed, person)} className="font-semibold text-emerald-300 hover:text-emerald-200">Pack {owed.length}</button>
                            <button onClick={() => setConfirmingGroup(null)} className="ml-2 text-white/50 hover:text-white">Cancel</button>
                          </span>
                        ) : (
                          <button onClick={() => setConfirmingGroup(key)} className="rounded-full bg-white/5 px-2 py-0.5 normal-case tracking-normal text-white/60 hover:bg-white/10 hover:text-white">
                            Pack all
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>}
                {list.map(item => {
                  const busy = saving.has(item.id)
                  const finished = isDone(item)
                  const w = WHO[whoKey(item)]
                  const shared = whoKey(item) === 'Shared'
                  return (
                    <tr key={item.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="py-1.5 pl-1">
                        <span className={finished ? 'text-white/35 line-through' : 'text-white/90'}>{item.name}</span>
                        {prefs.groupBy !== 'pouch' && item.pouch && <span className="ml-2 text-[10px] text-white/40">{item.pouch}</span>}
                        <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ring-1 sm:hidden ${w.className}`}>{w.label}</span>
                        <span className="block md:hidden">{bagSelect(item, '-ml-0.5')}</span>
                      </td>
                      <td className="hidden py-1.5 sm:table-cell">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${w.className}`}>{w.label}</span>
                      </td>
                      <td className="hidden py-1.5 md:table-cell">{bagSelect(item)}</td>
                      {PEOPLE.map(p => {
                        const own = p === 'Elisa' ? item.elisaPacked : item.cathyPacked
                        const other = p === 'Elisa' ? item.cathyPacked : item.elisaPacked
                        return (
                          <td key={p} className="py-1.5 text-center">
                            {!packsIt(item, p) ? (
                              <span className="text-white/20" title={`${w.label}: not ${p}'s to pack`}>-</span>
                            ) : shared && other && !own ? (
                              <span className="text-[10px] text-emerald-300/70" title={`${p === 'Elisa' ? 'Cathy' : 'Elisa'} packed it`}>covered</span>
                            ) : (
                              <span className="inline-flex"><Box on={own} label={`${p} packed ${item.name}`} disabled={busy} onClick={() => tick(item, p)} /></span>
                            )}
                          </td>
                        )
                      })}
                      <td className="py-1.5 pr-1 text-right">
                        {confirming === item.id ? (
                          <span className="whitespace-nowrap text-[11px]">
                            <button onClick={() => remove(item)} className="font-semibold text-red-300 hover:text-red-200">Remove</button>
                            <button onClick={() => setConfirming(null)} className="ml-2 text-white/50 hover:text-white">Keep</button>
                          </span>
                        ) : (
                          <button
                            onClick={() => setConfirming(item.id)}
                            aria-label={`Remove ${item.name} from this trip`}
                            title="Remove from this trip's list"
                            className="rounded px-1 text-white/25 hover:bg-white/10 hover:text-red-300"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            )
          })}
        </table>
      )}
    </>
  )
}
