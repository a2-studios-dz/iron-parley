/**
 * Attack VFX orchestrator.
 * Tiering:
 *   3★  shared lunge + clean steel slash, impact ring and sparks
 *   4★  shared lunge + Sworn champion signature (fourStarVfx)
 *   5★  afterimage lunge + Calamity signature (fiveStarVfx)
 * Guarded targets shatter their ward before the halved readout lands.
 */

import { motion } from 'framer-motion'
import type { VfxEvent } from '../../store/gameStore'
import { CARD_H, CARD_W } from '../Stage'
import {
  Anchor,
  COL_X,
  DamageReadout,
  ROW_Y,
  Sparks,
  dur,
  strikePalette,
  targetRowOf,
  type StrikePalette,
} from './vfxCore'
import { KhorvathStrike, OrinStrike, SisterStrike, VaelStrike } from './fourStarVfx'
import { EffigyStrike, SolvaneStrike } from './fiveStarVfx'
import { GuardBreakOverlay } from './wardVfx'
import { SkullIcon } from '../Icons'

export function AttackEffect({ event }: { event: VfxEvent }) {
  const owner = event.owner ?? 'p1'
  const direct = event.type === 'direct-clash' || event.type === 'impact'
  const targetCol = event.targetCol ?? 2
  const attackerCol = event.attackerCol ?? targetCol
  const moved =
    event.movedToCol !== undefined && event.movedToCol !== targetCol
  const shownTargetCol = moved ? (event.movedToCol as number) : targetCol

  const atkX = COL_X(attackerCol)
  const atkY = ROW_Y(owner)
  const tgtX = COL_X(shownTargetCol)
  const oldTargetX = COL_X(targetCol)
  const tgtY = ROW_Y(targetRowOf(owner))

  const dx = tgtX - atkX
  const dy = tgtY - atkY
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI

  const star: 3 | 4 | 5 = event.attackerStar ?? 3
  const attackerId = event.attackerId
  const ability = Boolean(event.ability)
  const palette = strikePalette(attackerId, star, direct, ability)

  const damage = event.damage ?? 0
  const lethal = Boolean(event.lethal)
  const guardedHit = Boolean(event.guardedHit)
  const extraDamage = event.extraDamage ?? 0

  return (
    <>
      <LungeTrail
        atkX={atkX}
        atkY={atkY}
        dx={dx}
        dy={dy}
        angle={angle}
        star={star}
        attackerId={attackerId}
        palette={palette}
      />

      {attackerId === 'salt-kings-effigy' ? (
        <EffigyStrike
          x={tgtX}
          y={tgtY}
          lethal={lethal}
          graveCount={event.graveCount ?? 0}
        />
      ) : attackerId === 'solvane-eclipse-bell' ? (
        <SolvaneStrike x={tgtX} y={tgtY} direct={direct} />
      ) : attackerId === 'khorvath-chain-binder' ? (
        <KhorvathStrike
          atkX={atkX}
          atkY={atkY}
          x={tgtX}
          y={tgtY}
          oldX={oldTargetX}
          moved={moved}
          angle={angle}
        />
      ) : attackerId === 'sister-hollow-tooth' ? (
        <SisterStrike x={tgtX} y={tgtY} direct={direct} />
      ) : attackerId === 'vael-ash-taxer' ? (
        <VaelStrike x={tgtX} y={tgtY} extraDamage={extraDamage} />
      ) : attackerId === 'orin-salt-bearer' ? (
        <OrinStrike x={tgtX} y={tgtY} />
      ) : star === 5 ? (
        <CalamityStrike x={tgtX} y={tgtY} direct={direct} palette={palette} extraDamage={extraDamage} />
      ) : star === 4 ? (
        <SwornStrike x={tgtX} y={tgtY} direct={direct} palette={palette} extraDamage={extraDamage} />
      ) : (
        <LevyStrike x={tgtX} y={tgtY} direct={direct} palette={palette} />
      )}

      {guardedHit && (
        <GuardBreakOverlay x={tgtX} y={tgtY} targetStar={event.targetStar} />
      )}

      <DamageReadout
        x={tgtX}
        y={tgtY}
        damage={damage}
        lethal={lethal}
        palette={palette}
        star={star}
        guardedHit={guardedHit}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Lunge trail                                                         */
/* ------------------------------------------------------------------ */

function LungeTrail({
  atkX,
  atkY,
  dx,
  dy,
  angle,
  star,
  attackerId,
  palette,
}: {
  atkX: number
  atkY: number
  dx: number
  dy: number
  angle: number
  star: 3 | 4 | 5
  attackerId: string | undefined
  palette: StrikePalette
}) {
  const dist = Math.hypot(dx, dy)
  return (
    <>
      <Anchor x={atkX} y={atkY}>
        <motion.div
          initial={{ x: 0, y: 0, opacity: 0, scaleX: 0.4 }}
          animate={{
            x: dx,
            y: dy,
            opacity: [0, 1, 0.95, 0],
            scaleX: [0.4, 1, 1, 0.8],
          }}
          transition={{
            duration: dur(star === 5 ? 0.4 : 0.34),
            times: [0, 0.32, 0.62, 1],
            ease: 'easeOut',
          }}
          className="relative flex items-center"
          style={{ rotate: angle, transformOrigin: '0% 50%' }}
        >
          <span
            className="block rounded-full"
            style={{
              height: star === 5 ? 5 : star === 4 ? 4 : 3,
              width: Math.max(74, dist * (star === 5 ? 0.92 : 0.85)),
              marginLeft: -12,
              background: `linear-gradient(90deg, transparent, ${palette.primary}, #ffffff)`,
              boxShadow: `0 0 ${star >= 4 ? 16 : 14}px ${star >= 4 ? 4 : 3}px ${palette.glow}`,
            }}
          />
          {star >= 4 && (
            <span
              className="absolute left-2 top-[8px] block rounded-full"
              style={{
                height: star === 5 ? 2.4 : 1.6,
                width: '74%',
                background: `linear-gradient(90deg, transparent, ${palette.secondary})`,
                opacity: 0.68,
              }}
            />
          )}
        </motion.div>
      </Anchor>

      {/* 5★ attacker leaves a gilded afterimage in its old column */}
      {star === 5 && (
        <Anchor x={atkX} y={atkY}>
          <motion.div
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.94 }}
            animate={{
              x: [0, dx * 0.3, dx * 0.72],
              y: [0, dy * 0.3, dy * 0.72],
              opacity: [0, 0.85, 0],
              scale: [0.94, 1.02, 0.86],
            }}
            transition={{ duration: dur(0.48), times: [0, 0.4, 1], ease: 'easeOut' }}
            className="flex items-center justify-center rounded-[7px] border-2"
            style={{
              width: CARD_W,
              height: CARD_H,
              borderColor: `${palette.primary}aa`,
              background:
                'linear-gradient(180deg, rgba(244,212,141,0.13), rgba(16,11,7,0.34))',
              boxShadow: `0 0 26px ${palette.glow}`,
            }}
          >
            <GhostSigil attackerId={attackerId} />
          </motion.div>
        </Anchor>
      )}
    </>
  )
}

