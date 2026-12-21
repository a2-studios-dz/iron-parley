/**
 * War Ledger overlay: contracts, cosmetics, shop catalog and the non-expiring
 * pass. All data comes from the backend; when it is unreachable the overlay
 * says so and PvE keeps working.
 */

import { useEffect, useState } from 'react'
import { apiBase } from '../api/base'
import { useProfileStore } from '../store/profileStore'
import { useCosmeticsStore } from '../store/cosmeticsStore'
import { currentPlayerKey } from '../store/pvpStore'
import { useT } from '../i18n/useT'
import {
  BannerIcon,
  CheckIcon,
  CloseIcon,
  CoinIcon,
  FlameIcon,
  LockIcon,
  RelicIcon,
  RenownIcon,
  ScrollIcon,
  ShieldIcon,
  SparkIcon,
} from './Icons'

interface Mutator {
  id: string
  name: string
  text: string
}

interface Contract {
  id: string
  name: string
  text: string
  target: number
  reward: { brass: number }
  progress: number
  claimed: boolean
}

interface CosmeticItem {
  id: string
  slot: 'frame' | 'back' | 'banner' | 'emote'
  name: string
  description: string
  rarity: string
}

interface LedgerTier {
  tier: number
  xp: number
  reward: { kind: 'brass' | 'cosmetic'; amount?: number; itemId?: string }
  text: string
  unlocked: boolean
  claimed: boolean
}

interface ShopSku {
  id: string
  name: string
  cosmeticId: string
  priceUsd: number
  blurb: string
  cosmetic?: CosmeticItem
}

interface MatchSummary {
  id: string
  room_code: string
  p1_key: string
  p2_key: string
  p1_name: string
  p2_name: string
  winner: string | null
  reason: string | null
  ranked: boolean
  created_at: string
  event_count: number
}

interface ReplayEvent {
  turn: number
  actor: string
  type: string
  text: string
}

interface MatchDetail extends Omit<MatchSummary, 'event_count'> {
  events: ReplayEvent[]
}

type Tab = 'contracts' | 'cosmetics' | 'shop' | 'ledger' | 'record'

const TAB_LABEL: Record<Tab, string> = {
  contracts: 'Contracts',
  cosmetics: 'Cosmetics',
  shop: 'Shop',
  ledger: 'War Ledger',
  record: 'War Record',
}

const SLOT_ICON = {
  frame: ShieldIcon,
  back: ScrollIcon,
  banner: BannerIcon,
  emote: FlameIcon,
} as const

