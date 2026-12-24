// Copied into each app that personal.elisafazzari.com unlocks. Source of truth: elisa-portal/lib/portal-auth.ts.
// Keep every copy identical.
import type { NextRequest } from 'next/server'

export const PORTAL_COOKIE = 'ef_portal'
export const PORTAL_MAX_AGE_S = 30 * 24 * 60 * 60

/** What one person's sign-in may open. 'jobs-beat' is the Jobs for Beat page alone. */
export const SITES = ['home', 'jobs', 'jobs-beat', 'ms4', 'map', 'language', 'budget', 'family', 'family-admin'] as const
export type Site = (typeof SITES)[number]

export type PortalPerson = { id: string; name: string; access: Site[] }

const TOKEN_KIND = 'p2'
const ID = /^[a-z][a-z0-9-]{0,31}$/
const VER = /^[0-9a-f]{16}$/
const LIVE_CHECK_MS = 30_000
const ENCODER = new TextEncoder()

async function hmac(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    ENCODER.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, ENCODER.encode(value)))
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0')
  return s
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function signPortalToken(id: string, ver: string, now = Date.now()): Promise<string> {
  const secret = process.env.PORTAL_SECRET
  if (!secret) throw new Error('PORTAL_SECRET missing')
  if (!ID.test(id) || !VER.test(ver)) throw new Error('bad person id or version')
  const payload = `${TOKEN_KIND}.${id}.${ver}.${now}`
  return `${payload}.${await hmac(secret, payload)}`
}

/** Signature and age only; who the person is now comes from the live check. */
export async function readPortalToken(value: string | undefined): Promise<{ id: string; ver: string } | null> {
  const secret = process.env.PORTAL_SECRET
  if (!value || !secret) return null
  const parts = value.split('.')
  if (parts.length !== 5 || parts[0] !== TOKEN_KIND) return null
  const [, id, ver, issuedAt, sig] = parts
  const issuedAtMs = Number(issuedAt)
  if (!ID.test(id) || !VER.test(ver) || !/^\d{1,15}$/.test(issuedAt) || !Number.isFinite(issuedAtMs)) return null
  const age = Date.now() - issuedAtMs
  if (age < -60_000 || age > PORTAL_MAX_AGE_S * 1000) return null
  const expected = await hmac(secret, parts.slice(0, 4).join('.'))
  return sameText(expected, sig) ? { id, ver } : null
}

export function portalOrigin(): string {
  return (process.env.PORTAL_ORIGIN || 'https://personal.elisafazzari.com').replace(/\/+$/, '')
}

export type PersonLookup = (token: string) => Promise<PortalPerson | null>

function isPerson(v: unknown): v is PortalPerson {
  const p = v as PortalPerson
  return (
    !!p && typeof p.id === 'string' && ID.test(p.id) && typeof p.name === 'string' &&
    Array.isArray(p.access) && p.access.every(s => (SITES as readonly string[]).includes(s))
  )
}

/** Asks the portal whether this sign-in still stands (password unchanged, person not removed). */
const askPortal: PersonLookup = async token => {
  try {
    const res = await fetch(`${portalOrigin()}/api/portal-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const body = (await res.json()) as { person?: unknown }
    return isPerson(body.person) ? body.person : null
  } catch {
    return null
  }
}

const recent = new Map<string, { person: PortalPerson | null; at: number }>()

/** The person signed in with this cookie, or null. A changed password or removed person fails within LIVE_CHECK_MS. */
export async function portalPerson(value: string | undefined, lookup: PersonLookup = askPortal): Promise<PortalPerson | null> {
  const claim = await readPortalToken(value)
  if (!claim || !value) return null
  const seen = recent.get(value)
  if (seen && Date.now() - seen.at < LIVE_CHECK_MS) return seen.person
  const person = await lookup(value)
  const ok = person && person.id === claim.id ? person : null
  if (recent.size > 500) recent.clear()
  recent.set(value, { person: ok, at: Date.now() })
  return ok
}

export function canOpen(person: PortalPerson | null, site: Site): boolean {
  return !!person && person.access.includes(site)
}

export function portalPersonFor(req: NextRequest): Promise<PortalPerson | null> {
  return portalPerson(req.cookies.get(PORTAL_COOKIE)?.value)
}

export function portalCookieFromHeader(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === PORTAL_COOKIE) return rest.join('=')
  }
  return undefined
}

/**
 * Portal sign-in address for a browser this site turns away, or null where the portal cookie cannot reach (vercel.app).
 * denied: signed in, but as someone this site is not open to.
 */
export function portalLoginUrl(req: NextRequest, denied = false): string | null {
  const override = process.env.PORTAL_LOGIN_URL
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim()
  const hostname = host.split(':')[0]
  const onOurDomain = hostname === 'elisafazzari.com' || hostname.endsWith('.elisafazzari.com')
  if (!override && !onOurDomain) return null
  const here = onOurDomain
    ? `https://${hostname}${req.nextUrl.pathname}${req.nextUrl.search}`
    : req.nextUrl.href
  const login = new URL(override || `${portalOrigin()}/login`)
  login.searchParams.set('next', here)
  if (denied) login.searchParams.set('denied', '1')
  return login.toString()
}
