/**
 * Duelling Table — the playable PvP client.
 * Lobby (room code / queue), server-validated draft, authoritative battle and
 * a results panel with replay history and rematch.
 */

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { computeAttackPreview } from '@iron-parley/engine'
import type { EmoteId } from '@iron-parley/protocol/pvp'
import { CHAMPION_DEFS } from '../data/champions'
import { apiBase } from '../api/base'
import { useGameStore } from '../store/gameStore'
import { useCloudStore } from '../store/cloudStore'
import { usePvpStore } from '../store/pvpStore'
import { useProfileStore } from '../store/profileStore'
import { useFriendsStore } from '../store/friendsStore'
import { championUnlock } from '../data/unlocks'
import { ARENA_ORDER, ARENA_STYLES, ArenaBackdrop, arenaName } from '../components/ArenaBackdrop'
import { useIsMobile } from '../hooks/useIsMobile'
import { useT } from '../i18n/useT'
import { shareRoomCode } from '../lib/roomShare'
import { soundEngine } from '../audio/soundEngine'
import { CardArt } from '../components/CardArt'
import { AuthEntry } from '../components/AuthEntry'
import { ChampionCard } from '../components/ChampionCard'
import { CosmeticBanner, CosmeticCardBack } from '../components/CosmeticBanner'
import { CurrencyBar } from '../components/CurrencyBar'
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  CoinIcon,
  CrossStrikeIcon,
  CrownIcon,
  DoorIcon,
  LockIcon,
  ShieldIcon,
  SkullIcon,
  SparkIcon,
  StarIcon,
  SwordsIcon,
} from '../components/Icons'

const PANEL =
  'rounded-sm border border-[#9a7d3a]/25 bg-[#070a0f]/85 shadow-[0_18px_46px_rgba(0,0,0,0.55)] backdrop-blur-[2px]'

