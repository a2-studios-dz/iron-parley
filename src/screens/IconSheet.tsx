/**
 * IconSheet — the full custom SVG set on one page for design review.
 * Reachable with ?screen=ICONS. No gameplay.
 */

import type { ReactNode } from 'react'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BannerIcon,
  BellIcon,
  BookIcon,
  CheckIcon,
  ClashIcon,
  ClockIcon,
  CloseIcon,
  CoinIcon,
  CompassIcon,
  CrossStrikeIcon,
  CrownIcon,
  DoorIcon,
  EqualizerIcon,
  ExpandIcon,
  FlankCoverIcon,
  FlameIcon,
  GearIcon,
  GemIcon,
  GraveIcon,
  HeartIcon,
  HelpIcon,
  LockIcon,
  OathIcon,
  PlayIcon,
  RelicIcon,
  RenownIcon,
  ScrollIcon,
  ShieldIcon,
  SkullIcon,
  SoundOffIcon,
  SoundOnIcon,
  SparkIcon,
  SpeakerIcon,
  StarIcon,
  SwordIcon,
  SwordsIcon,
  WindIcon,
} from '../components/Icons'

type IconComponent = (props: { size?: number; className?: string }) => ReactNode

const ICONS: Array<[string, IconComponent]> = [
  ['Play', PlayIcon],
  ['Compass', CompassIcon],
  ['Swords', SwordsIcon],
  ['Sword', SwordIcon],
  ['Shield', ShieldIcon],
  ['Banner', BannerIcon],
  ['Crown', CrownIcon],
  ['Oath', OathIcon],
  ['Book', BookIcon],
  ['Scroll', ScrollIcon],
  ['Relic', RelicIcon],
  ['Renown', RenownIcon],
  ['Coin', CoinIcon],
  ['Gem', GemIcon],
  ['Star', StarIcon],
  ['Lock', LockIcon],
  ['Check', CheckIcon],
  ['Help', HelpIcon],
  ['Gear', GearIcon],
  ['Door', DoorIcon],
  ['Bell', BellIcon],
  ['Skull', SkullIcon],
  ['Grave', GraveIcon],
  ['Flame', FlameIcon],
  ['Wind', WindIcon],
  ['Heart', HeartIcon],
  ['Clash', ClashIcon],
  ['Cross-Strike', CrossStrikeIcon],
  ['Flank Cover', FlankCoverIcon],
  ['Clock', ClockIcon],
  ['Spark', SparkIcon],
  ['Expand', ExpandIcon],
  ['Arrow Left', ArrowLeftIcon],
  ['Arrow Right', ArrowRightIcon],
  ['Close', CloseIcon],
  ['Sound On', SoundOnIcon],
  ['Sound Off', SoundOffIcon],
  ['Speaker', SpeakerIcon],
  ['Equalizer', (props) => <EqualizerIcon {...props} playing />],
]

const RARITY = [3, 4, 5]

export function IconSheet() {
  return (
    <div className="iron-scroll relative h-full w-full overflow-y-auto bg-[#05070a] px-10 py-8 text-left">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(201,164,90,0.08),transparent_60%)]" />
      <header className="relative flex items-end justify-between border-b border-[#9a7d3a]/25 pb-3">
        <div>
          <p className="font-display text-[10px] font-bold uppercase tracking-[0.3em] text-[#8f8a7a]">
            Iron Parley · design review
          </p>
          <h1 className="mt-1 font-decor text-[30px] font-bold uppercase tracking-[0.06em] text-[#f4ead0]">
            Icon Ledger
          </h1>
        </div>
        <p className="max-w-[420px] text-right font-serif text-[12px] italic leading-snug text-[#8f8d9c]">
          One hand-drawn inline SVG set: engraved brass, salt and candlelight. No emoji, no
          icon font, no third-party glyphs.
        </p>
      </header>

      <div className="relative mt-4 grid grid-cols-6 gap-2.5">
        {ICONS.map(([name, Icon]) => (
          <div
            key={name}
            className="group flex flex-col items-center gap-2 rounded-sm border border-[#9a7d3a]/22 bg-[#080a0f]/80 px-2 py-3 transition-colors hover:border-[#c9a45a]/55"
          >
            <div className="flex h-[72px] items-end justify-center gap-3 text-[#e6cf8b] transition-colors group-hover:text-[#f6e3a8]">
              <Icon size={16} />
              <Icon size={24} />
              <Icon size={32} />
              <Icon size={64} />
            </div>
            <span className="font-display text-[9px] font-bold uppercase tracking-[0.16em] text-[#8f8d9c] group-hover:text-[#d4c49a]">
              {name}
            </span>
          </div>
        ))}
      </div>

      <div className="relative mt-5 grid grid-cols-4 gap-2.5">
        <div className="rounded-sm border border-[#9a7d3a]/22 bg-[#080a0f]/80 p-3">
          <p className="font-display text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Normal</p>
          <button
            type="button"
            className="mt-2 flex h-[34px] w-full items-center justify-center gap-2 rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#e2d2a8]"
          >
            <SwordsIcon size={12} /> Muster
          </button>
        </div>
        <div className="rounded-sm border border-[#9a7d3a]/22 bg-[#080a0f]/80 p-3">
          <p className="font-display text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Hover</p>
          <button
            type="button"
            className="mt-2 flex h-[34px] w-full items-center justify-center gap-2 rounded-sm border border-[#e6cf8b]/80 bg-[#1a150a] font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#fff2c8] shadow-[0_0_16px_rgba(230,207,139,0.25)]"
          >
            <SwordsIcon size={12} /> Muster
          </button>
        </div>
        <div className="rounded-sm border border-[#9a7d3a]/22 bg-[#080a0f]/80 p-3">
          <p className="font-display text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Disabled</p>
          <button
            type="button"
            disabled
            className="mt-2 flex h-[34px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-sm border border-[#333a46]/60 bg-[#12151b] font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#5f626d]"
          >
            <SwordsIcon size={12} /> Muster
          </button>
        </div>
        <div className="rounded-sm border border-[#9a7d3a]/22 bg-[#080a0f]/80 p-3">
          <p className="font-display text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Locked</p>
          <div className="mt-2 flex h-[34px] w-full items-center justify-center gap-2 rounded-sm border border-[#9a7d3a]/30 bg-[#0a0c10] font-display text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8d9c]">
            <LockIcon size={12} /> Locked
          </div>
        </div>
      </div>

      <div className="relative mt-4 flex items-center gap-6 rounded-sm border border-[#9a7d3a]/22 bg-[#080a0f]/80 px-4 py-3">
        <span className="font-display text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">
          Rarity stars
        </span>
        {RARITY.map((star) => (
          <span key={star} className={`flex items-center gap-1.5 ${star === 5 ? 'text-[#f6e3a8]' : star === 4 ? 'text-[#d8d2e4]' : 'text-[#b9c4d0]'}`}>
            <span className="flex items-center gap-[2px]">
              {Array.from({ length: star }).map((_, i) => (
                <StarIcon key={i} size={12} />
              ))}
            </span>
            <span className="font-mono text-[10px] text-[#8f8d9c]">{star}★</span>
          </span>
        ))}
      </div>
    </div>
  )
}
