/**
 * ChampionCard — battle-ready card built on the full 864×1152 card art.
 * The art is displayed at its native 3:4 ratio (never cropped), with a
 * compact live-stats bar, status sigils, cooldown pips, striker marker
 * and truthful hover-preview damage badge overlaid on top.
 *
 * Purely presentational: no combat math here. EXPOSED cards lean toward the
 * enemy row (stepping forward), WINDED cards lean back.
 */

import { motion } from 'framer-motion'
import type { Champion } from '../engine/types'
import { CardArt } from './CardArt'
import { FlameIcon, HeartIcon, ShieldIcon, SkullIcon, SwordIcon, WindIcon } from './Icons'

interface ChampionCardProps {
  champ: Champion
  owner: 'p1' | 'p2'
  width?: number
  selected?: boolean
  hovered?: boolean
  targetable?: boolean
  previewDamage?: number | null
  previewLethal?: boolean
  previewGuarded?: boolean
  compact?: boolean
  showStriker?: boolean
  /** Equipped cosmetic frame id (visual only). */
  cosmeticFrame?: string
}

const tierOuter = (star: number) => {
  switch (star) {
    case 5:
      return 'tier-5'
    case 4:
      return 'tier-4'
    default:
      return 'tier-3'
  }
}

export function ChampionCard({
  champ,
  owner,
  width = 150,
  selected = false,
  hovered = false,
  targetable = false,
  previewDamage,
  previewLethal = false,
  previewGuarded = false,
  compact = false,
  showStriker = true,
  cosmeticFrame,
}: ChampionCardProps) {
  const hpPct = Math.max(0, Math.min(100, (champ.hp / (champ.maxHp || 1)) * 100))
  // Battle-board cards are 120×160; keep their overlays proportionally light.
  const dense = width <= 132
  const showPreview = previewDamage !== null && previewDamage !== undefined && champ.alive
  const statuses: Array<'exposed' | 'winded' | 'guarded'> = []
  if (champ.alive && champ.exposed) statuses.push('exposed')
  if (champ.alive && champ.winded) statuses.push('winded')
  if (champ.alive && champ.guarded) statuses.push('guarded')

  const shiftY = stepOffset(champ, owner)
  const targetRing =
    champ.alive && !selected && targetable
      ? hovered
        ? 'ring-2 ring-[#e6cf8b]/90 ring-offset-2 ring-offset-[#0b0d11] shadow-[0_0_26px_rgba(230,207,139,0.45)]'
        : 'ring-1 ring-[#d4c49a]/35 ring-offset-1 ring-offset-[#0b0d11]'
      : ''

  return (
    <motion.div
      initial={false}
      animate={{
        y: shiftY,
        scale: champ.alive ? (selected ? 1.04 : 1) : 0.92,
        opacity: champ.alive ? 1 : 0.42,
      }}
      whileHover={champ.alive ? { scale: selected ? 1.08 : 1.055, rotateX: -4, rotateY: 2.5 } : undefined}
      whileTap={champ.alive ? { scale: 0.985 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }}
      style={{ width, transformPerspective: 900 }}
      data-champion-card=""
      data-champ-id={champ.id}
      data-champ-hp={champ.hp}
      data-champ-col={champ.col}
      className="relative shrink-0 select-none"
    >
      {/* Striker marker */}
      {selected && showStriker && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`absolute left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-sm border border-[#d4c49a]/70 bg-[#16120a]/95 font-display font-bold uppercase text-[#f0dca0] shadow-[0_0_14px_rgba(212,196,154,0.45)] ${
            dense
              ? '-top-[22px] px-1.5 py-[2px] text-[calc(0.5625rem*var(--text-scale))] tracking-[0.14em]'
              : '-top-[27px] px-2 py-[3px] text-[calc(0.625rem*var(--text-scale))] tracking-[0.16em]'
          }`}
        >
          Striker
          <span className="absolute -bottom-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-[#d4c49a]/70 bg-[#16120a]" />
        </motion.div>
      )}

      <div
        className={[
          'relative transition-[box-shadow,filter] duration-200',
          dense ? 'rounded-[6px] p-[2px]' : 'rounded-[7px] p-[3px]',
          tierOuter(champ.star),
          cosmeticFrame ? `cosmetic-frame-${cosmeticFrame}` : '',
          selected ? 'ring-2 ring-[#e6cf8b] ring-offset-2 ring-offset-[#0b0d11]' : '',
          targetRing,
          !champ.alive ? 'grayscale' : '',
        ].join(' ')}
      >
        <div className="relative overflow-hidden rounded-[4px] bg-[#0a0c10]">
          <CardArt src={champ.imagePath} alt={champ.name} priority />

          {/* Status tinting overlays */}
          {champ.alive && champ.exposed && (
            <div className="exposed-veil pointer-events-none absolute inset-0 z-[2]" />
          )}
          {champ.alive && champ.winded && (
            <div className="winded-veil pointer-events-none absolute inset-0 z-[2]" />
          )}
          {champ.alive && champ.guarded && (
            <div className="guarded-veil pointer-events-none absolute inset-0 z-[2]" />
          )}

          {/* Live status sigils */}
          {champ.alive && statuses.length > 0 && (
            <div
              className={`absolute z-10 flex flex-col items-start ${
                dense ? 'left-1 top-1 gap-[3px]' : 'left-1.5 top-1.5 gap-1'
              }`}
            >
              {statuses.map((s) => (
                <StatusChip key={s} status={s} dense={dense} />
              ))}
            </div>
          )}

          {/* Truthful attack preview badge */}
          {showPreview && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                className={`flex flex-col items-center rounded-full border-2 backdrop-blur-[2px] ${
                  dense ? 'px-3 py-1.5' : 'px-4 py-2'
                } ${
                  previewLethal
                    ? 'border-[#c94a32] bg-[#2a0d09]/90 shadow-[0_0_26px_rgba(201,74,50,0.7)]'
                    : 'border-[#d4c49a] bg-[#171208]/90 shadow-[0_0_22px_rgba(212,196,154,0.5)]'
                }`}
              >
                <span
                  className={`font-display font-bold leading-none ${
                    dense ? 'text-[calc(1.5rem*var(--text-scale))]' : 'text-[calc(1.75rem*var(--text-scale))]'
                  } ${previewLethal ? 'text-[#ffb59e]' : 'text-[#f0dca0]'}`}
                >
                  −{previewDamage}
                </span>
                {previewLethal ? (
                  <span className="mt-0.5 flex items-center gap-1 text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#ffb59e]">
                    <SkullIcon size={9} /> Lethal
                  </span>
                ) : previewGuarded ? (
                  <span className="mt-0.5 flex items-center gap-1 text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#d4c49a]/90">
                    <ShieldIcon size={9} /> Guarded
                  </span>
                ) : (
                  <span className="mt-0.5 text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#d4c49a]/80">
                    Damage
                  </span>
                )}
              </motion.div>
            </div>
          )}

          {/* Dead overlay */}
          {!champ.alive && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#07090c]/70">
              <SkullIcon size={compact || dense ? 30 : 42} className="text-[#8d93a0]" />
              <span
                className={`mt-1 font-display font-bold uppercase tracking-[0.22em] text-[#8d93a0] ${
                  dense ? 'text-[calc(0.5625rem*var(--text-scale))]' : 'text-[calc(0.625rem*var(--text-scale))]'
                }`}
              >
                Fallen
              </span>
            </div>
          )}

          {/* Live stats bar (covers the printed mockup stats for game truth) */}
          <div
            className={`absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#07090d] via-[#090c11]/95 to-transparent ${
              dense ? 'px-1 pb-1 pt-6' : 'px-1.5 pb-1.5 pt-9'
            }`}
          >
            <div
              className={`flex items-baseline justify-between font-bold tracking-wide ${
                dense ? 'text-[calc(0.5938rem*var(--text-scale))]' : 'text-[calc(0.6875rem*var(--text-scale))]'
              }`}
            >
              <span className="flex items-center gap-[3px] text-[#e8b09a]">
                <HeartIcon size={dense ? 9 : 10} />
                {champ.hp}
                <span className="text-[#918c96]">/{champ.maxHp}</span>
              </span>
              <span className="flex items-center gap-[3px] text-[#e6cf8b]">
                <SwordIcon size={dense ? 9 : 10} />
                {champ.atk}
              </span>
            </div>
            <div
              className={`overflow-hidden rounded-[2px] border border-black/60 bg-[#1b1f27] ${
                dense ? 'mt-0.5 h-[4px]' : 'mt-1 h-[5px]'
              }`}
            >
              <div
                className="hp-fill h-full rounded-[1px] transition-[width] duration-500 ease-out"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            {champ.cooldown > 0 && (
              <div className={`flex items-center justify-center ${dense ? 'mt-0.5 gap-[2px]' : 'mt-1 gap-[3px]'}`}>
                <span
                  className={`mr-0.5 font-bold uppercase tracking-widest text-[#b7a37a]/80 ${
                    dense ? 'text-[calc(0.4688rem*var(--text-scale))]' : 'text-[calc(0.5rem*var(--text-scale))]'
                  }`}
                >
                  CD
                </span>
                {Array.from({ length: champ.cooldown }).map((_, i) => (
                  <span
                    key={i}
                    className={`rounded-full border border-[#d4c49a]/50 bg-[#9a7d3a] ${
                      dense ? 'h-1 w-1' : 'h-[5px] w-[5px]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/** Step forward when EXPOSED, lean back when WINDED (toward own side). */
function stepOffset(champ: Champion, owner: 'p1' | 'p2'): number {
  if (!champ.alive) return 0
  const dir = owner === 'p1' ? -1 : 1 // p1 steps up toward the enemy row
  if (champ.exposed) return dir * 10
  if (champ.winded) return -dir * 6
  return 0
}

function StatusChip({
  status,
  dense = false,
}: {
  status: 'exposed' | 'winded' | 'guarded'
  dense?: boolean
}) {
  const config = {
    exposed: {
      label: 'Exposed',
      Icon: FlameIcon,
      cls: 'border-[#c94a32]/70 bg-[#2a0d09]/92 text-[#ffb59e]',
      hint: 'Exposed · takes +2 damage until it pulls back.',
    },
    winded: {
      label: 'Winded',
      Icon: WindIcon,
      cls: 'border-[#5b7fa6]/70 bg-[#0d1926]/92 text-[#a9c8e8]',
      hint: 'Winded · rests this turn and cannot attack.',
    },
    guarded: {
      label: 'Guarded',
      Icon: ShieldIcon,
      cls: 'border-[#d4c49a]/70 bg-[#1b1509]/92 text-[#f0dca0]',
      hint: 'Guarded · the next hit is halved, then the ward breaks.',
    },
  }[status]
  const { label, Icon, cls, hint } = config
  const pattern =
    status === 'exposed'
      ? 'status-exposed'
      : status === 'winded'
        ? 'status-winded'
        : 'status-guarded'
  return (
    <span
      title={hint}
      className={`flex items-center rounded-sm border font-bold uppercase shadow-md ${pattern} ${
        dense
          ? 'gap-[3px] px-1 py-[1px] text-[calc(0.5rem*var(--text-scale))] tracking-[0.08em]'
          : 'gap-1 px-1.5 py-[2px] text-[calc(0.5625rem*var(--text-scale))] tracking-[0.1em]'
      } ${cls}`}
    >
      <Icon size={dense ? 9 : 10} />
      {label}
    </span>
  )
}
