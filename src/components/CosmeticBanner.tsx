/** The player's equipped banner, shown in the menu and battle HUD. */

import { useCosmeticsStore } from '../store/cosmeticsStore'
import { BannerIcon } from './Icons'

const BANNERS: Record<string, { color: string; name: string }> = {
  'banner-marches': { color: '#c94a32', name: 'Ashen Marches' },
  'banner-toll': { color: '#9fc3d0', name: 'Drowned Toll' },
  'banner-throne': { color: '#e6cf8b', name: 'Salt Throne' },
}

const BACKS: Record<string, { color: string; name: string }> = {
  'back-salt': { color: '#9aa3ae', name: 'Salt Road' },
  'back-candle': { color: '#e0b25e', name: 'Candle' },
  'back-crown': { color: '#c94a32', name: 'Cracked Crown' },
}

export function CosmeticBanner({
  size = 13,
  showLabel = false,
}: {
  size?: number
  showLabel?: boolean
}) {
  const banner = useCosmeticsStore((s) => s.equipped.banner)
  const tone = banner ? BANNERS[banner] : undefined
  if (!banner || !tone) return null
  return (
    <span
      title={`${tone.name} Banner`}
      className="inline-flex items-center gap-1 rounded-sm border bg-[#0a0c10]/90 px-1 py-[1px]"
      style={{ borderColor: `${tone.color}66`, color: tone.color }}
    >
      <BannerIcon size={size} />
      {showLabel && (
        <span className="font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.1em]">
          {tone.name}
        </span>
      )}
    </span>
  )
}

/** A miniature of the equipped card back, used as a reserve marker. */
export function CosmeticCardBack({ size = 16 }: { size?: number }) {
  const back = useCosmeticsStore((s) => s.equipped.back)
  const tone = back ? BACKS[back] : undefined
  if (!back || !tone) return null
  return (
    <span
      title={`${tone.name} card back`}
      className="inline-flex shrink-0 items-center justify-center rounded-[2px] border bg-[#0a0c10]"
      style={{
        width: size,
        height: Math.round(size * 1.4),
        borderColor: `${tone.color}88`,
        color: tone.color,
      }}
    >
      <span
        className="block h-[45%] w-[45%] rotate-45 border"
        style={{ borderColor: tone.color }}
      />
    </span>
  )
}
