/**
 * Password hashing.
 * Node's built-in scrypt with a per-user random salt and a versioned, textual
 * digest. Comparison is timing-safe. Legacy bcrypt digests (from older local
 * databases) are still verifiable, but every new hash is scrypt.
 */

import { randomBytes, scrypt as scryptRaw, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptRaw) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>

export const SCRYPT_N = 16384
export const SCRYPT_R = 8
export const SCRYPT_P = 1
const KEY_LEN = 64
const SALT_LEN = 16
// 128 * N * r bytes for the working memory, with headroom for the key.
const MAX_MEM = 128 * SCRYPT_N * SCRYPT_R * 2

const derive = (password: string, salt: Buffer): Promise<Buffer> =>
  scrypt(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: MAX_MEM })

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LEN)
  const key = await derive(password, salt)
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64')}$${key.toString('base64')}`
}

async function verifyScrypt(password: string, digest: string): Promise<boolean> {
  const parts = digest.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, n, r, p, saltB64, keyB64] = parts
  const salt = Buffer.from(saltB64, 'base64')
  const expected = Buffer.from(keyB64, 'base64')
  const options = {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 128 * Number(n) * Number(r) * 2,
  }
  if (!Number.isFinite(options.N) || !Number.isFinite(options.r) || !Number.isFinite(options.p)) {
    return false
  }
  const actual = await scrypt(password, salt, expected.length, options)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function verifyPassword(password: string, digest: string): Promise<boolean> {
  if (digest.startsWith('$2')) {
    const { compare } = await import('bcryptjs')
    return compare(password, digest)
  }
  return verifyScrypt(password, digest)
}
