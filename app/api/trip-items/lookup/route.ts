import { NextResponse } from 'next/server'
import { refuseWithoutPasscode } from '@/lib/edit-auth'
import { MapLinkError, pinFromMapLink } from '@/lib/map-link'
import { areaAroundPins, lookupPlace } from '@/lib/place-lookup'

const LINK_HINT = "Paste the place's Google Maps link instead."

/**
 * Places to look at on a trip's map before anything is saved. Elisa,
 * 2026-12-23: "search for a Google Maps entry and see it on the map in
 * relation to everything else, just to look." Nothing is written here.
 *
 * A pasted Google or Apple Maps link gives its own pin. A name is searched in
 * the free lookup (lib/place-lookup.ts), inside the box the trip's pins cover.
 *
 *   GET /api/trip-items/lookup?q=Nijo%20Castle&s=34.9&w=135.6&n=35.1&e=135.8&area=Kyoto
 */
export async function GET(request: Request) {
  const refused = await refuseWithoutPasscode(request)
  if (refused) return refused

  const params = new URL(request.url).searchParams
  const q = (params.get('q') ?? '').trim().slice(0, 2000)
  if (!q) return NextResponse.json({ error: 'q required' }, { status: 400 })

  if (/^https?:\/\//i.test(q) || /\b(?:maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google\.|maps\.apple\.com)/i.test(q)) {
    try {
      const pin = await pinFromMapLink(q)
      const named = /\/place\/([^/@]+)/.exec(q)?.[1]
      const name = named ? decodeURIComponent(named.replace(/\+/g, ' ')).trim() : ''
      return NextResponse.json({ matches: [{ name, address: '', ...pin }] })
    } catch (err) {
      return NextResponse.json({ matches: [], note: err instanceof MapLinkError ? err.message : 'That link could not be read.' })
    }
  }

  const [s, w, n, e] = ['s', 'w', 'n', 'e'].map(k => (params.get(k) === null ? NaN : Number(params.get(k))))
  if (![s, w, n, e].every(Number.isFinite)) {
    return NextResponse.json({ matches: [], note: `This trip has no pins yet. ${LINK_HINT}` })
  }
  const area = areaAroundPins((params.get('area') ?? '').trim().slice(0, 200), [{ lat: s, lng: w }, { lat: n, lng: e }], 100)
  if (!area) return NextResponse.json({ matches: [], note: LINK_HINT })
  const matches = await lookupPlace(q.slice(0, 200), { ...area, kind: 'activity' })
  return NextResponse.json({
    matches: matches.map(({ name, address, lat, lng }) => ({ name, address, lat, lng })),
    ...(matches.length ? {} : { note: `No match near this trip. ${LINK_HINT}` }),
  })
}
