import type { TripItem } from './types'
import type { ParsedTime } from './time'

/**
 * The four levels of her travel rule, 2026-12-27: "reserved (reservation made
 * and confirmed) confirmed (have to go that day, slotted in for that day)
 * (assigned, could work for that day) and shortlisted which is just not
 * assigned at all to a day". Reserved and Confirmed share the Notion status
 * Confirmed; the Reservation Made tick tells them apart.
 */
export type ListName = 'Reserved' | 'Confirmed' | 'Assigned' | 'Shortlisted'

export function listName(item: { status: string | null; reservationMade?: boolean } | null | undefined): ListName | null {
  const status = item?.status
  if (status === 'Confirmed') return item!.reservationMade ? 'Reserved' : 'Confirmed'
  if (status === 'Assigned' || status === 'Reservation Pending') return 'Assigned'
  if (status === 'Shortlisted' || status === 'Researching') return 'Shortlisted'
  return null
}

export interface ReservationTag {
  list: ListName
  /** What the level alone hides: a booking asked for and not made. */
  note: string | null
}

export function reservationTag(item: TripItem): ReservationTag {
  const list = listName(item) ?? 'Shortlisted'
  return { list, note: item.status === 'Reservation Pending' ? 'requested' : null }
}

/**
 * Notes as the app shows them: what the place is, never how the row got its
 * status. Elisa, 2026-12-23: "No verbose notes in the app, including Claude's
 * working notes or change-history text such as 'Elisa marked __'."
 * A sentence that carries a dated stamp, a quoted remark, or names who decided
 * it is history and is dropped; a history aside in brackets is cut out of the
 * sentence it sits in.
 */
const ASIDE = /\s*\([^)]*(?:\b(?:Claude|Gemini|Muse)\b|\d{4}-\d{2}-\d{2}|\bElisa(?:'s)?[\s:])[^)]*\)/g
const CHECK_WORD = /\s*,?\s*\b(?:UN)?VERIFIED\b[,:]?/g
const LEAD_TAG = /^(?:(?:OPTIONAL|NOTE|DAYTIME)\s*[:,.]?|Added from [^:.]*:)\s*/
const SENTENCE_END = /(?<=[.!?])(?<!\b(?:St|Mt|Dr|Mr|Mrs|Ms|vs|ca)\.)\s+(?=["“(\[]?\p{Lu})/u
const HISTORY = [
  /\b\d{4}-\d{2}-\d{2}\b/,
  /^\[/,
  /\bElisa(?:'s)?\s+(?:marked|said|picked|chose|confirmed|approved|moved|asked|shared|wants|wanted|decided|booked|set|has|kept|dropped|ok|yes|word|ask|original)\b|\bElisa:\s|\b(?:Claude|Gemini|Muse)\b/i,
  /^(?:ASSIGNED|CONFIRMED|MOVED|KEPT|DROPPED|CANCELLED|WHY)\b/,
  /^(?:Sources?:|Back to (?:Shortlisted|Researching)|Idea(?: only)?[,.]|No date\.?$)/i,
  /["“][^"”]*\s[^"”]*\s[^"”]*["”]/,
]

function cleanLine(line: string): string {
  const text = line.replace(ASIDE, '').replace(CHECK_WORD, '').replace(LEAD_TAG, '').trim()
  return text
    .split(SENTENCE_END)
    .map(s => s.trim())
    .filter(s => s && !HISTORY.some(h => h.test(s)))
    .join(' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/^[.,;:]\s*/, '')
    .trim()
}

export function cleanNotes(notes: string): string {
  return notes.split('\n').map(cleanLine).filter(Boolean).join('\n')
}

export function firstLine(notes: string): string {
  return cleanNotes(notes).split('\n')[0] ?? ''
}

export function laterLines(notes: string): string[] {
  return cleanNotes(notes).split('\n').slice(1)
}

/** A range or a rough word is left as typed. */
export function clockLabel(time: ParsedTime): string {
  if (!time.label) return ''
  if (!time.exact || !/^\d{1,2}(:\d{2})?\s*(am|pm|a|p)?$/i.test(time.label.trim())) return time.label
  const hour24 = Math.floor(time.sortKey / 60) % 24
  const minute = time.sortKey % 60
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`
}
