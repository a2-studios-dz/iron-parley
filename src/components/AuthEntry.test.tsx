import { afterEach, describe, expect, test } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { AuthEntry } from './AuthEntry'
import { useCloudStore } from '../store/cloudStore'
import type { CloudAccount } from '../api/cloud'

const account = (over: Partial<CloudAccount>): CloudAccount => ({
  id: 'acct-1',
  kind: 'registered',
  displayName: 'QA Parley',
  username: 'QA Parley',
  publicId: 'qa-parley#1234',
  ...over,
})

afterEach(() => {
  cleanup()
  useCloudStore.setState({ account: null, status: 'idle' })
})

describe('AuthEntry', () => {
  test('signed out shows the guest state and the sign in / sign up entry', () => {
    useCloudStore.setState({ account: null, status: 'offline' })
    render(<AuthEntry />)
    expect(screen.getByText('Guest')).toBeTruthy()
    expect(screen.getByRole('button', { name: /sign in \/ sign up/i })).toBeTruthy()
  })

  test('a guest session still reads as signed out', () => {
    useCloudStore.setState({
      account: account({ kind: 'guest', username: null, publicId: null, displayName: 'Wanderer' }),
      status: 'online',
    })
    render(<AuthEntry />)
    expect(screen.getByText('Guest')).toBeTruthy()
    expect(screen.getByRole('button', { name: /sign in \/ sign up/i })).toBeTruthy()
  })

  test('signed in shows the name, public id, friends and sign out', () => {
    useCloudStore.setState({ account: account({}), status: 'online' })
    render(<AuthEntry />)
    expect(screen.getByText('QA Parley')).toBeTruthy()
    expect(screen.getByText('qa-parley#1234')).toBeTruthy()
    expect(screen.getByRole('button', { name: /friends/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /sign out/i })).toBeTruthy()
  })
})
