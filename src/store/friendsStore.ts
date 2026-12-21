/**
 * Friends and duel invites for the signed-in account.
 * Everything is server-stored: invites are fetched again on reconnect, and
 * presence comes from the hub heartbeat on each poll.
 */

import { create } from 'zustand'
import {
  addFriend,
  fetchFriends,
  fetchInvites,
  removeFriend,
  respondFriend,
  respondInvite,
  sendInvite,
  type FriendEntry,
  type FriendInvite,
} from '../api/cloud'

interface FriendsState {
  friends: FriendEntry[]
  incoming: FriendEntry[]
  outgoing: FriendEntry[]
  invites: FriendInvite[]
  loading: boolean
  message: string
  lastError: string | null
  refresh: () => Promise<void>
  add: (query: string) => Promise<boolean>
  respond: (accountId: string, accept: boolean) => Promise<void>
  remove: (accountId: string) => Promise<void>
  invite: (friendId: string, roomCode: string) => Promise<boolean>
  answerInvite: (inviteId: string, accept: boolean) => Promise<string | null>
}

const errorText = (err: unknown): string => {
  const body = (err as { body?: { error?: string } }).body
  switch (body?.error) {
    case 'account-not-found':
      return 'No account with that username or ID'
    case 'already-friends':
      return 'You are already friends'
    case 'request-pending':
      return 'A request is already pending'
    case 'cannot-add-self':
      return 'That is you'
    case 'not-friends':
      return 'Add them as a friend first'
    case 'signed-out':
      return 'Sign in to use friends'
    default:
      return 'The friend service is unavailable'
  }
}

export const useFriendsStore = create<FriendsState>((set, get) => ({
  friends: [],
  incoming: [],
  outgoing: [],
  invites: [],
  loading: false,
  message: 'Sign in to add friends',
  lastError: null,

  refresh: async () => {
    set({ loading: true })
    try {
      const [lists, invites] = await Promise.all([fetchFriends(), fetchInvites()])
      set({
        ...lists,
        invites,
        loading: false,
        message:
          invites.length > 0
            ? `${invites.length} duel invite${invites.length === 1 ? '' : 's'} waiting`
            : lists.incoming.length > 0
              ? `${lists.incoming.length} friend request${lists.incoming.length === 1 ? '' : 's'} waiting`
              : lists.friends.filter((f) => f.online).length > 0
                ? `${lists.friends.filter((f) => f.online).length} friend online`
                : 'No friends online',
        lastError: null,
      })
    } catch (err) {
      set({ loading: false, lastError: errorText(err), message: errorText(err) })
    }
  },

  add: async (query) => {
    try {
      await addFriend(query)
      set({ lastError: null })
      await get().refresh()
      return true
    } catch (err) {
      set({ lastError: errorText(err), message: errorText(err) })
      return false
    }
  },

  respond: async (accountId, accept) => {
    try {
      await respondFriend(accountId, accept)
      await get().refresh()
    } catch (err) {
      set({ lastError: errorText(err), message: errorText(err) })
    }
  },

  remove: async (accountId) => {
    try {
      await removeFriend(accountId)
      await get().refresh()
    } catch (err) {
      set({ lastError: errorText(err), message: errorText(err) })
    }
  },

  invite: async (friendId, roomCode) => {
    try {
      await sendInvite(friendId, roomCode)
      return true
    } catch (err) {
      set({ lastError: errorText(err), message: errorText(err) })
      return false
    }
  },

  answerInvite: async (inviteId, accept) => {
    try {
      const result = await respondInvite(inviteId, accept)
      await get().refresh()
      return result.roomCode
    } catch (err) {
      set({ lastError: errorText(err), message: errorText(err) })
      return null
    }
  },
}))
