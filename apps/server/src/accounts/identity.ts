/**
 * Reserved account identities.
 *
 * 'limitless' and 'moon' are privileged names: they always get the fixed
 * public IDs limitless#1 / moon#2 and the full roster. They are reserved
 * before creation, so a stranger can never register them first, and the
 * unique username/public-id indexes keep them locked afterwards.
 *
 * Claiming a reserved name needs RESERVED_CLAIM_SECRET (an environment
 * secret, never stored in the repository). Without it reserved registration
 * is simply refused: a closed door, never a takeover.
 */

import { createHash, timingSafeEqual } from 'node:crypto'

export interface ReservedIdentity {
  username: string
  usernameKey: string
  publicId: string
  discriminator: string
}

export const RESERVED_IDENTITIES: readonly ReservedIdentity[] = [
  { username: 'limitless', usernameKey: 'limitless', publicId: 'limitless#1', discriminator: '1' },
  { username: 'moon', usernameKey: 'moon', publicId: 'moon#2', discriminator: '2' },
]

/** The reserved identity for a normalized username key, if any. */
export function reservedIdentityFor(
  usernameKeyValue: string | null | undefined,
): ReservedIdentity | undefined {
  if (!usernameKeyValue) return undefined
  const key = usernameKeyValue.trim().toLowerCase()
  return RESERVED_IDENTITIES.find((entry) => entry.usernameKey === key)
}

/** True only when the account owns BOTH the reserved name and its public ID. */
export function hasReservedIdentity(account: {
  username_key: string | null
  public_id: string | null
}): boolean {
  const reserved = reservedIdentityFor(account.username_key)
  if (!reserved || !account.public_id) return false
  return account.public_id.toLowerCase() === reserved.publicId.toLowerCase()
}

/**
 * Constant-time comparison against RESERVED_CLAIM_SECRET.
 * Both sides are hashed first so different lengths compare safely.
 */
export function claimMatches(provided: string | undefined | null): boolean {
  const secret = process.env.RESERVED_CLAIM_SECRET
  if (!secret || !provided) return false
  const a = createHash('sha256').update(provided, 'utf8').digest()
  const b = createHash('sha256').update(secret, 'utf8').digest()
  return timingSafeEqual(a, b)
}
