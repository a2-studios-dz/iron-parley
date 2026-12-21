/**
 * Reserved account identities.
 *
 * 'limitless' and 'moon' are privileged names: they always get the fixed
 * public IDs limitless#1 / moon#2 and the full roster. They are claimed
 * first-come, first-served: the first registration takes the name without any
 * secret, and the unique username/public-id indexes keep it locked afterwards
 * (a second registration is rejected and the owner signs in normally).
 */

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