function GhostSigil({ attackerId }: { attackerId: string | undefined }) {
  if (attackerId === 'solvane-eclipse-bell') {
    return (
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r="20" fill="rgba(8,7,6,0.82)" stroke="#f3d18b" strokeWidth="2.4" />
        <circle
          cx="38"
          cy="38"
          r="29"
          fill="none"
          stroke="rgba(201,128,43,0.72)"
          strokeWidth="2"
          strokeDasharray="4 5"
        />
        <circle cx="38" cy="38" r="36" fill="none" stroke="rgba(255,227,170,0.28)" strokeWidth="1" />
      </svg>
    )
  }
  return (
    <svg width="82" height="82" viewBox="0 0 78 78" aria-hidden="true">
      <path
        d="M14 34 L10 12 L25 22 L39 8 L53 22 L68 12 L64 34 Z"
        fill="rgba(16,14,10,0.78)"
        stroke="#e8e1b8"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M24 46 C24 38 54 38 54 46 C58 54 54 64 46 66 V72 H32 V66 C24 64 20 54 24 46 Z"
        fill="rgba(12,14,11,0.82)"
        stroke="#cfc796"
        strokeWidth="2"
      />
      <circle cx="32" cy="53" r="4" fill="#0a0c0b" />
      <circle cx="46" cy="53" r="4" fill="#0a0c0b" />
      <path d="M39 59 L35 65 H43 Z" fill="#0a0c0b" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* 3★ Levy baseline strike (also generic fallback)                     */
/* ------------------------------------------------------------------ */

function LevyStrike({
  x,
  y,
  direct,
  palette,
}: {
  x: number
  y: number
  direct: boolean
  palette: StrikePalette
}) {
  const primary = palette.primary
  const glow = palette.glow
  return (
    <>
      {/* Impact flash */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.2, opacity: 0.95 }}
          animate={{ scale: 2.4, opacity: 0 }}
          transition={{ duration: dur(0.5), ease: 'easeOut' }}
          className="h-28 w-28 rounded-full"
          style={{
            background: direct
              ? 'radial-gradient(circle, rgba(255,214,150,0.95) 0%, rgba(201,74,50,0.55) 35%, transparent 70%)'
              : 'radial-gradient(circle, rgba(240,232,210,0.9) 0%, rgba(154,125,58,0.45) 35%, transparent 70%)',
          }}
        />
      </Anchor>

      {/* Shockwave ring */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.25, opacity: 0.95, rotate: 0 }}
          animate={{ scale: direct ? 1.9 : 1.5, opacity: 0, rotate: direct ? 20 : -24 }}
          transition={{ duration: dur(0.55), ease: [0.16, 1, 0.3, 1] }}
          className="rounded-full"
          style={{
            width: direct ? 188 : 150,
            height: direct ? 188 : 150,
            border: direct
              ? '4px solid rgba(255,180,110,0.9)'
              : '3px solid rgba(233,226,207,0.85)',
            boxShadow: `0 0 24px 4px ${glow}, inset 0 0 18px rgba(0,0,0,0.4)`,
          }}
        />
      </Anchor>

      {/* Slash arcs */}
      <Anchor x={x} y={y}>
        <svg width="230" height="230" viewBox="0 0 230 230" className="overflow-visible">
          <motion.path
            d={direct ? 'M 26 128 C 74 30, 150 24, 206 96' : 'M 30 92 C 84 44, 150 58, 202 140'}
            fill="none"
            stroke={primary}
            strokeWidth={direct ? 6 : 4.5}
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 1, 1, 0] }}
            transition={{ duration: dur(0.55), times: [0, 0.3, 0.6, 1], ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 8px ${glow})` }}
          />
          <motion.path
            d={direct ? 'M 46 142 C 92 62, 160 56, 200 112' : 'M 46 116 C 96 78, 152 88, 196 148'}
            fill="none"
            stroke="#fff6e6"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.85 }}
            animate={{ pathLength: 1, opacity: [0.85, 0.85, 0] }}
            transition={{ duration: dur(0.48), delay: dur(0.05), ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      {/* Sparks */}
      <Sparks
        x={x}
        y={y}
        count={direct ? 12 : 9}
        colors={direct ? ['#fff3d6', '#ffb26b', '#ffcf8a'] : ['#fff3d6', '#d4c49a', '#e9e2cf']}
        glow={glow}
        distance={64}
        duration={0.5}
        seed={1}
      />

      {/* Screen-space hit flash on a direct clash */}
      {direct && (
        <motion.div
          initial={{ opacity: 0.26 }}
          animate={{ opacity: 0 }}
          transition={{ duration: dur(0.32) }}
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 46%, rgba(201,74,50,0.22), transparent 62%)',
          }}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Generic Sworn / Calamity signatures for the reserve roster          */
/* ------------------------------------------------------------------ */

function ExtraRider({
  x,
  y,
  amount,
  palette,
}: {
  x: number
  y: number
  amount: number
  palette: StrikePalette
}) {
  if (amount <= 0) return null
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: [0, 0.92, 0], scale: [0.7, 1.06, 1.2] }}
          transition={{ duration: dur(0.62), delay: dur(0.5), ease: 'easeOut' }}
          className="h-[146px] w-[146px] rounded-full border-2"
          style={{
            borderColor: `${palette.primary}cc`,
            boxShadow: `0 0 26px ${palette.glow}, inset 0 0 24px ${palette.glow}`,
          }}
        />
      </Anchor>
      <Anchor x={x + 84} y={y + 48}>
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.6 }}
          animate={{ opacity: [0, 1, 1, 0], y: [10, -14, -34, -54], scale: [0.6, 1.18, 1.04, 0.96] }}
          transition={{ duration: dur(1.05), delay: dur(0.56), times: [0, 0.2, 0.7, 1], ease: 'easeOut' }}
          className="flex flex-col items-center whitespace-nowrap"
        >
          <span
            className="rounded-sm border px-2 py-[2px] font-display text-[calc(0.4688rem*var(--text-scale))] font-bold uppercase tracking-[0.24em]"
            style={{
              borderColor: `${palette.primary}aa`,
              background: 'rgba(16,11,7,0.92)',
              color: palette.number,
            }}
          >
            Brand
          </span>
          <span
            className="mt-1 font-display text-[calc(2.125rem*var(--text-scale))] font-bold leading-none"
            style={{
              color: palette.number,
              textShadow: `0 0 16px ${palette.glow}, 0 3px 0 #1b0d05, 0 6px 12px rgba(0,0,0,0.9)`,
            }}
          >
            −{amount}
          </span>
        </motion.div>
      </Anchor>
      <Sparks
        x={x}
        y={y}
        count={8}
        colors={[palette.primary, palette.secondary, palette.accent]}
        glow={palette.glow}
        distance={48}
        duration={0.55}
        delay={0.54}
        shape="ember"
        seed={11}
      />
    </>
  )
}

