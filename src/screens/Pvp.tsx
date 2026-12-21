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
import { championUnlock } from '../data/unlocks'
import { ARENA_ORDER, ARENA_STYLES, ArenaBackdrop, arenaName } from '../components/ArenaBackdrop'
import { useIsMobile } from '../hooks/useIsMobile'
import { soundEngine } from '../audio/soundEngine'
import { CardArt } from '../components/CardArt'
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

function Lobby() {
  const status = usePvpStore((s) => s.status)
  const roomCode = usePvpStore((s) => s.roomCode)
  const players = usePvpStore((s) => s.players)
  const queued = usePvpStore((s) => s.queued)
  const rank = usePvpStore((s) => s.rank)
  const createRoom = usePvpStore((s) => s.createRoom)
  const joinRoom = usePvpStore((s) => s.joinRoom)
  const queue = usePvpStore((s) => s.queue)
  const queueRanked = usePvpStore((s) => s.queueRanked)
  const arena = usePvpStore((s) => s.arena)
  const setArena = usePvpStore((s) => s.setArena)
  const leave = usePvpStore((s) => s.leave)
  const [code, setCode] = useState('')
  const [mutator, setMutator] = useState<{ name: string; text: string } | null>(null)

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

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`${PANEL} mx-auto mt-6 w-full max-w-[560px] p-6`}
    >
      <h2 className="font-decor text-[24px] font-bold uppercase tracking-[0.06em] text-[#f4ead0]">
        Muster a Duel
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-[#b6b2c0]">
        No account needed. Private rooms use a five-letter code; casual matches pair
        you with the next player, or a clearly labeled AI if the table is empty.
      </p>

      {mutator && (
        <div className="mt-2.5 flex items-start gap-2 rounded-sm border border-[#9a7d3a]/30 bg-[#14110a]/70 px-2.5 py-1.5">
          <SparkIcon size={11} className="mt-[2px] shrink-0 text-[#c9a45a]" />
          <p className="m-micro text-left text-[#c9a45a]">
            <span className="text-[#e6cf8b]">Weekly mutator · {mutator.name}</span> · {mutator.text}
          </p>
        </div>
      )}

      {rank && (
        <div className="mt-3 flex items-center gap-2 rounded-sm border border-[#9a7d3a]/30 bg-[#0a0d13]/80 px-3 py-2">
          <CrownIcon size={15} className="text-[#e6cf8b]" />
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#f0dca0]">
            {rank.tierName}
          </span>
          <span className="font-mono text-[13px] font-bold text-[#e6cf8b]">{rank.rating}</span>
          <span className="ml-auto font-mono text-[9.5px] text-[#8f8a7a]">
            Peak {rank.peak} · {rank.wins}W {rank.losses}L
          </span>
        </div>
      )}

      {status === 'waiting' && roomCode ? (
        <div className="mt-5 text-center">
          <p className="font-display text-[10px] font-bold uppercase tracking-[0.3em] text-[#8f8a7a]">
            Room Code
          </p>
          <p className="mt-1 font-decor text-[42px] font-bold tracking-[0.24em] text-[#f0dca0] drop-shadow-[0_0_18px_rgba(201,164,90,0.25)]">
            {roomCode}
          </p>
          <p className="mt-1 font-display text-[9px] font-bold uppercase tracking-[0.22em] text-[#8f8a7a]">
            Battlefield · {arenaName(arena)}
          </p>
          <div className="mt-3 space-y-1.5">
            {players.map((p, i) => (
              <div
                key={`${p.name}-${i}`}
                className="flex items-center justify-between rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/70 px-3 py-2 text-left"
              >
                <span className="font-display text-[11px] font-bold uppercase tracking-[0.1em] text-[#e9e2cf]">
                  {p.name}
                </span>
                <span className="font-mono text-[10px] text-[#8f8d9c]">
                  {p.side} · {p.connected ? 'ready' : 'away'}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center gap-2 text-[12px] text-[#8f8d9c]">
            <span className="h-[10px] w-[10px] animate-spin rounded-full border-[1.5px] border-[#c9a45a]/25 border-t-[#c9a45a]" />
            Waiting for an opponent…
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiBack')
              leave()
            }}
            className="mt-3 h-[34px] rounded-sm border border-[#333a46]/60 px-4 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8d9c] hover:text-[#e6d9b0]"
          >
            Cancel Room
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-2.5">
          {/* Shared battlefield. The host (private room) or first queued player sets it. */}
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="font-display text-[9px] font-bold uppercase tracking-[0.24em] text-[#8f8a7a]">
                Battlefield
              </span>
              <span className="font-serif text-[10px] italic text-[#8f8d9c]">
                Set by the room host · first in queue for matchmaking
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {ARENA_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  title={ARENA_STYLES[id].name}
                  onClick={() => {
                    setArena(id)
                    soundEngine.play('cardHover')
                  }}
                  className={`h-[30px] truncate rounded-sm border px-1 font-display text-[8.5px] font-bold uppercase tracking-[0.06em] transition-colors ${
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

          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiConfirm')
              createRoom()
            }}
            className="h-[48px] w-full rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[12.5px] font-bold uppercase tracking-[0.2em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.55),0_0_20px_rgba(201,164,90,0.3)] transition-[filter] hover:brightness-110"
          >
            Create Private Room
          </button>

          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
              placeholder="ROOM CODE"
              aria-label="Room code"
              className="h-[42px] min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-3 font-mono text-[14px] tracking-[0.24em] text-[#f0dca0] placeholder:text-[#5f6470]"
            />
            <button
              type="button"
              disabled={code.trim().length < 4}
              onClick={() => {
                soundEngine.play('cardSelect')
                joinRoom(code)
              }}
              className="h-[42px] w-[150px] rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#e2d2a8] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8] disabled:opacity-40"
            >
              Join by Code
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('skirmishHorn')
                queue()
              }}
              className="flex h-[44px] items-center justify-center gap-2 rounded-sm border border-[#9a7d3a]/35 bg-[#0c0f14]/80 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#d4c49a] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
            >
              <CrossStrikeIcon size={13} />
              {queued ? 'In Queue' : 'Casual Match'}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('skirmishHorn')
                queueRanked()
              }}
              className="flex h-[44px] items-center justify-center gap-2 rounded-sm border border-[#c9a45a]/45 bg-[#14110a]/85 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#e6cf8b] transition-colors hover:border-[#e6cf8b]/75 hover:text-[#fff2cc]"
            >
              <CrownIcon size={13} />
              Ranked Duel
            </button>
          </div>
          {queued && (
            <p className="text-center font-serif text-[12px] italic text-[#8f8d9c]">
              A labeled AI joins after a few seconds if no human arrives.
            </p>
          )}
        </div>
      )}
    </motion.div>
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
