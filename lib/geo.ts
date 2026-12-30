import type { TripItem } from './types'

export interface UserLocation {
  lat: number
  lng: number
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * (Math.PI / 180)
  const dLng = (lng2 - lng1) * (Math.PI / 180)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)}m`
  return `${km.toFixed(1)}km`
}

// Flight and train pins sit on the station or airport from the booking, and their
// names ("Train: Salzburg to Vienna") are not places, so they open at the pin.
const PIN_ONLY_TYPES = new Set(['Flight', 'Train'])

/**
 * What Google Maps searches for: the place's name plus its street address (or its
 * city when there is none). Never the Venue field: in Vienna 2026 Venue holds the
 * street and district ("Herrengasse, Innere Stadt" for Cafe Central), so searching
 * it opened a street instead of the place (Elisa, 2026-11-22).
 */
function placeQuery(item: TripItem): string | null {
  if (PIN_ONLY_TYPES.has(item.type ?? '') && item.coordinates) return null
  const name = item.name.replace(/\s*\([^)]*\)/g, '').trim() || item.name
  return [name, item.address || item.legCity].filter(Boolean).join(', ')
}

export function copyText(item: TripItem): string {
  return placeQuery(item) ?? [item.name, item.address || item.legCity].filter(Boolean).join(', ')
}

export function mapsUrl(item: TripItem, origin?: UserLocation | null): string {
  const query = placeQuery(item)
  const pin = item.coordinates ? `${item.coordinates.lat},${item.coordinates.lng}` : null
  if (origin && (query || pin)) {
    // An address gives Google the place itself; without one, the pin is the surer end.
    const destination = query && (item.address || !pin) ? encodeURIComponent(query) : pin
    return (
      `https://www.google.com/maps/dir/?api=1` +
      `&origin=${origin.lat},${origin.lng}` +
      `&destination=${destination}` +
      `&travelmode=walking`
    )
  }
  return `https://www.google.com/maps/search/?api=1&query=${query ? encodeURIComponent(query) : pin}`
}
