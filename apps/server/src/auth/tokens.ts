import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { SignJWT, jwtVerify, type JWTPayload } from 'jose'

export interface AccessClaims extends JWTPayload {
  sub: string
  kind: 'guest' | 'registered'
  name: string
}

const secretKey = () =>
  new TextEncoder().encode(
    process.env.JWT_SECRET ?? 'iron-parley-dev-secret-do-not-ship',
  )

export async function signAccessToken(account: {
  id: string
  kind: 'guest' | 'registered'
  display_name: string
}): Promise<string> {
  return new SignJWT({ kind: account.kind, name: account.display_name })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(account.id)
    .setIssuedAt()
    .setExpirationTime(process.env.ACCESS_TTL ?? '15m')
    .sign(secretKey())
}

export async function verifyAccessToken(token: string): Promise<AccessClaims> {
  const { payload } = await jwtVerify(token, secretKey())
  if (typeof payload.sub !== 'string') throw new Error('missing subject')
  return payload as AccessClaims
}

export function hashRefreshToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex')
}

export function newRefreshToken(): { raw: string; hash: string; id: string } {
  const raw = randomBytes(32).toString('base64url')
  return { raw, hash: hashRefreshToken(raw), id: randomUUID() }
}

export function refreshExpiry(): Date {
  const days = Number(process.env.REFRESH_TTL_DAYS ?? 30)
  return new Date(Date.now() + (Number.isFinite(days) ? days : 30) * 86400000)
}