function SwornStrike({
  x,
  y,
  direct,
  palette,
  extraDamage,
}: {
  x: number
  y: number
  direct: boolean
  palette: StrikePalette
  extraDamage: number
}) {
  return (
    <>
      {/* Brass rune ring */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="250"
          height="250"
          viewBox="0 0 250 250"
          initial={{ opacity: 0, rotate: -16, scale: 0.7 }}
          animate={{ opacity: [0, 0.95, 0.8, 0], rotate: [-16, 2, 8, 12], scale: [0.7, 1, 1.06, 1.14] }}
          transition={{ duration: dur(1.1), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: `drop-shadow(0 0 10px ${palette.glow})` }}
        >
          <circle cx="125" cy="125" r="88" fill="none" stroke={palette.primary} strokeWidth="1.6" strokeDasharray="4 9" opacity="0.7" />
          <circle cx="125" cy="125" r="70" fill="none" stroke={palette.secondary} strokeWidth="1" strokeDasharray="18 26" opacity="0.55" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <path
              key={deg}
              d="M125 28 L131 40 L125 52 L119 40 Z"
              fill="rgba(12,10,8,0.5)"
              stroke={palette.primary}
              strokeWidth="1.2"
              transform={`rotate(${deg} 125 125)`}
            />
          ))}
          <path
            d="M125 92 L152 125 L125 158 L98 125 Z"
            fill="none"
            stroke={palette.primary}
            strokeWidth="2"
            opacity="0.8"
          />
          <path d="M125 104 L140 125 L125 146 L110 125 Z" fill={palette.accent} opacity="0.25" />
        </motion.svg>
      </Anchor>

      {/* Heavy sworn slash */}
      <Anchor x={x} y={y}>
        <svg width="290" height="290" viewBox="0 0 290 290" className="overflow-visible">
          <motion.path
            d={
              direct
                ? 'M42 196 C96 78, 190 48, 252 104'
                : 'M44 166 C110 74, 196 74, 250 168'
            }
            fill="none"
            stroke={palette.primary}
            strokeWidth="6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.86, 1, 1], opacity: [0, 1, 0.85, 0] }}
            transition={{ duration: dur(0.66), delay: dur(0.06), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 9px ${palette.glow})` }}
          />
          <motion.path
            d={
              direct
                ? 'M58 172 C104 88, 184 66, 236 110'
                : 'M60 148 C116 90, 188 92, 234 158'
            }
            fill="none"
            stroke="#fff4da"
            strokeWidth="2.1"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.95, 0.8, 0] }}
            transition={{ duration: dur(0.6), delay: dur(0.1), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={11}
        colors={[palette.primary, palette.secondary, '#fff4da']}
        glow={palette.glow}
        distance={58}
        duration={0.58}
        delay={0.08}
        shape="shard"
        seed={4}
      />

      <ExtraRider x={x} y={y} amount={extraDamage} palette={palette} />
    </>
  )
}

function CalamityStrike({
  x,
  y,
  direct,
  palette,
  extraDamage,
}: {
  x: number
  y: number
  direct: boolean
  palette: StrikePalette
  extraDamage: number
}) {
  return (
    <>
      {/* Dark-gold eclipse veil */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: [0, 0.95, 0.6, 0], scale: [0.5, 1.06, 1.22, 1.4] }}
          transition={{ duration: dur(1.3), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="h-[228px] w-[228px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(18,11,6,0.55) 0 37%, rgba(245,205,120,0.75) 39% 43%, rgba(201,128,43,0.4) 45% 52%, rgba(178,58,36,0.18) 54% 62%, transparent 72%)',
            boxShadow: `0 0 44px 8px ${palette.glow}`,
          }}
        />
      </Anchor>

      {/* Crown-sigil ring */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="300"
          height="300"
          viewBox="0 0 300 300"
          initial={{ opacity: 0, rotate: -20, scale: 0.6 }}
          animate={{ opacity: [0, 0.92, 0.72, 0], rotate: [-20, 4, 12, 18], scale: [0.6, 1, 1.05, 1.15] }}
          transition={{ duration: dur(1.42), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: `drop-shadow(0 0 12px ${palette.glow})` }}
        >
          <circle cx="150" cy="150" r="108" fill="none" stroke={palette.primary} strokeWidth="1.2" strokeDasharray="2 8" opacity="0.65" />
          <circle cx="150" cy="150" r="122" fill="none" stroke={palette.accent} strokeWidth="0.8" opacity="0.35" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M150 34 L158 50 L150 66 L142 50 Z"
              fill="rgba(16,12,7,0.55)"
              stroke={palette.primary}
              strokeWidth="1.3"
              transform={`rotate(${deg} 150 150)`}
            />
          ))}
          <path
            d="M150 108 L170 130 L150 152 L130 130 Z"
            fill={palette.accent}
            opacity="0.2"
            stroke={palette.primary}
            strokeWidth="1.4"
          />
        </motion.svg>
      </Anchor>

      {/* Twin calamity arcs */}
      <Anchor x={x} y={y}>
        <svg width="320" height="320" viewBox="0 0 320 320" className="overflow-visible">
          <motion.path
            d={direct ? 'M34 224 C108 74, 224 44, 292 132' : 'M38 188 C118 66, 222 76, 288 196'}
            fill="none"
            stroke={palette.primary}
            strokeWidth="7.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 1, 0.9, 0] }}
            transition={{ duration: dur(0.72), delay: dur(0.08), times: [0, 0.26, 0.68, 1], ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 12px ${palette.glow})` }}
          />
          <motion.path
            d={direct ? 'M64 250 C132 122, 230 96, 286 168' : 'M66 216 C138 116, 226 124, 282 218'}
            fill="none"
            stroke={palette.accent}
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 1, 0.85, 0] }}
            transition={{ duration: dur(0.68), delay: dur(0.12), times: [0, 0.28, 0.7, 1], ease: 'easeOut' }}
          />
          <motion.path
            d={direct ? 'M78 232 C142 134, 226 112, 274 172' : 'M80 202 C144 130, 222 136, 270 204'}
            fill="none"
            stroke="#fff0c9"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.95, 0.75, 0] }}
            transition={{ duration: dur(0.64), delay: dur(0.16), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={15}
        colors={[palette.primary, palette.secondary, palette.accent, '#fff3d6']}
        glow={palette.glow}
        distance={70}
        duration={0.68}
        delay={0.1}
        shape="ember"
        rise={-6}
        seed={15}
      />

      <ExtraRider x={x} y={y} amount={extraDamage} palette={palette} />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Splash damage beside the main target                                */
/* ------------------------------------------------------------------ */

export function SplashEffect({ event }: { event: VfxEvent }) {
  const owner = event.owner ?? 'p1'
  const x = COL_X(event.targetCol ?? 2)
  const y = ROW_Y(targetRowOf(owner))
  const damage = event.damage ?? 0

  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.3, opacity: 0.95 }}
          animate={{ scale: 1.6, opacity: 0 }}
          transition={{ duration: dur(0.5), ease: 'easeOut' }}
          className="h-24 w-24 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(240,211,154,0.6) 0%, rgba(201,74,50,0.35) 40%, transparent 70%)',
          }}
        />
      </Anchor>

      <Anchor x={x} y={y}>
        <svg width="170" height="170" viewBox="0 0 170 170" className="overflow-visible">
          <motion.path
            d="M22 108 C54 42, 118 28, 150 76"
            fill="none"
            stroke="#f0d39a"
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
            transition={{ duration: dur(0.55), times: [0, 0.55, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M28 126 C64 68, 122 58, 148 104"
            fill="none"
            stroke="#fff4da"
            strokeWidth="1.6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1], opacity: [0, 0.9, 0] }}
            transition={{ duration: dur(0.52), delay: dur(0.03), times: [0, 0.55, 1], ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      <Anchor x={x} y={y - 8}>
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.6 }}
          animate={{ opacity: [0, 1, 1, 0], y: [8, -12, -30, -46], scale: [0.6, 1.1, 1, 0.95] }}
          transition={{ duration: dur(0.95), times: [0, 0.2, 0.7, 1], ease: 'easeOut' }}
          className="flex flex-col items-center whitespace-nowrap"
        >
          {event.lethal && (
            <span className="mb-1 flex items-center gap-1 rounded-sm border border-[#c94a32]/80 bg-[#260a07]/92 px-2 py-[1px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#ffb59e]">
              <SkullIcon size={9} /> Lethal
            </span>
          )}
          <span
            className="font-display text-[calc(1.875rem*var(--text-scale))] font-bold leading-none text-[#f5dfae]"
            style={{
              textShadow:
                '0 0 14px rgba(240,211,154,0.7), 0 3px 0 #1a1305, 0 5px 10px rgba(0,0,0,0.9)',
            }}
          >
            −{damage}
          </span>
        </motion.div>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={7}
        colors={['#f6e3b0', '#d4c49a', '#c94a32']}
        glow="rgba(240,211,154,0.55)"
        distance={44}
        duration={0.5}
        shape="shard"
        seed={5}
      />
    </>
  )
}
