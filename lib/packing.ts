import type { PackingItem } from './types'

// Who still owes a packing item. The same rule as the Notion Trip Packing
// formulas and per-person views (~/Dropbox/claude/notion/skills/
// notion-trip-packing/PACKING-STRUCTURE.md), kept in one place here:
//   Each   - on both lists until that person's own box is checked
//   Elisa  - only on Elisa's list; Cathy only on Cathy's
//   Shared - on both lists until EITHER box is checked
//   (none) - treated as Shared, so it never silently drops off both lists

export type Packer = 'Elisa' | 'Cathy'

// The master list's compartments (Notion `Pouch`), the only ones a new item can take.
export const POUCHES = [
  'Always tech', 'Backpack', 'Carry on or checked bag', 'Carry-On Suitcase', 'First Aid All', 'First Aid Staples',
  'Liquids - always red pouch', 'Liquids - supplement', 'Lives in travel backpack', 'Makeup bag',
  'Non liquids toiletries - blue pouch', 'Purse', 'Secure docs pouch', 'Snacks', 'Socks & underwear', 'Tech Overflow',
  'Travel backpack staples pouch', 'Wallet',
]
// Trip lists made before 2026-12-30 still carry these.
export const ALL_POUCHES = [...POUCHES, 'Liquids', 'Tech', 'Staples', 'Staples Flying']

export function stillToPack(item: PackingItem, person: Packer): boolean {
  const own = person === 'Elisa' ? item.elisaPacked : item.cathyPacked
  if (item.who === 'Each') return !own
  if (item.who === 'Elisa' || item.who === 'Cathy') return item.who === person && !own
  return !(item.elisaPacked || item.cathyPacked)
}

export function isDone(item: PackingItem): boolean {
  return !stillToPack(item, 'Elisa') && !stillToPack(item, 'Cathy')
}

export function groupByCategory(items: PackingItem[]): [string, PackingItem[]][] {
  const groups = new Map<string, PackingItem[]>()
  for (const item of items) {
    const list = groups.get(item.category) ?? []
    list.push(item)
    groups.set(item.category, list)
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
}
