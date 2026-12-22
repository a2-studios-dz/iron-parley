/**
 * Redeem-code entry for Settings.
 * The server is the only authority: nothing is granted locally, and every
 * failure (offline, invalid, already used, rate limited) is shown as-is.
 */

import { useState } from 'react'
import { CloudError, redeemCode } from '../api/cloud'
import { useCloudStore } from '../store/cloudStore'
import { useProfileStore } from '../store/profileStore'
import { useT } from '../i18n/useT'

type RedeemState =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'granted'; gems: number; balance: number }
  | { kind: 'error'; key: string }

const errorKey = (error: unknown): string => {
  if (error instanceof CloudError) {
    const code = (error.body as { error?: string } | null)?.error
    if (code === 'invalid-code') return 'redeem.invalid'
    if (code === 'already-redeemed') return 'redeem.already'
    if (code === 'code-expired') return 'redeem.expired'
    if (code === 'code-disabled') return 'redeem.disabled'
    if (code === 'rate-limited') return 'redeem.rateLimited'
    if (code === 'redeem-not-configured') return 'redeem.notConfigured'
    if (error.status === 401) return 'redeem.signIn'
  }
  return 'redeem.failed'
}

export function RedeemCodePanel() {
  const t = useT()
  const account = useCloudStore((s) => s.account)
  const status = useCloudStore((s) => s.status)
  const [code, setCode] = useState('')
  const [state, setState] = useState<RedeemState>({ kind: 'idle' })

  const canSubmit = Boolean(account) && status === 'online' && code.trim().length > 0 && state.kind !== 'busy'

  const submit = async () => {
    if (!canSubmit) return
    setState({ kind: 'busy' })
    try {
      const result = await redeemCode(code.trim())
      // Adopt the authoritative balance; the grant happened on the server.
      useProfileStore.getState().adoptServerEconomy({
        gems: result.balance,
        unlockedChampions: [],
      })
      setState({ kind: 'granted', gems: result.gems, balance: result.balance })
      setCode('')
    } catch (error) {
      setState({ kind: 'error', key: errorKey(error) })
    }
  }

  return (
    <div data-redeem-code="" className="rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/60 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#c9a45a]">
          {t('redeem.title')}
        </span>
        <span className="font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8d9c]">
          {account?.kind === 'registered' ? account.publicId ?? account.displayName : t('auth.guest')}
        </span>
      </div>
      <p className="mt-1 text-left text-[calc(0.6875rem*var(--text-scale))] leading-snug text-[#8f8d9c]">
        {state.kind === 'granted'
          ? t('redeem.granted', { gems: state.gems, balance: state.balance })
          : state.kind === 'error'
            ? t(state.key)
            : t('redeem.note')}
      </p>
      <div className="mt-2 flex gap-1.5">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            if (state.kind !== 'busy') setState({ kind: 'idle' })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit()
          }}
          placeholder={t('redeem.placeholder')}
          aria-label={t('redeem.title')}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="h-[32px] min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-2 font-mono text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.08em] text-[#e6cf8b] placeholder:text-[#4c515c] focus:border-[#c9a45a]/70 focus:outline-none"
        />
        <button
          type="button"
          disabled={!canSubmit}
          onClick={() => void submit()}
          className={`h-[32px] shrink-0 rounded-sm border px-3 font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.12em] transition-colors ${
            canSubmit
              ? 'border-[#c9a45a]/60 bg-[#1d180d] text-[#f0dca0] hover:border-[#f0dca0]/80'
              : 'cursor-not-allowed border-[#333a46]/60 bg-[#10141a] text-[#5f6470]'
          }`}
        >
          {t('redeem.button')}
        </button>
      </div>
      {!account && (
        <p className="mt-1 text-left text-[calc(0.6563rem*var(--text-scale))] italic text-[#7f8190]">
          {t('redeem.signIn')}
        </p>
      )}
      {account && status !== 'online' && (
        <p className="mt-1 text-left text-[calc(0.6563rem*var(--text-scale))] italic text-[#e0a292]">
          {t('redeem.offline')}
        </p>
      )}
    </div>
  )
}
