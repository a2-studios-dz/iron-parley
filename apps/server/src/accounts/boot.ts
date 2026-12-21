/**
 * Idempotent account maintenance run on every server boot.
 *
 * 1. The owner account created in an earlier release as 'Aymen aouni'
 *    (aymen-aouni#9161) is renamed to 'limitless' (limitless#1). The password
 *    hash is never touched: the same password keeps working.
 * 2. Reserved identities (limitless#1, moon#2) get the full roster.
 *
 * Safe on every boot: it does nothing once the target state exists, and it
 * never overwrites an account that does not match the old owner identity.
 */

import type { Queryable } from '../db'
import { grantAllChampions, type AccountRow } from '../auth/service'
import { hasReservedIdentity, RESERVED_IDENTITIES } from './identity'

const OWNER_FROM_PUBLIC_ID = 'aymen-aouni#9161'
const OWNER_FROM_USERNAME_KEY = 'aymen aouni'
const OWNER_TO_USERNAME = 'limitless'
const OWNER_TO_USERNAME_KEY = 'limitless'
const OWNER_TO_PUBLIC_ID = 'limitless#1'
const OWNER_TO_DISCRIMINATOR = '1'

export interface BootMigrationResult {
  /** The old owner row was renamed on this boot. */
  renamed: boolean
  /** Reserved accounts that received the roster on this boot. */
  granted: string[]
}

export async function runAccountBootMigration(db: Queryable): Promise<BootMigrationResult> {
  const result: BootMigrationResult = { renamed: false, granted: [] }

  // --- 1. Rename the owner account -----------------------------------
  let source = (
    await db.query<AccountRow>('SELECT * FROM accounts WHERE lower(public_id) = lower($1)', [
      OWNER_FROM_PUBLIC_ID,
    ])
  ).rows[0]
  if (!source) {
    source = (
      await db.query<AccountRow>('SELECT * FROM accounts WHERE username_key = $1', [
        OWNER_FROM_USERNAME_KEY,
      ])
    ).rows[0]
  }

  if (source && source.username_key !== OWNER_TO_USERNAME_KEY) {
    const clash = await db.query<{ id: string }>(
      `SELECT id FROM accounts
        WHERE id <> $3 AND (username_key = $1 OR lower(public_id) = lower($2))
        LIMIT 1`,
      [OWNER_TO_USERNAME_KEY, OWNER_TO_PUBLIC_ID, source.id],
    )
    if (!clash.rows[0]) {
      try {
        await db.query(
          `UPDATE accounts
              SET username = $2, username_key = $3, display_name = $2,
                  public_id = $4, discriminator = $5, updated_at = now()
            WHERE id = $1`,
          [
            source.id,
            OWNER_TO_USERNAME,
            OWNER_TO_USERNAME_KEY,
            OWNER_TO_PUBLIC_ID,
            OWNER_TO_DISCRIMINATOR,
          ],
        )
        result.renamed = true
      } catch {
        // A concurrent boot won the race; the unique indexes keep it correct.
      }
    }
  }

  // --- 2. Full roster for every reserved identity ----------------------
  for (const reserved of RESERVED_IDENTITIES) {
    const { rows } = await db.query<AccountRow>(
      'SELECT * FROM accounts WHERE username_key = $1',
      [reserved.usernameKey],
    )
    const account = rows[0]
    if (!account || !hasReservedIdentity(account)) continue
    if (await grantAllChampions(db, account.id)) result.granted.push(reserved.username)
  }

  return result
}
