/**
 * CurrencyBar — Gold (brass) and Gems in one compact, consistent strip.
 * Used on every main screen so the two currencies are always visible.
 */

import { useProfileStore } from '../store/profileStore'
import { CoinIcon, GemIcon } from './Icons'

export function CurrencyBar({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md'
  className?: string
}) {
  const brass = useProfileStore((s) => s.brass)
  const gems = useProfileStore((s) => s.gems)
  const icon = size === 'sm' ? 15 : 18
  const text = size === 'sm' ? 'text-[calc(0.9375rem*var(--text-scale))]' : 'text-[calc(1rem*var(--text-scale))]'

  return (
    <div
      className={`currency-bar flex items-center gap-2 rounded-sm border border-[#9a7d3a]/30 bg-[#080a0f]/80 px-2.5 py-1.5 font-mono font-bold shadow-[0_4px_12px_rgba(0,0,0,0.35)] backdrop-blur-[2px] ${text} ${className}`}
    >
      <span
        className="flex items-center gap-1 text-[#e6cf8b]"
        title="Gold · earned in battle, spent on the Warband Oath"
      >
        <CoinIcon size={icon} className="text-[#d8b468]" />
        {brass}
      </span>
      <span className="h-3 w-px bg-[#9a7d3a]/30" />
      <span
        className="flex items-center gap-1 text-[#8ad2c0]"
        title="Gems · campaign first clears and contracts, spent unlocking champions"
      >
        <GemIcon size={icon} />
        {gems}
      </span>
    </div>
  )
}