const post = async <T,>(path: string, body: unknown): Promise<T | null> => {
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

const get = async <T,>(path: string): Promise<T | null> => {
  try {
    const res = await fetch(`${apiBase()}${path}`)
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

export function LiveOpsOverlay({ onClose }: { onClose: () => void }) {
  const t = useT()
  const playerKey = useState(() => currentPlayerKey())[0]
  const [tab, setTab] = useState<Tab>('contracts')
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading')
  const [mutator, setMutator] = useState<Mutator | null>(null)
  const [contracts, setContracts] = useState<Contract[]>([])
  const [cosmetics, setCosmetics] = useState<{
    owned: CosmeticItem[]
    equipped: Record<string, string>
    catalog: CosmeticItem[]
  } | null>(null)
  const [shop, setShop] = useState<{ paymentsConfigured: boolean; skus: ShopSku[]; rule: string } | null>(null)
  const [ledger, setLedger] = useState<{ xp: number; tiers: LedgerTier[] } | null>(null)
  const [matches, setMatches] = useState<MatchSummary[]>([])
  const [replay, setReplay] = useState<MatchDetail | null>(null)
  const [step, setStep] = useState(0)
  const [note, setNote] = useState<string | null>(null)

  const load = async () => {
    setStatus('loading')
    const [mut, con, cos, sho, led, rec] = await Promise.all([
      get<{ mutator: Mutator }>('/liveops/mutator'),
      get<{ contracts: Contract[] }>(`/contracts?playerKey=${encodeURIComponent(playerKey)}`),
      get<typeof cosmetics>(`/cosmetics?playerKey=${encodeURIComponent(playerKey)}`),
      get<typeof shop>('/shop/catalog'),
      get<{ xp: number; tiers: LedgerTier[] }>(`/ledger?playerKey=${encodeURIComponent(playerKey)}`),
      get<{ matches: MatchSummary[] }>(`/matches?playerKey=${encodeURIComponent(playerKey)}`),
    ])
    setMutator(mut?.mutator ?? null)
    setContracts(con?.contracts ?? [])
    setCosmetics(cos ?? null)
    setShop(sho ?? null)
    setLedger(led ?? null)
    setMatches(rec?.matches ?? [])
    setStatus([mut, con, cos, sho, led, rec].every((v) => v === null) ? 'offline' : 'ready')
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const claimContract = async (contract: Contract) => {
    const res = await post<{ reward: { brass: number } }>('/contracts/claim', {
      playerKey,
      contractId: contract.id,
    })
    if (!res) {
      setNote('Could not claim that contract.')
      return
    }
    useProfileStore.setState((s) => ({ brass: s.brass + res.reward.brass }))
    useProfileStore.getState().addGems(3)
    setContracts((list) => list.map((c) => (c.id === contract.id ? { ...c, claimed: true } : c)))
    setNote(`Contract claimed · +${res.reward.brass} brass`)
  }

  const claimTier = async (tier: LedgerTier) => {
    const res = await post<{ reward: LedgerTier['reward'] }>('/ledger/claim', {
      playerKey,
      tier: tier.tier,
    })
    if (!res) {
      setNote('Could not claim that tier.')
      return
    }
    if (res.reward.kind === 'brass' && res.reward.amount) {
      useProfileStore.setState((s) => ({ brass: s.brass + res.reward.amount! }))
    }
    if (res.reward.kind === 'cosmetic') void useCosmeticsStore.getState().load()
    setLedger((state) =>
      state ? { ...state, tiers: state.tiers.map((t) => (t.tier === tier.tier ? { ...t, claimed: true } : t)) } : state,
    )
    setNote(`Ledger tier ${tier.tier} claimed · ${tier.text}`)
  }

  const openReplay = async (id: string) => {
    const res = await get<{ match: MatchDetail }>(
      `/matches/${id}?playerKey=${encodeURIComponent(playerKey)}`,
    )
    if (!res) {
      setNote('Could not load that dispatch.')
      return
    }
    setReplay(res.match)
    setStep(0)
  }

  const equip = async (slot: string, itemId: string) => {
    const ok = await useCosmeticsStore.getState().equip(slot, itemId)
    if (!ok) {
      setNote('Could not equip that item.')
      return
    }
    setCosmetics((state) =>
      state ? { ...state, equipped: { ...state.equipped, [slot]: itemId } } : state,
    )
    setNote('Cosmetic equipped.')
  }

  const contractName = (c: Contract) => {
    const key = `contract.${c.id}.name`
    const value = t(key)
    return value === key ? c.name : value
  }
  const contractText = (c: Contract) => {
    const key = `contract.${c.id}.text`
    const value = t(key)
    return value === key ? c.text : value
  }
  const skuName = (sku: ShopSku) => {
    const key = `shop.${sku.id}`
    const value = t(key)
    return value === key ? sku.name : value
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="War Ledger"
      className="fixed inset-0 z-[78] flex items-center justify-center bg-[#03050a]/88 p-3 backdrop-blur-[3px]"
    >
      <div className="relative flex h-[min(720px,calc(100vh-24px))] w-[min(1040px,calc(100vw-24px))] flex-col overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#13161c_0%,#0b0d12_55%,#080a0e_100%)] shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a45a]/70 to-transparent" />
        <span className="pointer-events-none absolute inset-[6px] rounded-sm border border-[#9a7d3a]/12" />

        <div className="relative z-10 flex items-center gap-3 border-b border-[#9a7d3a]/25 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#151209] text-[#e6cf8b]">
            <RelicIcon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="m-heading font-display font-bold uppercase tracking-[0.16em] text-[#efe3c2]">
              {t('liveops.title')}
            </h2>
            <p className="m-micro mt-0.5 truncate uppercase tracking-[0.18em] text-[#8f8d9c]">
              {t('liveops.subtitle')}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close War Ledger"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#4b525d]/60 text-[#9a98a6] hover:border-[#c9a45a]/80 hover:text-[#f0dca0]"
          >
            <CloseIcon size={14} />
          </button>
        </div>

        {mutator && (
          <div className="relative z-10 flex items-center gap-2 border-b border-[#9a7d3a]/18 bg-[#14110a]/70 px-4 py-1.5">
            <SparkIcon size={11} className="shrink-0 text-[#c9a45a]" />
            <p className="m-micro truncate text-[#c9a45a]">
              Weekly mutator · <span className="text-[#e6cf8b]">{mutator.name}</span> · {mutator.text}
            </p>
          </div>
        )}

        <div className="relative z-10 flex gap-1 overflow-x-auto border-b border-[#9a7d3a]/20 px-3 py-2">
          {(Object.keys(TAB_LABEL) as Tab[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`m-micro min-h-[34px] min-w-[64px] flex-1 whitespace-nowrap rounded-sm border px-2 font-display font-bold uppercase tracking-[0.08em] ${
                tab === key
                  ? 'border-[#c9a45a]/60 bg-[#1d180d] text-[#f0dca0]'
                  : 'border-transparent text-[#8f8d9c] hover:text-[#d4c49a]'
              }`}
            >
              {t(`liveops.tab.${key}`)}
            </button>
          ))}
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3 iron-scroll">
          {status === 'loading' && (
            <p className="m-body mt-8 text-center text-[#8f8d9c]">{t('liveops.loading')}</p>
          )}
          {status === 'offline' && (
            <div className="mt-8 text-center">
              <p className="m-body text-[#c9a45a]">{t('liveops.offline')}</p>
              <p className="m-micro mt-1 text-[#8f8d9c]">{t('liveops.offlineNote')}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="m-label mt-3 min-h-[40px] rounded-sm border border-[#9a7d3a]/45 px-4 font-display font-bold uppercase tracking-[0.12em] text-[#d4c49a]"
              >
                {t('liveops.retry')}
              </button>
            </div>
          )}

          {status === 'ready' && tab === 'contracts' && (
            <div className="space-y-2">
              {contracts.map((contract) => (
                <div key={contract.id} className="rounded-sm border border-[#9a7d3a]/25 bg-[#0a0d13]/80 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="m-label font-display font-bold text-[#e9e2cf]">{contractName(contract)}</p>
                      <p className="m-micro text-[#8f8d9c]">{contractText(contract)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={contract.progress < contract.target || contract.claimed}
                      onClick={() => void claimContract(contract)}
                      className={`m-micro min-h-[34px] shrink-0 rounded-sm border px-2 font-display font-bold uppercase ${
                        contract.claimed
                          ? 'border-[#5d8a68]/40 bg-[#0d1811]/70 text-[#9fd0a8]'
                          : contract.progress >= contract.target
                            ? 'border-[#c9a45a]/60 bg-[#1d180d] text-[#f0dca0]'
                            : 'border-[#333a46]/60 text-[#5f6470]'
                      }`}
                    >
                      {contract.claimed
                        ? t('liveops.claimed')
                        : contract.progress >= contract.target
                          ? t('liveops.claimBrass', { n: contract.reward.brass })
                          : t('liveops.inProgress')}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-[5px] flex-1 overflow-hidden rounded-full border border-black/60 bg-[#1a1e26]">
                      <div
                        className="h-full bg-gradient-to-r from-[#8a6a2c] to-[#e6cf8b]"
                        style={{ width: `${Math.round((contract.progress / contract.target) * 100)}%` }}
                      />
                    </div>
                    <span className="m-micro font-mono text-[#8f8a7a]">
                      {contract.progress}/{contract.target}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {status === 'ready' && tab === 'cosmetics' && cosmetics && (
            <div className="space-y-3">
              {(['frame', 'back', 'banner', 'emote'] as const).map((slot) => {
                const Icon = SLOT_ICON[slot]
                const items = cosmetics.catalog.filter((i) => i.slot === slot)
                return (
                  <div key={slot}>
                    <p className="m-micro mb-1 flex items-center gap-1 font-display font-bold uppercase tracking-[0.16em] text-[#c9a45a]">
                      <Icon size={10} /> {slot}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3">
                      {items.map((item) => {
                        const owned = cosmetics.owned.some((o) => o.id === item.id)
                        const equipped = cosmetics.equipped[slot] === item.id
                        return (
                          <div key={item.id} className="rounded-sm border border-[#9a7d3a]/22 bg-[#0a0d13]/80 p-2">
                            <p className="m-micro flex items-center justify-between font-display font-bold text-[#e9e2cf]">
                              <span className="truncate">{item.name}</span>
                              {equipped && <CheckIcon size={10} className="shrink-0 text-[#9fd0a8]" />}
                            </p>
                            <p className="m-micro mt-0.5 line-clamp-2 text-[#8f8d9c]">{item.description}</p>
                            <button
                              type="button"
                              disabled={!owned || equipped}
                              onClick={() => void equip(slot, item.id)}
                              className={`m-micro mt-1.5 min-h-[30px] w-full rounded-sm border font-display font-bold uppercase ${
                                equipped
                                  ? 'border-[#5d8a68]/40 bg-[#0d1811]/60 text-[#9fd0a8]'
                                  : owned
                                    ? 'border-[#c9a45a]/50 bg-[#1d180d] text-[#f0dca0]'
                                    : 'border-[#333a46]/50 text-[#5f6470]'
                              }`}
                            >
                              {equipped ? t('common.equipped') : owned ? t('common.equip') : t('common.notOwned')}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {status === 'ready' && tab === 'shop' && shop && (
            <div>
              <p className="m-micro mb-2 rounded-sm border border-[#9a7d3a]/25 bg-[#14110a]/60 px-2 py-1.5 text-[#c9a45a]">
                {t('liveops.rule')}
              </p>
              <div className="space-y-2">
                {shop.skus.map((sku) => (
                  <div key={sku.id} className="flex items-center gap-2 rounded-sm border border-[#9a7d3a]/25 bg-[#0a0d13]/80 p-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#9a7d3a]/40 bg-[#151209] text-[#e6cf8b]">
                      <RelicIcon size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="m-label font-display font-bold text-[#e9e2cf]">{skuName(sku)}</p>
                      <p className="m-micro truncate text-[#8f8d9c]">{sku.blurb}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="m-label font-mono font-bold text-[#f0dca0]">${sku.priceUsd.toFixed(2)}</p>
                      <button
                        type="button"
                        disabled
                        title="Payments are not configured. No purchase can be made."
                        className="m-micro mt-1 h-[26px] rounded-sm border border-[#333a46]/60 px-2 font-display font-bold uppercase text-[#5f6470]"
                      >
                        {t('liveops.paymentsUnavailable')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="m-micro mt-2 text-center text-[#8f8d9c]">
                {t('liveops.paymentsNote')}
              </p>
            </div>
          )}

          {status === 'ready' && tab === 'ledger' && ledger && (
            <div>
              <div className="flex items-center gap-2 rounded-sm border border-[#9a7d3a]/25 bg-[#0a0d13]/80 px-3 py-2">
                <RenownIcon size={13} className="text-[#b7c7dd]" />
                <span className="m-label font-mono font-bold text-[#e6cf8b]">{ledger.xp} XP</span>
                <span className="m-micro ml-auto text-[#8f8d9c]">Never expires</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {ledger.tiers.map((tier) => (
                  <div
                    key={tier.tier}
                    className={`flex items-center gap-2 rounded-sm border px-2.5 py-1.5 ${
                      tier.claimed
                        ? 'border-[#5d8a68]/30 bg-[#0d1811]/50'
                        : tier.unlocked
                          ? 'border-[#c9a45a]/45 bg-[#14110a]/70'
                          : 'border-[#333a46]/50 bg-[#0a0d13]/60'
                    }`}
                  >
                    <span className="m-micro w-6 shrink-0 font-mono text-[#8f8a7a]">{tier.tier}</span>
                    <span className="m-micro flex-1 truncate text-[#c9c2b0]">{tier.text}</span>
                    <span className="m-micro flex shrink-0 items-center gap-1 font-mono text-[#8f8a7a]">
                      {tier.reward.kind === 'brass' ? <CoinIcon size={9} /> : <RelicIcon size={9} />}
                      {tier.xp}
                    </span>
                    <button
                      type="button"
                      disabled={!tier.unlocked || tier.claimed}
                      onClick={() => void claimTier(tier)}
                      className={`m-micro h-[28px] shrink-0 rounded-sm border px-2 font-display font-bold uppercase ${
                        tier.claimed
                          ? 'border-transparent text-[#9fd0a8]'
                          : tier.unlocked
                            ? 'border-[#c9a45a]/60 bg-[#1d180d] text-[#f0dca0]'
                            : 'border-transparent text-[#5f6470]'
                      }`}
                    >
                      {tier.claimed ? <CheckIcon size={11} /> : tier.unlocked ? 'Claim' : <LockIcon size={11} />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {status === 'ready' && tab === 'record' && (
            <div>
              <div className="space-y-1.5">
                {matches.length === 0 && (
                  <p className="m-body mt-6 text-center text-[#8f8d9c]">
                    No duels recorded yet. War Dispatch keeps your last matches after each PvP battle.
                  </p>
                )}
                {matches.map((m) => {
                  const iAmP1 = m.p1_key === playerKey
                  const opponent = iAmP1 ? m.p2_name : m.p1_name
                  const won = m.winner === (iAmP1 ? 'p1' : 'p2')
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void openReplay(m.id)}
                      className="flex min-h-[44px] w-full items-center gap-2 rounded-sm border border-[#9a7d3a]/22 bg-[#0a0d13]/80 px-2.5 py-1.5 text-left hover:border-[#c9a45a]/50"
                    >
                      <span
                        className={`m-micro w-5 shrink-0 text-center font-display font-bold ${
                          won ? 'text-[#9fd0a8]' : 'text-[#e08a72]'
                        }`}
                      >
                        {won ? 'W' : 'L'}
                      </span>
                      <span className="m-micro min-w-0 flex-1 truncate text-[#e9e2cf]">
                        vs {opponent}
                      </span>
                      <span className="m-micro shrink-0 text-[#8f8d9c]">
                        {m.ranked ? 'Ranked' : 'Casual'} · {m.reason ?? 'ended'}
                      </span>
                      <span className="m-micro shrink-0 font-mono text-[#8f8a7a]">
                        {m.event_count}
                      </span>
                    </button>
                  )
                })}
              </div>

              {replay && (
                <div className="mt-2 rounded-sm border border-[#9a7d3a]/30 bg-[#080a0f]/85 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="m-micro font-display font-bold uppercase tracking-[0.14em] text-[#c9a45a]">
                      War Dispatch · {replay.events.length} events
                    </p>
                    <button
                      type="button"
                      onClick={() => setReplay(null)}
                      className="m-micro text-[#8f8d9c] hover:text-[#e6d9b0]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="mt-1.5 flex min-h-[56px] items-center rounded-sm border border-[#333a46]/50 bg-[#05070b] px-3 py-2">
                    {replay.events[step] ? (
                      <p className="m-body text-[#c2becb]">
                        <span className="mr-2 font-mono text-[#8f8a7a]">
                          T{replay.events[step].turn}
                        </span>
                        {replay.events[step].text}
                      </p>
                    ) : (
                      <p className="m-micro text-[#8f8d9c]">No events recorded.</p>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={step <= 0}
                      onClick={() => setStep((s) => Math.max(0, s - 1))}
                      className="m-micro h-[28px] w-[70px] rounded-sm border border-[#9a7d3a]/40 font-display font-bold uppercase text-[#d4c49a] disabled:opacity-35"
                    >
                      Prev
                    </button>
                    <span className="m-micro min-w-[64px] text-center font-mono text-[#8f8a7a]">
                      {Math.min(step + 1, replay.events.length)} / {replay.events.length}
                    </span>
                    <button
                      type="button"
                      disabled={step >= replay.events.length - 1}
                      onClick={() => setStep((s) => Math.min(replay.events.length - 1, s + 1))}
                      className="m-micro h-[28px] w-[70px] rounded-sm border border-[#9a7d3a]/40 font-display font-bold uppercase text-[#d4c49a] disabled:opacity-35"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="relative z-10 flex h-[26px] items-center justify-center border-t border-[#9a7d3a]/20 px-3">
          <p className="m-micro truncate text-[#8f8d9c]">
            {note ?? 'Nothing here sells champions, packs or power.'}
          </p>
        </div>
      </div>
    </div>
  )
}
