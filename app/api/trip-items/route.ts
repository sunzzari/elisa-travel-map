import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { authorize } from '@/lib/edit-auth'
import { fetchAllTrips, fetchTripItems, fetchTripLegs } from '@/lib/notion'
import { notionFor } from '@/lib/places-write'
import { createTripItem, parseNewTripItem, StatusInputError } from '@/lib/trip-item-write'

/** Save a looked-up place to a trip as an idea. Same passcode as every other save. */
export async function POST(request: Request) {
  const auth = await authorize(request)
  if ('refused' in auth) return auth.refused
  const notion = notionFor(auth.caller)

  let place
  try {
    place = parseNewTripItem(await request.json())
  } catch (err) {
    const message = err instanceof StatusInputError ? err.message : 'Bad request body'
    return NextResponse.json({ error: message }, { status: 400 })
  }

  const trip = (await fetchAllTrips()).find(t => t.id.replace(/-/g, '') === place.tripId)
  if (!trip) return NextResponse.json({ error: 'Trip not found' }, { status: 404 })

  try {
    const [existing, legs] = await Promise.all([fetchTripItems(trip.id), fetchTripLegs(trip.id)])
    const item = await createTripItem(notion, place, trip, existing, legs.ok ? legs.value : [])
    revalidatePath(`/${place.tripId}/itinerary`)
    return NextResponse.json({ ok: true, item })
  } catch (err) {
    if (err instanceof StatusInputError) return NextResponse.json({ error: err.message }, { status: 400 })
    console.error('Trip item create failed:', err)
    return NextResponse.json({ error: 'Notion did not save this. Check the trip in Notion.' }, { status: 502 })
  }
}
