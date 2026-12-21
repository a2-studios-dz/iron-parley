/**
 * Cloud Save block for Settings.
 * Localized status plus the shared AuthEntry, so the account controls here are
 * the same large, unambiguous ones in the main-menu top bar. Purely additive:
 * local play never depends on it.
 */

import { useCloudStore } from '../store/cloudStore'
import { useT } from '../i18n/useT'
import { AuthEntry } from './AuthEntry'

const micro = 'text-[calc(0.6875rem*var(--text-scale))]'
const tiny = 'text-[calc(0.625rem*var(--text-scale))]'

export function CloudSavePanel() {
  const t = useT()
  const status = useCloudStore((s) => s.status)
  const account = useCloudStore((s) => s.account)
  const lastSync = useCloudStore((s) => s.lastSync)
  const message = useCloudStore((s) => s.message)
  const retry = useCloudStore((s) => s.retry)
  const sync = useCloudStore((s) => s.sync)

  const label =
    status === 'connecting'
      ? t('cloud.connecting')
      : status === 'online'
        ? account?.kind === 'registered'
          ? t('cloud.registered')
          : t('cloud.guest')
        : status === 'offline'
          ? t('cloud.offline')
          : t('cloud.local')

  return (
    <div data-cloud-save="" className="rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/60 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#c9a45a]">
          {t('cloud.title')}
        </span>
        <span
          className={`flex items-center gap-1.5 uppercase tracking-[0.08em] ${tiny} ${
            status === 'online'
              ? 'text-[#9fd0a8]'
              : status === 'offline'
                ? 'text-[#e0a292]'
                : 'text-[#8f8d9c]'
          }`}
        >
          <span
            className={`h-[5px] w-[5px] rounded-full ${
              status === 'online'
                ? 'bg-[#7fc18b] shadow-[0_0_5px_rgba(127,193,139,0.7)]'
                : status === 'offline'
                  ? 'bg-[#c94a32]'
                  : 'bg-[#9a7d3a]'
            }`}
          />
          {label}
        </span>
      </div>

      <p className={`mt-1 leading-snug text-[#8f8d9c] ${micro}`}>{message}</p>

      <div className="mt-2">
        <AuthEntry variant="banner" />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {account?.kind === 'registered' && status === 'online' && (
            <button
              type="button"
              onClick={() => void sync()}
              className={`h-[32px] rounded-sm border border-[#9a7d3a]/40 px-2.5 font-display font-bold uppercase tracking-[0.1em] text-[#d4c49a] hover:border-[#c9a45a]/70 ${tiny}`}
            >
              {t('cloud.sync')}
            </button>
          )}
          {(status === 'offline' || status === 'idle') && (
            <button
              type="button"
              onClick={() => void retry()}
              className={`h-[32px] rounded-sm border border-[#9a7d3a]/40 px-2.5 font-display font-bold uppercase tracking-[0.1em] text-[#d4c49a] hover:border-[#c9a45a]/70 ${tiny}`}
            >
              {t('cloud.retry')}
            </button>
          )}
        </div>
        {lastSync && (
          <p className={`font-mono text-[#5f6470] ${tiny}`}>
            {t('cloud.lastSync')} {new Date(lastSync).toLocaleTimeString()}
          </p>
        )}
      </div>
    </div>
  )
}
