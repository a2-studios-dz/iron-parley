/**
 * Launch auth gate rules.
 *
 * The gate is shown before the menu unless the device already holds a
 * REGISTERED session. A guest session is not "signed in", so it never opens
 * the gate by itself.
 *
 * The guest choice is remembered in sessionStorage only: it survives a reload
 * in the same tab/WebView but is gone on a fresh launch, so it can never
 * bypass the gate the next time the app starts. Signing in is remembered in
 * localStorage by the cloud session itself (see api/cloud.ts).
 */

import type { CloudAccount, CloudSession } from '../api/cloud'

export const GUEST_CONTINUE_KEY = 'iron-parley-guest-continue-v1'

export function isRegisteredAccount(account: CloudAccount | null | undefined): boolean {
  return account?.kind === 'registered'
}

export function shouldShowAuthGateFor(
  account: CloudAccount | null | undefined,
  guestContinued: boolean,
): boolean {
  return !isRegisteredAccount(account) && !guestContinued
}

export function shouldShowAuthGate(
  session: CloudSession | null | undefined,
  guestContinued: boolean,
): boolean {
  return shouldShowAuthGateFor(session?.account, guestContinued)
}

export function readGuestContinue(): boolean {
  try {
    return sessionStorage.getItem(GUEST_CONTINUE_KEY) === '1'
  } catch {
    return false
  }
}

export function rememberGuestContinue(): void {
  try {
    sessionStorage.setItem(GUEST_CONTINUE_KEY, '1')
  } catch {
    // Storage unavailable: the gate simply shows again after a reload.
  }
}

export function clearGuestContinue(): void {
  try {
    sessionStorage.removeItem(GUEST_CONTINUE_KEY)
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
