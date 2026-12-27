import { fetchAllTrips } from '@/lib/notion'
import { findLiveTrip, findNextTrip, tripSlug } from '@/lib/trip'
import { todayInZone } from '@/lib/day'
import { redirect } from 'next/navigation'

// Bookmarkable shortcut: elisa-travel-map.vercel.app/today always lands on the
// day view of whatever trip is running, so the URL never has to change mid-trip.
// Worked out on every visit: the answer carries today's date, so a stored
// copy would open yesterday on the first tap of the morning (audit 2026-12-27).
export const dynamic = 'force-dynamic'

export default async function TodayRedirect() {
  const trips = await fetchAllTrips()
  const today = new Date().toISOString().slice(0, 10)

  // The link in Muse's daily digest, the one map Elisa and Cathy both look
  // at (2026-12-28): today's day in the trip's own zone, pins coloured by
  // level. The address carries the view, so it wins over a saved one.
  const live = findLiveTrip(trips, today)
  const trip = live ?? findNextTrip(trips, today)
  if (!trip) redirect('/')
  // fit=day: framed on that day's own things (her words, 2026-12-28: "it
  // should just zoom into allt he things for the day"), never a saved camera.
  const day = live ? `&day=${todayInZone(live.timeZone)}&fit=day` : ''
  redirect(`/${tripSlug(trip)}/itinerary?view=trip${day}&colour=level`)
}
