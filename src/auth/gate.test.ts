import { beforeEach, describe, expect, test } from 'vitest'
import type { CloudAccount, CloudSession } from '../api/cloud'
import {
  clearGuestContinue,
  GUEST_CONTINUE_KEY,
  readGuestContinue,
  rememberGuestContinue,
  shouldShowAuthGate,
  shouldShowAuthGateFor,
} from './gate'

const account = (kind: CloudAccount['kind']): CloudAccount => ({
  id: 'acct-1',
  kind,
  displayName: kind === 'registered' ? 'Limitless' : 'Wanderer',
  username: kind === 'registered' ? 'limitless' : null,
  publicId: kind === 'registered' ? 'limitless#1' : null,
})

const session = (kind: CloudAccount['kind']): CloudSession => ({
  accessToken: 'access',
  refreshToken: 'refresh',
  account: account(kind),
})

beforeEach(() => {
  sessionStorage.clear()
  clearGuestContinue()
})

describe('launch auth gate', () => {
  test('a signed-out launch sees the gate first', () => {
    expect(shouldShowAuthGate(null, false)).toBe(true)
    expect(shouldShowAuthGateFor(null, false)).toBe(true)
  })

  test('a guest session is not signed in, so the gate still shows', () => {
    expect(shouldShowAuthGate(session('guest'), false)).toBe(true)
    expect(shouldShowAuthGateFor(account('guest'), false)).toBe(true)
  })

  test('a registered session skips the gate', () => {
    expect(shouldShowAuthGate(session('registered'), false)).toBe(false)
    expect(shouldShowAuthGateFor(account('registered'), false)).toBe(false)
  })

  test('the guest choice is secondary and session-only', () => {
    expect(shouldShowAuthGateFor(account('guest'), true)).toBe(false)
    expect(readGuestContinue()).toBe(false)
    rememberGuestContinue()
    expect(readGuestContinue()).toBe(true)
    expect(sessionStorage.getItem(GUEST_CONTINUE_KEY)).toBe('1')
    // A fresh launch has an empty sessionStorage: the gate comes back.
    sessionStorage.clear()
    expect(readGuestContinue()).toBe(false)
    expect(shouldShowAuthGateFor(account('guest'), readGuestContinue())).toBe(true)
    clearGuestContinue()
    expect(readGuestContinue()).toBe(false)
  })
})
