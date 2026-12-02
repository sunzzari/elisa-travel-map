// Copied into each app that personal.elisafazzari.com unlocks. Source of truth: elisa-portal/lib/portal-auth.ts.
// Keep every copy identical; the token format must match elisa-portal/lib/auth.ts.
import type { NextRequest } from 'next/server'

export const PORTAL_COOKIE = 'ef_portal'
const PORTAL_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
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

export async function verifyPortalSession(value: string | undefined): Promise<boolean> {
  const secret = process.env.PORTAL_SECRET
  if (!value || !secret) return false
  const parts = value.split('.')
  if (parts.length !== 2) return false
  const [issuedAt, sig] = parts
  const issuedAtMs = Number(issuedAt)
  if (!issuedAt || !sig || !Number.isFinite(issuedAtMs)) return false
  if (Date.now() - issuedAtMs > PORTAL_MAX_AGE_MS) return false
  const expected = await hmac(secret, issuedAt)
  if (expected.length !== sig.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i)
  return diff === 0
}

export function hasPortalSession(req: NextRequest): Promise<boolean> {
  return verifyPortalSession(req.cookies.get(PORTAL_COOKIE)?.value)
}

export function portalCookieFromHeader(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === PORTAL_COOKIE) return rest.join('=')
  }
  return undefined
}

/** Portal sign-in address for a signed-out browser, or null where the portal cookie cannot reach (vercel.app). */
export function portalLoginUrl(req: NextRequest): string | null {
  const override = process.env.PORTAL_LOGIN_URL
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim()
  const hostname = host.split(':')[0]
  const onOurDomain = hostname === 'elisafazzari.com' || hostname.endsWith('.elisafazzari.com')
  if (!override && !onOurDomain) return null
  const here = onOurDomain
    ? `https://${hostname}${req.nextUrl.pathname}${req.nextUrl.search}`
    : req.nextUrl.href
  const login = new URL(override || 'https://personal.elisafazzari.com/login')
  login.searchParams.set('next', here)
  return login.toString()
}