const formatClock = (ms: number | undefined): string => {
  const total = Math.max(0, Math.floor((ms ?? 0) / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

const EMOTES: Array<{ id: EmoteId; label: string }> = [
  { id: 'bow', label: 'Bow' },
  { id: 'taunt', label: 'Taunt' },
  { id: 'well-fought', label: 'Well Fought' },
  { id: 'guard', label: 'Guard' },
]

const emoteLabel = (id: EmoteId): string => EMOTES.find((e) => e.id === id)?.label ?? id

export function PvpScreen() {
  const setScreen = useGameStore((s) => s.setScreen)
  const arena = usePvpStore((s) => s.arena)
  const displayName = useCloudStore((s) => s.account?.displayName)
  const connected = usePvpStore((s) => s.connected)
  const status = usePvpStore((s) => s.status)
  const message = usePvpStore((s) => s.message)
  const connect = usePvpStore((s) => s.connect)
  const disconnect = usePvpStore((s) => s.disconnect)
  const leave = usePvpStore((s) => s.leave)
  const loadRank = usePvpStore((s) => s.loadRank)
  const isMobile = useIsMobile()

  useEffect(() => {
    connect(displayName ?? 'Wanderer')
    void loadRank()
    return () => disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[#05070a]">
      <ArenaBackdrop arena={arena} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(11,14,21,0.62)_0%,rgba(4,6,10,0.92)_100%)]" />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_130px_rgba(0,0,0,0.8)]" />

      <header
        className={`absolute inset-x-0 top-0 z-30 flex items-center ${
          isMobile ? 'h-[58px] gap-2 px-3 pr-[52px]' : 'h-[74px] gap-4 px-6 pr-[62px]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            soundEngine.play('uiBack')
            if (status === 'waiting' || status === 'drafting' || status === 'battle') leave()
            setScreen('MAIN_MENU')
          }}
          className={`flex h-[32px] items-center gap-1.5 rounded-sm border border-[#9a7d3a]/30 bg-[#0c0f14]/75 font-display font-bold uppercase tracking-[0.16em] text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8] ${
            isMobile ? 'px-2 text-[10px]' : 'px-3 text-[11px] tracking-[0.18em]'
          }`}
        >
          <ArrowLeftIcon size={11} /> Back
        </button>
        <div className="flex min-w-0 items-center gap-3">
          {!isMobile && (
            <span className="relative flex h-11 w-11 items-center justify-center">
              <span className="absolute inset-0 rounded-sm border border-[#9a7d3a]/45 bg-[#12100a]/85" />
              <span className="absolute inset-[4px] rotate-45 border border-[#c9a45a]/25" />
              <SwordsIcon size={22} className="relative text-[#e6cf8b]" />
            </span>
          )}
          <div className="min-w-0 text-left">
            <h1
              className={`truncate font-display font-bold uppercase leading-none text-[#f3ead2] ${
                isMobile ? 'text-[15px] tracking-[0.1em]' : 'text-[23px] tracking-[0.17em]'
              }`}
            >
              {isMobile ? 'Duels' : 'Duelling Table'}
            </h1>
            {!isMobile && (
              <p className="mt-1 text-[11px] uppercase tracking-[0.22em] text-[#9a97a6]">
                Guest-first · server-authoritative · no open chat
              </p>
            )}
          </div>
        </div>
        <CurrencyBar size="sm" className="ml-auto" />
        <span
          className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-[0.16em] ${
            connected
              ? 'border-[#5d8a68]/50 bg-[#0d1811]/70 text-[#9fd0a8]'
              : 'border-[#c94a32]/50 bg-[#1a0805]/70 text-[#ffb59e]'
          } ${isMobile ? 'px-2 py-1' : ''}`}
        >
          <span className={`h-[6px] w-[6px] rounded-full ${connected ? 'bg-[#7fc18b]' : 'bg-[#c94a32]'}`} />
          {!isMobile && (connected ? 'Connected' : 'Offline')}
        </span>
      </header>

      <div
        className="absolute inset-x-0 bottom-0 overflow-y-auto px-6 pb-6 iron-scroll"
        style={{ top: isMobile ? 58 : 74 }}
      >
        <div className="mx-auto w-full max-w-[1120px]">
          {(status === 'idle' || status === 'offline' || status === 'waiting') && <Lobby />}
          {status === 'drafting' && <DraftPhase />}
          {status === 'battle' && <BattlePhase />}
          {status === 'ended' && <ResultsPhase />}
          <p className="mt-3 text-center font-serif text-[12px] italic text-[#8f8d9c]">{message}</p>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Lobby                                                               */
/* ------------------------------------------------------------------ */

type LobbyView = 'home' | 'online' | 'private' | 'friends'

const BIG_CHOICE =
  'group relative flex min-h-[148px] flex-col justify-between gap-3 overflow-hidden rounded-sm border border-[#9a7d3a]/35 bg-[linear-gradient(160deg,#12151c_0%,#080b10_70%)] p-5 text-left transition-colors hover:border-[#c9a45a]/75'

function Lobby() {
  const t = useT()
  const status = usePvpStore((s) => s.status)
  const roomCode = usePvpStore((s) => s.roomCode)
  const players = usePvpStore((s) => s.players)
  const queued = usePvpStore((s) => s.queued)
  const rank = usePvpStore((s) => s.rank)
  const connected = usePvpStore((s) => s.connected)
  const message = usePvpStore((s) => s.message)
  const createRoom = usePvpStore((s) => s.createRoom)
  const joinRoom = usePvpStore((s) => s.joinRoom)
  const queue = usePvpStore((s) => s.queue)
  const queueRanked = usePvpStore((s) => s.queueRanked)
  const arena = usePvpStore((s) => s.arena)
  const setArena = usePvpStore((s) => s.setArena)
  const leave = usePvpStore((s) => s.leave)
  const account = useCloudStore((s) => s.account)
  const signedIn = account?.kind === 'registered'

  const [view, setView] = useState<LobbyView>('home')
  const friendsRequested = usePvpStore((s) => s.friendsRequested)
  const clearFriendsRequest = usePvpStore((s) => s.clearFriendsRequest)

  useEffect(() => {
    if (!friendsRequested) return
    setView('friends')
    clearFriendsRequest()
  }, [friendsRequested, clearFriendsRequest])

  const [code, setCode] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'shared' | 'failed'>('idle')
  const [mutator, setMutator] = useState<{ name: string; text: string } | null>(null)

  const friends = useFriendsStore((s) => s.friends)
  const incoming = useFriendsStore((s) => s.incoming)
  const outgoing = useFriendsStore((s) => s.outgoing)
  const invites = useFriendsStore((s) => s.invites)
  const friendsMessage = useFriendsStore((s) => s.message)
  const refreshFriends = useFriendsStore((s) => s.refresh)
  const addFriend = useFriendsStore((s) => s.add)
  const respondFriend = useFriendsStore((s) => s.respond)
  const removeFriend = useFriendsStore((s) => s.remove)
  const inviteFriend = useFriendsStore((s) => s.invite)
  const answerInvite = useFriendsStore((s) => s.answerInvite)
  const [handle, setHandle] = useState('')

  useEffect(() => {
    let alive = true
    fetch(`${apiBase()}/liveops/mutator`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mutator?: { name: string; text: string } } | null) => {
        if (alive && data?.mutator) setMutator(data.mutator)
      })
      .catch(() => {
        // offline: no banner
      })
    return () => {
      alive = false
    }
  }, [])

  // Presence is polled while the friends panel is open; invites are stored on
  // the server, so they are still there after a background/reconnect.
  useEffect(() => {
    if (view !== 'friends' || !signedIn) return
    void refreshFriends()
    const timer = setInterval(() => void refreshFriends(), 15000)
    return () => clearInterval(timer)
  }, [view, signedIn, refreshFriends])

  const copyCode = async () => {
    if (!roomCode) return
    const outcome = await shareRoomCode(roomCode)
    setCopyState(outcome === 'shared' ? 'shared' : outcome === 'copied' ? 'copied' : 'failed')
    setTimeout(() => setCopyState('idle'), 2400)
  }

  const joinInvite = async (inviteId: string) => {
    const room = await answerInvite(inviteId, true)
    if (room) {
      setView('private')
      joinRoom(room)
    }
  }

  /* Waiting room: the code stays valid while the host is away. */
  if (status === 'waiting' && roomCode) {
    const joined = players.length > 1
    const away = players.some((p) => !p.connected)
    return (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={`${PANEL} mx-auto mt-4 w-full max-w-[760px] p-6 text-center`}
      >
        <p className="font-display text-[11px] font-bold uppercase tracking-[0.3em] text-[#8f8a7a]">
          Private Room
        </p>
        <p className="mt-1 font-decor text-[clamp(40px,5vw,64px)] font-bold leading-none tracking-[0.22em] text-[#f0dca0] drop-shadow-[0_0_20px_rgba(201,164,90,0.28)]">
          {roomCode}
        </p>
        <p className="mt-2 font-display text-[10px] font-bold uppercase tracking-[0.2em] text-[#8f8a7a]">
          Battlefield · {arenaName(arena)}
        </p>

        <button
          type="button"
          onClick={() => void copyCode()}
          className="mt-4 flex h-[56px] w-full max-w-[420px] mx-auto items-center justify-center gap-3 rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[15px] font-bold uppercase tracking-[0.2em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.55),0_0_22px_rgba(201,164,90,0.32)] transition-[filter] hover:brightness-110"
        >
          {copyState === 'copied' ? <CheckIcon size={18} /> : <SparkIcon size={18} />}
          {copyState === 'copied'
            ? 'Copied'
            : copyState === 'shared'
              ? 'Shared'
              : copyState === 'failed'
                ? 'Copy failed'
                : 'Copy Code'}
        </button>

        <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
          {players.map((p, i) => (
            <div
              key={`${p.name}-${i}`}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/70 px-3 text-left"
            >
              <span className="truncate font-display text-[12px] font-bold uppercase tracking-[0.1em] text-[#e9e2cf]">
                {p.name}
              </span>
              <span
                className={`shrink-0 font-mono text-[10px] uppercase ${p.connected ? 'text-[#9fd0a8]' : 'text-[#e0a292]'}`}
              >
                {p.side} · {p.connected ? 'here' : 'reconnecting'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex min-h-[22px] items-center justify-center gap-2 text-[13px] text-[#b6b2c0]">
          {!joined ? (
            <>
              <span className="h-[12px] w-[12px] animate-spin rounded-full border-[1.5px] border-[#c9a45a]/25 border-t-[#c9a45a]" />
              Waiting for an opponent…
            </>
          ) : away ? (
            <span className="text-[#e0a292]">
              A player dropped · the room is kept for five minutes while they reconnect
            </span>
          ) : (
            <span className="text-[#9fd0a8]">Opponent joined · mustering…</span>
          )}
        </div>

        {signedIn && friends.length > 0 && (
          <div className="mt-4 text-left">
            <p className="mb-1 font-display text-[9px] font-bold uppercase tracking-[0.22em] text-[#8f8a7a]">
              Invite a friend to this room
            </p>
            <div className="flex flex-wrap gap-1.5">
              {friends.map((friend) => (
                <button
                  key={friend.accountId}
                  type="button"
                  onClick={() => void inviteFriend(friend.accountId, roomCode)}
                  className={`flex h-[40px] items-center gap-2 rounded-sm border px-3 font-display text-[10px] font-bold uppercase tracking-[0.1em] ${
                    friend.online
                      ? 'border-[#9a7d3a]/45 text-[#d4c49a] hover:border-[#c9a45a]/80'
                      : 'border-[#333a46]/50 text-[#6f7280]'
                  }`}
                >
                  <span
                    className={`h-[6px] w-[6px] rounded-full ${friend.online ? 'bg-[#7fc18b]' : 'bg-[#5f6470]'}`}
                  />
                  {friend.displayName}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.play('uiBack')
            leave()
          }}
          className="mt-4 h-[44px] rounded-sm border border-[#333a46]/60 px-5 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8d9c] hover:text-[#e6d9b0]"
        >
          Cancel Room
        </button>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="mx-auto mt-3 w-full max-w-[1040px]"
    >
      {/* Always-visible connection / queue / room status. */}
      <div className="flex flex-wrap items-center gap-2 rounded-sm border border-[#333a46]/50 bg-[#080b10]/80 px-3 py-2">
        <span
          className={`flex items-center gap-2 font-display text-[10px] font-bold uppercase tracking-[0.16em] ${connected ? 'text-[#9fd0a8]' : 'text-[#ffb59e]'}`}
        >
          <span className={`h-[7px] w-[7px] rounded-full ${connected ? 'bg-[#7fc18b]' : 'bg-[#c94a32]'}`} />
          {connected ? 'Connected' : 'Offline'}
        </span>
        <span className="h-3 w-px bg-[#333a46]" />
        <span className="font-mono text-[11px] text-[#b6b2c0]">
          {queued ? 'In queue' : status === 'idle' || status === 'offline' ? 'No room' : status}
          {roomCode ? ` · ${roomCode}` : ''}
        </span>
        {rank && (
          <span className="ml-auto flex items-center gap-2 font-mono text-[11px] text-[#e6cf8b]">
            <CrownIcon size={12} /> {rank.tierName} · {rank.rating}
          </span>
        )}
      </div>

      {/* Account entry stays on the table itself: guest, sign in or signed in.
          The friends view carries its own entry, so it is not repeated there. */}
      {view !== 'friends' && (
        <div className="mt-2" data-lobby-auth="">
          <AuthEntry variant="banner" />
        </div>
      )}

      {invites.length > 0 && (
        <div className="mt-2 rounded-sm border border-[#c9a45a]/55 bg-[#1a1408]/90 px-3 py-2">
          {invites.map((invite) => (
            <div key={invite.id} className="flex flex-wrap items-center gap-2 py-1">
              <SwordsIcon size={14} className="text-[#e6cf8b]" />
              <span className="min-w-0 flex-1 text-[12.5px] text-[#f0dca0]">
                <b>{invite.fromName}</b> invites you to duel · room {invite.roomCode}
              </span>
              <button
                type="button"
                onClick={() => void joinInvite(invite.id)}
                className="h-[36px] rounded-sm bg-gradient-to-b from-[#f0d38c] to-[#8a6a2c] px-4 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[#1b1407]"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => void answerInvite(invite.id, false)}
                className="h-[36px] rounded-sm border border-[#333a46]/60 px-3 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[#8f8d9c] hover:text-[#e6d9b0]"
              >
                Decline
              </button>
            </div>
          ))}
        </div>
      )}

      {view === 'home' && (
        <>
          <div className="mt-3 grid gap-2.5 md:grid-cols-3">
            <button type="button" onClick={() => setView('online')} className={BIG_CHOICE}>
              <SwordsIcon size={30} className="text-[#e6cf8b]" />
              <span>
                <span className="block font-decor text-[24px] font-bold uppercase tracking-[0.05em] text-[#f4ead0]">
                  Play Online
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-[#b6b2c0]">
                  Quick casual or ranked duel against the next challenger.
                </span>
              </span>
            </button>
            <button type="button" onClick={() => setView('private')} className={BIG_CHOICE}>
              <DoorIcon size={30} className="text-[#e6cf8b]" />
              <span>
                <span className="block font-decor text-[24px] font-bold uppercase tracking-[0.05em] text-[#f4ead0]">
                  Private Room
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-[#b6b2c0]">
                  Open a room, copy the code and duel a friend or anyone you send it to.
                </span>
              </span>
            </button>
            <button type="button" onClick={() => setView('friends')} className={BIG_CHOICE}>
              <CrownIcon size={30} className="text-[#e6cf8b]" />
              <span>
                <span className="block font-decor text-[24px] font-bold uppercase tracking-[0.05em] text-[#f4ead0]">
                  Friends
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-[#b6b2c0]">
                  Add friends by name or ID, see who is online and invite them to a room.
                </span>
              </span>
            </button>
          </div>

          {mutator && (
            <div className="mt-3 flex items-start gap-2 rounded-sm border border-[#9a7d3a]/30 bg-[#14110a]/70 px-3 py-2">
              <SparkIcon size={12} className="mt-[2px] shrink-0 text-[#c9a45a]" />
              <p className="m-micro text-left text-[#c9a45a]">
                <span className="text-[#e6cf8b]">Weekly mutator · {mutator.name}</span> ·{' '}
                {mutator.text}
              </p>
            </div>
          )}
        </>
      )}

      {(view === 'online' || view === 'private') && (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView('home')}
            className="flex h-[40px] items-center gap-1.5 rounded-sm border border-[#9a7d3a]/30 bg-[#0c0f14]/75 px-3 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9c2b0] hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
          >
            <ArrowLeftIcon size={11} /> All choices
          </button>
          <span className="font-decor text-[18px] font-bold uppercase tracking-[0.06em] text-[#f4ead0]">
            {view === 'online' ? 'Play Online' : 'Private Room'}
          </span>
        </div>
      )}

      {view === 'online' && (
        <div className="mt-2 rounded-sm border border-[#333a46]/50 bg-[#070a0f]/85 p-4">
          <BattlefieldPicker arena={arena} setArena={setArena} />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('skirmishHorn')
                queue()
              }}
              className="flex h-[64px] items-center justify-center gap-2 rounded-sm border border-[#9a7d3a]/45 bg-[#0c0f14]/90 font-display text-[14px] font-bold uppercase tracking-[0.16em] text-[#d4c49a] hover:border-[#c9a45a]/80 hover:text-[#f6e3a8]"
            >
              <CrossStrikeIcon size={16} />
              {queued ? 'In Queue…' : 'Casual Duel'}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('skirmishHorn')
                queueRanked()
              }}
              className="flex h-[64px] items-center justify-center gap-2 rounded-sm border border-[#c9a45a]/55 bg-[#14110a]/90 font-display text-[14px] font-bold uppercase tracking-[0.16em] text-[#e6cf8b] hover:border-[#e6cf8b]/80 hover:text-[#fff2cc]"
            >
              <CrownIcon size={16} /> Ranked Duel
            </button>
          </div>
          <div className="mt-3 flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-[#333a46]/40 bg-[#0a0d12]/70 px-3 text-center text-[12.5px] text-[#b6b2c0]">
            {queued ? (
              <>
                <span className="h-[12px] w-[12px] animate-spin rounded-full border-[1.5px] border-[#c9a45a]/25 border-t-[#c9a45a]" />
                Seeking an opponent… a clearly labeled AI joins if the table is empty.
              </>
            ) : (
              'Pick a battlefield, then choose casual or ranked.'
            )}
          </div>
          {queued && (
            <button
              type="button"
              onClick={() => leave()}
              className="mt-2 h-[40px] w-full rounded-sm border border-[#333a46]/60 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8d9c] hover:text-[#e6d9b0]"
            >
              Leave Queue
            </button>
          )}
        </div>
      )}

      {view === 'private' && (
        <div className="mt-2 rounded-sm border border-[#333a46]/50 bg-[#070a0f]/85 p-4">
          <BattlefieldPicker arena={arena} setArena={setArena} />
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiConfirm')
              createRoom()
            }}
            className="mt-3 h-[60px] w-full rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[14px] font-bold uppercase tracking-[0.2em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.55),0_0_20px_rgba(201,164,90,0.3)] transition-[filter] hover:brightness-110"
          >
            Open a Private Room
          </button>
          <div className="my-3 flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#6f7280]">
            <span className="h-px flex-1 bg-[#333a46]/60" /> or join with a code{' '}
            <span className="h-px flex-1 bg-[#333a46]/60" />
          </div>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
              placeholder="ROOM CODE"
              aria-label="Room code"
              className="h-[52px] min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-3 font-mono text-[18px] tracking-[0.24em] text-[#f0dca0] placeholder:text-[#5f6470]"
            />
            <button
              type="button"
              disabled={code.trim().length < 4}
              onClick={() => {
                soundEngine.play('cardSelect')
                joinRoom(code)
              }}
              className="h-[52px] w-[170px] rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[12px] font-bold uppercase tracking-[0.16em] text-[#e2d2a8] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8] disabled:opacity-40"
            >
              Join Room
            </button>
          </div>
        </div>
      )}

      {view === 'friends' && (
        <div className="mt-2 rounded-sm border border-[#333a46]/50 bg-[#070a0f]/85 p-4">
          {!signedIn ? (
            <div className="py-4 text-center" data-friends-signed-out="">
              <p className="text-[13px] text-[#b6b2c0]">{t('auth.friendsNeedAccount')}</p>
              <div className="mt-3 flex justify-center">
                <AuthEntry variant="banner" showFriends={false} />
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && handle.trim()) {
                      void addFriend(handle).then((ok) => ok && setHandle(''))
                    }
                  }}
                  placeholder="username or name#1234"
                  aria-label="Friend username or ID"
                  className="h-[48px] min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-3 text-[14px] text-[#e9e2cf] placeholder:text-[#5f6470]"
                />
                <button
                  type="button"
                  disabled={!handle.trim()}
                  onClick={() => void addFriend(handle).then((ok) => ok && setHandle(''))}
                  className="h-[48px] w-[130px] rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#e2d2a8] hover:border-[#c9a45a]/80 disabled:opacity-40"
                >
                  Add Friend
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#8f8d9c]">{friendsMessage}</p>

              {incoming.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1 font-display text-[9px] font-bold uppercase tracking-[0.22em] text-[#c9a45a]">
                    Requests
                  </p>
                  {incoming.map((friend) => (
                    <div
                      key={friend.accountId}
                      className="mb-1 flex min-h-[48px] items-center gap-2 rounded-sm border border-[#9a7d3a]/30 bg-[#12100a]/60 px-3"
                    >
                      <span className="min-w-0 flex-1 truncate text-[13px] text-[#e9e2cf]">
                        {friend.displayName}{' '}
                        <span className="font-mono text-[10px] text-[#8f8d9c]">{friend.publicId}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void respondFriend(friend.accountId, true)}
                        className="h-[36px] rounded-sm bg-gradient-to-b from-[#f0d38c] to-[#8a6a2c] px-3 font-display text-[10px] font-bold uppercase tracking-[0.1em] text-[#1b1407]"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondFriend(friend.accountId, false)}
                        className="h-[36px] rounded-sm border border-[#333a46]/60 px-3 font-display text-[10px] font-bold uppercase tracking-[0.1em] text-[#8f8d9c]"
                      >
                        Decline
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3">
                <p className="mb-1 font-display text-[9px] font-bold uppercase tracking-[0.22em] text-[#c9a45a]">
                  Friends · {friends.length}
                </p>
                {friends.length === 0 && (
                  <p className="py-3 text-[12.5px] text-[#8f8d9c]">No friends yet.</p>
                )}
                {friends.map((friend) => (
                  <div
                    key={friend.accountId}
                    className="mb-1 flex min-h-[52px] items-center gap-2 rounded-sm border border-[#333a46]/50 bg-[#0b0e14]/70 px-3"
                  >
                    <span
                      className={`h-[8px] w-[8px] shrink-0 rounded-full ${friend.online ? 'bg-[#7fc18b] shadow-[0_0_6px_rgba(127,193,139,0.8)]' : 'bg-[#5f6470]'}`}
                    />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-[#e9e2cf]">
                      {friend.displayName}{' '}
                      <span className="font-mono text-[10px] text-[#8f8d9c]">{friend.publicId}</span>
                      <span className="ml-2 text-[10px] uppercase tracking-[0.1em] text-[#6f7280]">
                        {friend.online ? 'online' : 'offline'}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={!roomCode || status !== 'waiting'}
                      title={roomCode ? 'Invite to your room' : 'Open a private room first'}
                      onClick={() => roomCode && void inviteFriend(friend.accountId, roomCode)}
                      className="h-[36px] rounded-sm border border-[#9a7d3a]/40 px-3 font-display text-[10px] font-bold uppercase tracking-[0.1em] text-[#d4c49a] hover:border-[#c9a45a]/80 disabled:opacity-35"
                    >
                      Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeFriend(friend.accountId)}
                      className="h-[36px] rounded-sm border border-[#333a46]/60 px-2 font-display text-[10px] uppercase tracking-[0.08em] text-[#8f8d9c] hover:text-[#e0a292]"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              {outgoing.length > 0 && (
                <p className="mt-2 text-[11px] text-[#8f8d9c]">
                  Sent · {outgoing.map((f) => f.displayName).join(', ')}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {message && !message.startsWith('Connected') && (
        <p className="mt-3 text-center font-serif text-[12px] italic text-[#8f8d9c]">{message}</p>
      )}
    </motion.div>
  )
}

function BattlefieldPicker({
  arena,
  setArena,
}: {
  arena: string
  setArena: (arena: string) => void
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="font-display text-[9px] font-bold uppercase tracking-[0.24em] text-[#8f8a7a]">
          Battlefield
        </span>
        <span className="font-serif text-[10px] italic text-[#8f8d9c]">
          Aesthetic only · shared by both players
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {ARENA_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            title={ARENA_STYLES[id].name}
            onClick={() => {
              setArena(id)
              soundEngine.play('cardHover')
            }}
            className={`flex h-[44px] items-center justify-center truncate rounded-sm border px-1 font-display text-[9px] font-bold uppercase tracking-[0.05em] transition-colors ${
              arena === id
                ? 'border-[#e6cf8b]/70 bg-[#1a150a] text-[#f6e3a8]'
                : 'border-[#4b525d]/45 bg-[#0a0c10]/70 text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#d4c49a]'
            }`}
          >
            {ARENA_STYLES[id].name.split(' ')[0]}
          </button>
        ))}
      </div>
    </div>
  )
}


/* ------------------------------------------------------------------ */
/* Draft                                                               */
/* ------------------------------------------------------------------ */

function DraftPhase() {
  const submitted = usePvpStore((s) => s.submitted)
  const submitDraft = usePvpStore((s) => s.submitDraft)
  const isMobile = useIsMobile()
  const account = useCloudStore((s) => s.account)
  const unlockedChampions = useProfileStore((s) => s.unlockedChampions)
  const [picked, setPicked] = useState<string[]>([])
  const [sent, setSent] = useState(false)

  const stars = picked.reduce(
    (sum, id) => sum + (CHAMPION_DEFS.find((d) => d.id === id)?.star ?? 0),
    0,
  )
  const legal = picked.length === 5 && stars <= 19

  const toggle = (id: string) => {
    soundEngine.play('cardHover')
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : prev.length >= 5 ? prev : [...prev, id],
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`${PANEL} mx-auto mt-4 w-full max-w-[1080px] p-4`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-decor text-[22px] font-bold uppercase tracking-[0.06em] text-[#f4ead0]">
          Draft Your Warband
        </h2>
        <span className="flex items-center gap-1.5 font-mono text-[13px] font-bold text-[#f0dca0]">
          <CoinIcon size={12} className="text-[#d8b468]" />
          {stars} / 19
          <StarIcon size={11} />
        </span>
      </div>

      {/* Five slots */}
      <div className="mt-3 flex justify-center gap-2">
        {[0, 1, 2, 3, 4].map((col) => {
          const id = picked[col]
          const def = id ? CHAMPION_DEFS.find((d) => d.id === id) : undefined
          return (
            <div key={col} className="w-[92px]">
              <p className="mb-1 text-center font-display text-[9px] font-bold uppercase tracking-[0.14em] text-[#8f8a7a]">
                Col {col + 1}
              </p>
              {def ? (
                <button type="button" aria-label={`Remove ${def.name}`} onClick={() => toggle(def.id)} className={`block w-full overflow-hidden rounded-[3px] p-[1.5px] tier-${def.star}`}>
                  <div className="overflow-hidden rounded-[2px]">
                    <CardArt src={def.imagePath} alt={def.name} />
                  </div>
                </button>
              ) : (
                <div className="flex aspect-[3/4] items-center justify-center rounded-[3px] border border-dashed border-[#4b525d]/45 bg-[#080a0f]/60 font-display text-[10px] text-[#4c515c]">
                  Empty
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Roster */}
      <div className="mt-3 grid max-h-[286px] grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-1.5 overflow-y-auto pr-1 iron-scroll">
        {CHAMPION_DEFS.map((def) => {
          const taken = picked.includes(def.id)
          const locked = !unlockedChampions.includes(def.id)
          const unlock = championUnlock(def.id)
          return (
            <button
              key={def.id}
              type="button"
              aria-label={locked ? `Locked ${def.name}` : `Pick ${def.name}`}
              disabled={locked}
              onClick={() => toggle(def.id)}
              className={`relative overflow-hidden rounded-[3px] p-[1.5px] text-left transition-opacity tier-${def.star} ${
                locked
                  ? 'cursor-not-allowed opacity-40 grayscale'
                  : taken
                    ? 'opacity-100 ring-1 ring-[#e6cf8b]'
                    : 'opacity-75 hover:opacity-100'
              }`}
              title={locked ? `${def.name} · ${unlock.text}` : `${def.name} · ${def.star}★`}
            >
              <div className="overflow-hidden rounded-[2px]">
                <CardArt src={def.imagePath} alt={def.name} />
              </div>
              {locked && (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-[#04060a]/70 text-[#d4c49a]">
                  <LockIcon size={14} />
                  {unlock.gems ? (
                    <span className="font-mono text-[9px] font-bold text-[#f0dca0]">{unlock.gems}◆</span>
                  ) : null}
                </span>
              )}
              {taken && !locked && (
                <span className="absolute inset-0 flex items-center justify-center bg-[#04060a]/55 text-[#f6e3a8]">
                  <CheckIcon size={20} />
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-col items-center gap-2">
        <button
          type="button"
          disabled={!legal || sent}
          onClick={() => {
            soundEngine.play('uiConfirm')
            submitDraft(picked.map((defId, col) => ({ defId, col })))
            setSent(true)
          }}
          className={`h-[46px] w-full max-w-[360px] rounded-sm font-display text-[12px] font-bold uppercase tracking-[0.2em] transition-[filter] ${
            legal && !sent
              ? 'bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.55),0_0_18px_rgba(201,164,90,0.3)] hover:brightness-110'
              : 'cursor-not-allowed border border-[#333a46]/60 bg-[#12151b] text-[#5f626d]'
          }`}
        >
          {sent ? 'Draft Submitted · Waiting' : 'Submit Warband'}
        </button>
        <p className="text-center font-serif text-[12px] italic text-[#8f8d9c]">
          {sent
            ? `Waiting for the other warband${submitted.length ? ` · ${submitted.length}/2 in` : ''}`
            : legal
              ? 'The server validates the 19★ cap and column placement.'
              : `Choose ${5 - picked.length} more champion${5 - picked.length === 1 ? '' : 's'}${
                  stars > 19 ? ' · over the 19★ cap' : ''
                }.`}
        </p>
        <p className="text-center font-serif text-[10.5px] italic text-[#6f7280]">
          {account?.kind === 'registered'
            ? 'Signed in · unlocks are checked against your cloud save.'
            : 'Guest save · unlocks are checked on this device. Sign in to have the server check them.'}
        </p>
      </div>
      {isMobile && (
        <p className="mt-2 text-center font-serif text-[11px] italic text-[#6f7280]">
          Tap a champion twice to remove it.
        </p>
      )}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Battle                                                              */
/* ------------------------------------------------------------------ */

function BattlePhase() {
  const state = usePvpStore((s) => s.state)
  const you = usePvpStore((s) => s.you)
  const clock = usePvpStore((s) => s.clock)
  const opponent = usePvpStore((s) => s.opponent)
  const lastEvent = usePvpStore((s) => s.lastEvent)
  const parley = usePvpStore((s) => s.parley)
  const strike = usePvpStore((s) => s.strike)
  const concede = usePvpStore((s) => s.concede)
  const emotes = usePvpStore((s) => s.emotes)
  const sendEmote = usePvpStore((s) => s.emote)
  const mutator = usePvpStore((s) => s.mutator)
  const cosmetics = usePvpStore((s) => s.cosmetics)
  const isMobile = useIsMobile()
  const [selectedCol, setSelectedCol] = useState<number | null>(null)
  const [concedeArmed, setConcedeArmed] = useState(false)

  if (!state || !you) return null
  const mySide = you
  const foeSide = you === 'p1' ? 'p2' : 'p1'
  const myTurn = state.activePlayer === mySide
  const cardWidth = isMobile ? 84 : 108

  const attacker =
    selectedCol !== null ? state[mySide].find((c) => c.col === selectedCol && c.alive) : undefined

  const previewFor = (col: number) =>
    selectedCol !== null && myTurn ? computeAttackPreview(state, selectedCol, col) : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`${PANEL} relative mx-auto mt-3 w-full max-w-[720px] p-4 battle-ltr`}
    >
      <div className="pointer-events-none absolute right-3 top-2 z-20 flex flex-col items-end gap-1">
        {emotes.map((e) => (
          <motion.span
            key={e.id}
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="rounded-sm border border-[#c9a45a]/50 bg-[#0b0d12]/95 px-2 py-1 font-serif text-[11px] text-[#e6cf8b] shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
          >
            {e.from === you ? 'You' : e.name}: {emoteLabel(e.emote)}
          </motion.span>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-[#c9a45a]">
          <CrownIcon size={13} /> vs {opponent ?? 'Opponent'}
        </span>
        <span className="flex items-center gap-3 font-mono text-[11px]">
          <span className="flex items-center gap-1.5 text-[#9fd0a8]">
            <ClockIcon size={11} /> You {formatClock(clock?.[mySide])}
          </span>
          <span className="flex items-center gap-1 text-[#ffb59e]">
            <ClockIcon size={11} /> Foe {formatClock(clock?.[foeSide])}
          </span>
          <CosmeticBanner size={10} />
          <CosmeticCardBack size={9} />
        </span>
        <span
          className={`rounded-sm border px-2 py-[2px] font-display text-[9px] font-bold uppercase tracking-[0.16em] ${
            myTurn
              ? 'border-[#c9a45a]/60 bg-[#1d180d] text-[#f0dca0]'
              : 'border-[#c94a32]/50 bg-[#1a0805] text-[#ffb59e]'
          }`}
        >
          {myTurn ? 'Your Turn' : 'Their Turn'}
        </span>
      </div>

      {mutator && (
        <p className="mt-1.5 rounded-sm border border-[#9a7d3a]/25 bg-[#14110a]/70 px-2 py-1 text-center font-serif text-[11px] italic text-[#c9a45a]">
          Weekly mutator · {mutator.name}: {mutator.text}
        </p>
      )}

      <div className="mt-2 space-y-1.5">        {[0, 1, 2, 3, 4].map((col) => {
          const foe = state[foeSide].find((c) => c.col === col && c.alive)
          const mine = state[mySide].find((c) => c.col === col && c.alive)
          const preview = foe ? previewFor(col) : null
          return (
            <div
              key={col}
              className="flex items-center justify-center gap-3 rounded-sm border border-[#9a7d3a]/18 bg-[#070a0f]/70 px-2 py-1.5"
            >
              <span className="w-3 text-center font-mono text-[9px] text-[#6f7280]">{col + 1}</span>
              <div className="flex-1">
                {foe ? (
                  <button
                    type="button"
                    aria-label={`Enemy ${foe.name} column ${col + 1}`}
                    onClick={() => {
                      if (selectedCol === null || !myTurn) return
                      strike(selectedCol, col)
                      setSelectedCol(null)
                    }}
                    className="block w-full"
                  >
                    <ChampionCard
                      champ={foe}
                      owner={foeSide}
                      width={cardWidth}
                      cosmeticFrame={cosmetics.opponent.frame}
                      previewDamage={preview?.valid ? preview.damage : undefined}
                      previewLethal={preview?.valid ? preview.targetDies : false}
                      previewGuarded={preview?.valid ? preview.guardedHit : false}
                    />
                  </button>
                ) : (
                  <div className="flex h-[100px] items-center justify-center rounded-sm border border-dashed border-[#3d4450]/40 text-[#4b505c]">
                    <SkullIcon size={14} />
                  </div>
                )}
              </div>
              <span className="h-14 w-px bg-gradient-to-b from-transparent via-[#9a7d3a]/25 to-transparent" />
              <div className="flex-1">
                {mine ? (
                  <button
                    type="button"
                    aria-label={`Your ${mine.name} column ${col + 1}`}
                    onClick={() => {
                      if (!myTurn) return
                      if (selectedCol === col) setSelectedCol(null)
                      else if (!mine.winded) setSelectedCol(col)
                    }}
                    className={`block w-full rounded-sm ${
                      selectedCol === col ? 'ring-2 ring-[#e6cf8b] ring-offset-2 ring-offset-[#070a0f]' : ''
                    }`}
                  >
                    <ChampionCard
                      champ={mine}
                      owner={mySide}
                      width={cardWidth}
                      selected={selectedCol === col}
                      showStriker={false}
                      cosmeticFrame={cosmetics.you.frame}
                      targetable={myTurn}
                    />
                  </button>
                ) : (
                  <div className="flex h-[100px] items-center justify-center rounded-sm border border-dashed border-[#3d4450]/40 text-[#4b505c]">
                    <ShieldIcon size={14} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-2 rounded-sm border border-[#9a7d3a]/20 bg-[#0a0d12]/70 px-3 py-2 text-center">
        <p className="flex items-center justify-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.1em] text-[#f0dca0]">
          {attacker ? <SwordsIcon size={12} /> : <CrossStrikeIcon size={12} />}
          {attacker
            ? `${attacker.name} · choose a target`
            : myTurn
              ? 'Choose a champion to strike'
              : 'The Gilded Crown is acting…'}
        </p>
        {lastEvent && (
          <p className="mt-1 truncate font-serif text-[11.5px] italic text-[#8f8d9c]">
            {lastEvent.text}
          </p>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        <span className="font-display text-[8.5px] font-bold uppercase tracking-[0.16em] text-[#6f7280]">
          Emotes
        </span>
        {EMOTES.map((e) => {
          const equipped = cosmetics.you.emote === `emote-${e.id}`
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => sendEmote(e.id)}
              onMouseEnter={() => soundEngine.play('uiHover')}
              className={`h-[26px] rounded-sm border px-2 font-display text-[9px] font-bold uppercase tracking-[0.08em] transition-colors ${
                equipped
                  ? 'border-[#c9a45a]/70 bg-[#1d180d] text-[#f0dca0]'
                  : 'border-[#9a7d3a]/30 bg-[#0c0f14]/80 text-[#c9c2b0] hover:border-[#c9a45a]/60 hover:text-[#f6e3a8]'
              }`}
            >
              {e.label}
            </button>
          )
        })}
      </div>

      {state.parleyAvailable && !state.parleyUsed && myTurn && (
        <div className="mt-2 rounded-sm border border-[#c9a45a]/35 bg-[#14110a]/75 px-3 py-2">
          <p className="font-display text-[10px] font-bold uppercase tracking-[0.18em] text-[#e6cf8b]">
            Opening Parley
          </p>
          <div className="mt-1.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                const allies = state[mySide].filter((c) => c.alive).sort((a, b) => a.hp - b.hp)
                if (allies[0]) parley('guarded', { col: allies[0].col })
              }}
              className="h-[30px] flex-1 rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#d4c49a] hover:border-[#c9a45a]/70"
            >
              Guard lowest-HP ally
            </button>
            <button
              type="button"
              onClick={() => {
                const allies = state[mySide].filter((c) => c.alive).sort((a, b) => a.hp - b.hp)
                if (allies[0] && allies[1]) parley('swap', { colA: allies[0].col, colB: allies[1].col })
              }}
              className="h-[30px] flex-1 rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#d4c49a] hover:border-[#c9a45a]/70"
            >
              Swap two weakest
            </button>
          </div>
        </div>
      )}

      <div className="mt-2 flex justify-center">
        <button
          type="button"
          onClick={() => {
            if (!concedeArmed) {
              setConcedeArmed(true)
              return
            }
            soundEngine.play('cardDeselect')
            concede()
            setConcedeArmed(false)
          }}
          className={`h-[28px] rounded-sm border px-4 font-display text-[9px] font-bold uppercase tracking-[0.14em] ${
            concedeArmed
              ? 'border-[#c94a32]/70 bg-[#220b07] text-[#ffb59e]'
              : 'border-[#333a46]/60 bg-[#0b0d12] text-[#6f7280] hover:text-[#e0a292]'
          }`}
        >
          {concedeArmed ? 'Confirm Concede' : 'Concede'}
        </button>
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

function ResultsPhase() {
  const endInfo = usePvpStore((s) => s.endInfo)
  const you = usePvpStore((s) => s.you)
  const history = usePvpStore((s) => s.history)
  const ready = usePvpStore((s) => s.ready)
  const ratingDelta = usePvpStore((s) => s.ratingDelta)
  const opponentKey = usePvpStore((s) => s.opponentKey)
  const rematch = usePvpStore((s) => s.rematch)
  const leave = usePvpStore((s) => s.leave)
  const reportOpponent = usePvpStore((s) => s.reportOpponent)
  const blockOpponent = usePvpStore((s) => s.blockOpponent)
  const setScreen = useGameStore((s) => s.setScreen)
  const [reason, setReason] = useState('abuse')
  const [reportState, setReportState] = useState<'idle' | 'sent' | 'failed'>('idle')
  const [blocked, setBlocked] = useState(false)
  const victory = endInfo?.winner && endInfo.winner === you

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className={`${PANEL} mx-auto mt-6 w-full max-w-[560px] p-6 text-center`}
    >
      <span
        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border ${
          victory
            ? 'border-[#e6cf8b]/60 bg-[#20180a] text-[#f6e3a8] shadow-[0_0_30px_rgba(230,207,139,0.35)]'
            : 'border-[#c94a32]/60 bg-[#220b07] text-[#ff9f84] shadow-[0_0_30px_rgba(201,74,50,0.35)]'
        }`}
      >
        {victory ? <CrownIcon size={28} /> : <SkullIcon size={26} />}
      </span>
      <h2 className="mt-3 font-decor text-[32px] font-bold uppercase tracking-[0.08em] text-[#f4ead0]">
        {victory ? 'Victory' : 'Defeat'}
      </h2>
      <p className="mt-1 font-display text-[10px] uppercase tracking-[0.28em] text-[#8f8a7a]">
        {endInfo?.reason ?? 'match ended'}
      </p>

      {ratingDelta && (
        <div className="mt-2 flex items-center justify-center gap-2 font-mono text-[12px]">
          <span className={ratingDelta.delta >= 0 ? 'text-[#9fd0a8]' : 'text-[#ffb59e]'}>
            {ratingDelta.delta >= 0 ? '+' : ''}
            {ratingDelta.delta} rating
          </span>
          <span className="text-[#8f8a7a]">
            {ratingDelta.tierName} · {ratingDelta.rating}
          </span>
        </div>
      )}

      <div className="mt-4 max-h-[210px] overflow-y-auto rounded-sm border border-[#333a46]/60 bg-[#080a0f]/80 p-3 text-left iron-scroll">
        {history.map((event, i) => (
          <p key={`${event.turn}-${i}`} className="border-b border-[#333a46]/25 py-1 font-serif text-[12px] leading-snug text-[#c2becb] last:border-0">
            <span className="mr-2 font-mono text-[9px] text-[#6f7280]">T{event.turn}</span>
            {event.text}
          </p>
        ))}
        {history.length === 0 && (
          <p className="text-center font-serif text-[12px] italic text-[#6f7280]">No dispatch recorded.</p>
        )}
      </div>

      {ready.length > 0 && (
        <p className="mt-2 font-display text-[10px] uppercase tracking-[0.18em] text-[#9fd0a8]">
          Rematch ready: {ready.join(', ')}
        </p>
      )}

      {opponentKey && !opponentKey.startsWith('bot-') && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Report reason"
            className="h-[26px] rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-1.5 font-display text-[9px] uppercase tracking-[0.08em] text-[#d4c49a]"
          >
            <option value="abuse">Abuse</option>
            <option value="stalling">Stalling</option>
            <option value="emote-spam">Emote spam</option>
            <option value="cheating">Cheating</option>
            <option value="other">Other</option>
          </select>
          <button
            type="button"
            onClick={async () => {
              const ok = await reportOpponent(reason)
              setReportState(ok ? 'sent' : 'failed')
            }}
            className="h-[26px] rounded-sm border border-[#c94a32]/40 bg-[#1c0906]/70 px-2 font-display text-[9px] font-bold uppercase tracking-[0.08em] text-[#e0a292] hover:border-[#ff9f84]/70"
          >
            {reportState === 'sent' ? 'Reported' : reportState === 'failed' ? 'Failed' : 'Report'}
          </button>
          <button
            type="button"
            onClick={async () => setBlocked(await blockOpponent())}
            className="h-[26px] rounded-sm border border-[#333a46]/60 bg-[#0b0d12] px-2 font-display text-[9px] font-bold uppercase tracking-[0.08em] text-[#8f8d9c] hover:text-[#e6d9b0]"
          >
            {blocked ? 'Blocked' : 'Block'}
          </button>
        </div>
      )}
      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.play('uiConfirm')
            rematch()
          }}
          className="h-[42px] w-[170px] rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[11px] font-bold uppercase tracking-[0.18em] text-[#1b1407] shadow-[0_0_18px_rgba(201,164,90,0.3)] hover:brightness-110"
        >
          Rematch
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.play('uiBack')
            leave()
          }}
          className="flex h-[42px] w-[150px] items-center justify-center gap-2 rounded-sm border border-[#333a46]/70 bg-[#0b0d12] font-display text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#a09daa] hover:text-[#e6d9b0]"
        >
          <DoorIcon size={12} /> Leave
        </button>
        <button
          type="button"
          onClick={() => setScreen('MAIN_MENU')}
          className="h-[42px] w-[110px] rounded-sm border border-[#333a46]/70 bg-[#0b0d12] font-display text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#a09daa] hover:text-[#e6d9b0]"
        >
          Menu
        </button>
      </div>
    </motion.div>
  )
}
