/**
 * Defensive and support VFX.
 *   GuardedPulse   Orin salt dome · 5★ eclipse ward · 4★ brass aegis · 3★ glint
 *   GuardBreak     shattering ward before the halved damage readout
 *   HealBloom      Sister Hollow-Tooth's grave-bloom after a kill
 */

import { motion } from 'framer-motion'
import type { VfxEvent } from '../../store/gameStore'
import { ShieldIcon } from '../Icons'
import { Anchor, COL_X, ROW_Y, Sparks, dur } from './vfxCore'

/* ------------------------------------------------------------------ */
/* Guarded events                                                      */
/* ------------------------------------------------------------------ */

export function GuardedPulse({ event }: { event: VfxEvent }) {
  const x = COL_X(event.targetCol ?? 2)
  const y = ROW_Y(event.owner ?? 'p2')
  const targetStar = event.targetStar ?? 4
  const fromOrin = event.sourceId === 'orin-salt-bearer'

  if (fromOrin) return <SaltDomeWard x={x} y={y} targetStar={targetStar} />
  if (targetStar === 5) return <EclipseWard x={x} y={y} />
  if (targetStar === 3) return <LevyGlint x={x} y={y} />
  return <BrassAegisWard x={x} y={y} targetStar={targetStar} />
}

function WardLabel({
  x,
  y,
  text,
  tone,
}: {
  x: number
  y: number
  text: string
  tone: string
}) {
  return (
    <Anchor x={x} y={y + 88}>
      <motion.div
        initial={{ opacity: 0, y: 4, scale: 0.9 }}
        animate={{ opacity: [0, 1, 1, 0], y: [4, 0, -2, -4], scale: [0.9, 1, 1, 1] }}
        transition={{ duration: dur(1.15), delay: dur(0.14), times: [0, 0.22, 0.78, 1] }}
        className="whitespace-nowrap rounded-sm border px-2 py-[2px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] shadow-[0_4px_14px_rgba(0,0,0,0.55)]"
        style={{
          borderColor: `${tone}bb`,
          background: 'rgba(9,10,12,0.9)',
          color: '#f8e9c2',
          textShadow: `0 0 8px ${tone}88`,
        }}
      >
        {text}
      </motion.div>
    </Anchor>
  )
}

/** Orin Salt-Bearer — carved salt dome with crystal ward points. */
function SaltDomeWard({ x, y, targetStar }: { x: number; y: number; targetStar: number }) {
  return (
    <>
      <Anchor x={x} y={y - 2}>
        <motion.div
          initial={{ opacity: 0, scale: 0.55 }}
          animate={{
            opacity: [0, 0.95, 0.8, 0],
            scale: [0.55, 1, 1.04, 1.12],
          }}
          transition={{ duration: dur(1.32), times: [0, 0.22, 0.68, 1], ease: 'easeOut' }}
          className="h-[214px] w-[178px] rounded-t-full rounded-b-[42px] border-2"
          style={{
            borderColor: 'rgba(232,241,236,0.72)',
            background:
              'linear-gradient(180deg, rgba(232,241,236,0.3), rgba(184,216,216,0.12) 45%, rgba(201,164,90,0.12) 100%)',
            boxShadow:
              '0 0 30px rgba(215,232,229,0.42), inset 0 0 32px rgba(222,238,234,0.32)',
          }}
        />
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.svg
          width="226"
          height="226"
          viewBox="0 0 226 226"
          initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
          animate={{
            opacity: [0, 1, 0.85, 0],
            scale: [0.6, 1, 1.06, 1.14],
            rotate: [-20, 0, 6, 12],
          }}
          transition={{ duration: dur(1.3), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 10px rgba(222,238,234,0.55))' }}
        >
          <circle
            cx="113"
            cy="113"
            r="79"
            fill="none"
            stroke="#e9f1ec"
            strokeWidth="1.6"
            strokeDasharray="4 10"
          />
          <circle
            cx="113"
            cy="113"
            r="63"
            fill="none"
            stroke="#d4c49a"
            strokeWidth="2.2"
            opacity="0.85"
          />
          <path
            d="M55 122 C59 74, 88 42, 113 38 C142 42, 168 74, 171 122"
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <path
              key={deg}
              d="M113 28 L121 40 L113 52 L105 40 Z"
              fill="rgba(232,241,236,0.22)"
              stroke="#e7dcc0"
              strokeWidth="1.5"
              transform={`rotate(${deg} 113 113)`}
            />
          ))}
          {/* Flanking salt prisms */}
          {[0, 1].map((i) => (
            <motion.path
              key={i}
              d={i === 0 ? 'M40 142 L52 118 L64 142 L52 162 Z' : 'M162 142 L174 118 L186 142 L174 162 Z'}
              fill="rgba(232,241,236,0.26)"
              stroke="#eef4ef"
              strokeWidth="1.6"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: [0, 1, 0.7, 0], scale: [0.5, 1, 1.12, 1.2] }}
              transition={{ duration: dur(1.12), delay: dur(0.08) + i * 0.06, ease: 'easeOut' }}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            />
          ))}
          <motion.circle
            cx="113"
            cy="113"
            r="48"
            fill="none"
            stroke="rgba(238,246,241,0.8)"
            strokeWidth="2.4"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.9, 0.75, 0] }}
            transition={{ duration: dur(1.02), delay: dur(0.06), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
        </motion.svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={9}
        colors={['#ffffff', '#e7f0ea', '#d4c49a', '#b8cfd0']}
        glow="rgba(230,242,238,0.6)"
        distance={62}
        duration={0.66}
        delay={0.1}
        shape="shard"
        seed={21}
      />
      <WardLabel
        x={x}
        y={y}
        text={targetStar === 5 ? 'Eclipse · Salt Ward' : 'Salt Ward'}
        tone="#bfd6d4"
      />
    </>
  )
}

/** 5★ target under Guarded — an eclipse disc gilded into a shield. */
function EclipseWard({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.55 }}
          animate={{ opacity: [0, 0.92, 0.68, 0], scale: [0.55, 1, 1.06, 1.14] }}
          transition={{ duration: dur(1.36), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="relative flex h-[214px] w-[174px] items-center justify-center"
        >
          <div
            className="absolute h-[168px] w-[146px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(20,12,6,0.3) 0 43%, rgba(243,209,139,0.42) 45% 49%, rgba(178,58,36,0.22) 52% 60%, transparent 72%)',
              boxShadow: '0 0 28px rgba(233,167,72,0.36)',
            }}
          />
          <div
            className="absolute h-[126px] w-[126px] rounded-full border-2 border-[#f3d48f]/80"
            style={{
              background:
                'radial-gradient(circle at 40% 34%, rgba(29,25,19,0.78), rgba(6,6,7,0.88))',
              boxShadow:
                '0 0 28px rgba(243,210,139,0.5), inset 0 0 26px rgba(201,128,43,0.36)',
            }}
          />
          <div
            className="relative flex h-[64px] w-[64px] items-center justify-center rounded-full border border-[#f3d48f]/55 bg-[#100d09]/75 text-[#f4dc9e]"
            style={{ boxShadow: '0 0 18px rgba(243,210,139,0.35)' }}
          >
            <ShieldIcon size={34} />
          </div>
        </motion.div>
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.svg
          width="236"
          height="236"
          viewBox="0 0 236 236"
          initial={{ opacity: 0, rotate: -16, scale: 0.72 }}
          animate={{ opacity: [0, 0.9, 0.72, 0], rotate: [-16, 4, 10, 14], scale: [0.72, 1, 1.04, 1.1] }}
          transition={{ duration: dur(1.32), times: [0, 0.25, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 10px rgba(233,167,72,0.55))' }}
        >
          <circle
            cx="118"
            cy="118"
            r="102"
            fill="none"
            stroke="rgba(240,210,140,0.55)"
            strokeWidth="1.3"
            strokeDasharray="3 8"
          />
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M118 14 L126 28 L118 42 L110 28 Z"
              fill="rgba(28,18,10,0.7)"
              stroke="#f0d18a"
              strokeWidth="1.6"
              transform={`rotate(${deg} 118 118)`}
            />
          ))}
        </motion.svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={11}
        colors={['#ffe5ae', '#e6b25e', '#b33f27', '#fff3d6']}
        glow="rgba(233,167,72,0.62)"
        distance={66}
        duration={0.68}
        delay={0.1}
        shape="ember"
        seed={23}
      />
      <WardLabel x={x} y={y} text="Eclipse Ward" tone="#e7c47d" />
    </>
  )
}

/** 4★ / parley ally — a heavy riveted brass aegis. */
function BrassAegisWard({ x, y, targetStar }: { x: number; y: number; targetStar: number }) {
  return (
    <>
      <Anchor x={x} y={y - 2}>
        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: [0, 0.88, 0.72, 0], scale: [0.6, 1, 1.04, 1.1] }}
          transition={{ duration: dur(1.24), times: [0, 0.22, 0.68, 1], ease: 'easeOut' }}
          className="h-[208px] w-[172px] rounded-[16px] border"
          style={{
            borderColor: 'rgba(212,196,154,0.5)',
            background:
              'linear-gradient(180deg, rgba(212,196,154,0.12), transparent 50%, rgba(154,125,58,0.12))',
            boxShadow:
              '0 0 26px rgba(212,196,154,0.24), inset 0 0 24px rgba(212,196,154,0.14)',
          }}
        />
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.svg
          width="232"
          height="232"
          viewBox="0 0 230 230"
          initial={{ opacity: 0, scale: 1.35, rotate: -8 }}
          animate={{
            opacity: [0, 1, 0.92, 0],
            scale: [1.35, 0.95, 1, 1.08],
            rotate: [-8, -2, 1, 3],
          }}
          transition={{ duration: dur(1.28), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 12px rgba(212,196,154,0.55))' }}
        >
          <circle
            cx="115"
            cy="115"
            r="97"
            fill="none"
            stroke="rgba(212,196,154,0.36)"
            strokeWidth="1.2"
            strokeDasharray="3 8"
          />
          <motion.path
            d="M115 34 L177 55 V111 C177 156 147 187 115 199 C83 187 53 156 53 111 V55 Z"
            fill="rgba(12,11,9,0.58)"
            stroke="#e3cd96"
            strokeWidth="3.6"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 1, 0.92, 0] }}
            transition={{ duration: dur(1.02), delay: dur(0.04), times: [0, 0.28, 0.7, 1], ease: 'easeOut' }}
          />
          <path
            d="M115 50 L164 67 V111 C164 147 140 172 115 183 C90 172 66 147 66 111 V67 Z"
            fill="none"
            stroke="rgba(212,196,154,0.42)"
            strokeWidth="1.4"
          />
          <circle cx="115" cy="112" r="24" fill="rgba(32,26,14,0.9)" stroke="#d4c49a" strokeWidth="2.2" />
          <path
            d="M115 96 L127 112 L115 128 L103 112 Z"
            fill="rgba(212,196,154,0.24)"
            stroke="#e8d6a4"
            strokeWidth="1.6"
          />
          <path
            d="M115 50 V88 M115 136 V183 M84 67 V156 M146 67 V156"
            stroke="rgba(201,164,90,0.3)"
            strokeWidth="1.2"
          />
          <circle cx="115" cy="52" r="2.4" fill="#e8d6a4" />
          <circle cx="79" cy="66" r="2" fill="#d4c49a" />
          <circle cx="151" cy="66" r="2" fill="#d4c49a" />
          <circle cx="73" cy="108" r="2" fill="#d4c49a" />
          <circle cx="157" cy="108" r="2" fill="#d4c49a" />
        </motion.svg>
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.svg
          width="240"
          height="240"
          viewBox="0 0 240 240"
          initial={{ opacity: 0, rotate: 0 }}
          animate={{ opacity: [0, 0.7, 0], rotate: 24 }}
          transition={{ duration: dur(1.25), delay: dur(0.04), times: [0, 0.35, 1], ease: 'easeOut' }}
          className="overflow-visible"
        >
          {[0, 90, 180, 270].map((deg) => (
            <path
              key={deg}
              d="M120 8 L126 22 L120 36 L114 22 Z"
              fill="rgba(212,196,154,0.3)"
              stroke="#e3cd96"
              strokeWidth="1.3"
              transform={`rotate(${deg} 120 120)`}
            />
          ))}
        </motion.svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={8}
        colors={['#f6e3a8', '#d4c49a', '#b99a54']}
        glow="rgba(212,196,154,0.55)"
        distance={56}
        duration={0.6}
        delay={0.1}
        shape="shard"
        seed={25}
      />
      <WardLabel
        x={x}
        y={y}
        text={targetStar === 4 ? 'Brass Aegis · Guarded' : 'Guarded'}
        tone="#d4c49a"
      />
    </>
  )
}

/** 3★ Levy under Guarded — a modest brass glint. */
function LevyGlint({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: [0, 0.9, 0], scale: [0.4, 1.12, 1.38] }}
          transition={{ duration: dur(1.05), times: [0, 0.28, 1], ease: 'easeOut' }}
          className="flex h-[136px] w-[110px] items-center justify-center rounded-[8px] border"
          style={{
            borderColor: 'rgba(212,196,154,0.55)',
            background: 'radial-gradient(circle, rgba(240,220,160,0.16), transparent 70%)',
            boxShadow: '0 0 16px rgba(212,196,154,0.22)',
          }}
        />
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.4, rotate: -18 }}
          animate={{ opacity: [0, 1, 0], scale: [0.4, 1.05, 1], rotate: [-18, 0, 3] }}
          transition={{ duration: dur(1.05), delay: dur(0.04), times: [0, 0.28, 1], ease: 'easeOut' }}
          className="text-[#f0dca0]"
          style={{ filter: 'drop-shadow(0 0 8px rgba(240,220,160,0.65))' }}
        >
          <ShieldIcon size={38} />
        </motion.div>
      </Anchor>

      <Anchor x={x + 30} y={y - 34}>
        <motion.svg
          width="36"
          height="36"
          viewBox="0 0 34 34"
          initial={{ opacity: 0, scale: 0.2, rotate: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0.2, 1.25, 0.4], rotate: 45 }}
          transition={{ duration: dur(1.0), delay: dur(0.08), times: [0, 0.35, 1], ease: 'easeOut' }}
          className="overflow-visible"
        >
          <path
            d="M17 1 L20 14 L33 17 L20 20 L17 33 L14 20 L1 17 L14 14 Z"
            fill="#fff2d0"
            stroke="#e6cf8b"
            strokeWidth="0.8"
          />
        </motion.svg>
      </Anchor>

      <Anchor x={x} y={y + 88}>
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: [0, 1, 1, 0], y: [4, 0, -2, -4] }}
          transition={{ duration: dur(1.1), delay: dur(0.12), times: [0, 0.22, 0.78, 1] }}
          className="whitespace-nowrap rounded-sm border border-[#d4c49a]/70 bg-[#0b0c10]/90 px-2 py-[2px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#f2e3bd] shadow-[0_4px_14px_rgba(0,0,0,0.55)]"
        >
          Guarded
        </motion.div>
      </Anchor>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Guard break at impact                                               */
/* ------------------------------------------------------------------ */

export function GuardBreakOverlay({
  x,
  y,
  targetStar,
}: {
  x: number
  y: number
  targetStar: 3 | 4 | 5 | undefined
}) {
  const gold = targetStar === 5 ? '#f3d794' : targetStar === 4 ? '#dcc388' : '#c9c2b2'
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.svg
          width="214"
          height="214"
          viewBox="0 0 210 210"
          initial={{ opacity: 0, scale: 0.75 }}
          animate={{ opacity: [0, 1, 0.9, 0], scale: [0.75, 1.05, 1.12, 1.25] }}
          transition={{ duration: dur(0.96), delay: dur(0.13), times: [0, 0.25, 0.65, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: `drop-shadow(0 0 10px ${gold}aa)` }}
        >
          <path
            d="M105 24 L168 46 V104 C168 146 138 178 105 190 C72 178 42 146 42 104 V46 Z"
            fill="rgba(12,10,8,0.48)"
            stroke={gold}
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          <motion.path
            d="M105 36 L82 92 L118 114 L94 166"
            fill="none"
            stroke="#fff3d6"
            strokeWidth="2.6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.85, 1, 1], opacity: [0, 1, 0.9, 0] }}
            transition={{ duration: dur(0.72), delay: dur(0.16), times: [0, 0.3, 0.7, 1], ease: 'easeOut' }}
          />
          <path
            d="M70 74 L136 136 M136 74 L70 136"
            stroke="rgba(255,230,180,0.55)"
            strokeWidth="1.4"
          />
        </motion.svg>
      </Anchor>

      {/* Shards of the broken ward */}
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.18
        const d = 66 + (i % 3) * 20
        const rot = ((i * 47) % 360) - 120
        return (
          <Anchor key={i} x={x} y={y}>
            <motion.span
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
              animate={{
                x: [0, Math.cos(a) * d * 0.62, Math.cos(a) * d],
                y: [0, Math.sin(a) * d * 0.62, Math.sin(a) * d + 14],
                opacity: [0, 1, 0.85, 0],
                scale: [0.45, 1, 0.8, 0.3],
                rotate: [0, rot * 0.6, rot],
              }}
              transition={{
                duration: dur(0.84) + (i % 3) * 0.08,
                delay: dur(0.16) + (i % 3) * 0.025,
                times: [0, 0.25, 0.68, 1],
                ease: 'easeOut',
              }}
              className="block"
              style={{
                width: i % 2 ? 8 : 5,
                height: i % 2 ? 11 : 7,
                background: i % 4 === 0 ? '#fff1c9' : i % 4 === 1 ? gold : '#8f98a3',
                clipPath:
                  i % 3 === 0
                    ? 'polygon(0 0, 100% 20%, 80% 100%, 10% 80%)'
                    : 'polygon(50% 0, 100% 100%, 0 80%)',
                boxShadow: `0 0 8px ${gold}80`,
              }}
            />
          </Anchor>
        )
      })}

      <Anchor x={x} y={y + 88}>
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.9 }}
          animate={{ opacity: [0, 1, 1, 0], y: [6, 0, -3, -6], scale: [0.9, 1, 1, 1] }}
          transition={{ duration: dur(1.02), delay: dur(0.24), times: [0, 0.2, 0.76, 1] }}
          className="whitespace-nowrap rounded-sm border px-2 py-[2px] font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] shadow-[0_4px_14px_rgba(0,0,0,0.6)]"
          style={{
            borderColor: `${gold}aa`,
            background: 'rgba(11,9,7,0.9)',
            color: '#ffe8b4',
            textShadow: `0 0 8px ${gold}88`,
          }}
        >
          Guard Broken
        </motion.div>
      </Anchor>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Sister Hollow-Tooth heal bloom                                      */
/* ------------------------------------------------------------------ */

export function HealBloom({ event }: { event: VfxEvent }) {
  const x = COL_X(event.targetCol ?? 2)
  const y = ROW_Y(event.owner ?? 'p1')
  const amount = event.amount ?? 4
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: [0, 0.88, 0], scale: [0.4, 1.08, 1.2] }}
          transition={{ duration: dur(1.35), times: [0, 0.35, 1], ease: 'easeOut' }}
          className="h-[192px] w-[166px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(240,207,136,0.24) 0%, rgba(201,74,50,0.2) 42%, transparent 72%)',
          }}
        />
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.svg
          width="200"
          height="200"
          viewBox="0 0 200 200"
          initial={{ opacity: 0, scale: 0.5, rotate: -12 }}
          animate={{
            opacity: [0, 1, 0.9, 0],
            scale: [0.5, 1.02, 1.12],
            rotate: [-12, 4, 10],
          }}
          transition={{ duration: dur(1.36), delay: dur(0.04), times: [0, 0.3, 0.7, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 10px rgba(240,207,136,0.52))' }}
        >
          <circle
            cx="100"
            cy="100"
            r="68"
            fill="none"
            stroke="rgba(201,164,90,0.6)"
            strokeWidth="1.6"
            strokeDasharray="2 8"
          />
          {/* Five ivory-gold petals */}
          {[0, 72, 144, 216, 288].map((deg, i) => (
            <motion.path
              key={deg}
              d="M100 100 C88 72, 96 48, 100 34 C104 48, 112 72, 100 100 Z"
              fill="rgba(240,207,136,0.18)"
              stroke="#f0cf88"
              strokeWidth="2"
              transform={`rotate(${deg} 100 100)`}
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 1, 0.85, 0] }}
              transition={{ duration: dur(0.94), delay: dur(0.08) + i * 0.055, ease: 'easeOut' }}
            />
          ))}
          {/* Crimson inner petals */}
          {[36, 108, 180, 252, 324].map((deg) => (
            <path
              key={deg}
              d="M100 100 C94 80, 98 62, 100 52 C102 62, 106 80, 100 100 Z"
              fill="rgba(160,45,32,0.78)"
              stroke="#c94a32"
              strokeWidth="1"
              transform={`rotate(${deg} 100 100)`}
            />
          ))}
          <motion.circle
            cx="100"
            cy="100"
            r="13"
            fill="rgba(240,207,136,0.24)"
            stroke="#f4d999"
            strokeWidth="1.8"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 1, 0.8, 0] }}
            transition={{ duration: dur(0.9), delay: dur(0.2), ease: 'easeOut' }}
          />
          {/* Thorn vine */}
          <motion.path
            d="M42 144 C66 158, 84 142, 100 152 C118 162, 140 148, 160 142"
            fill="none"
            stroke="#8f6d3a"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.85, 0.6, 0] }}
            transition={{ duration: dur(1.06), delay: dur(0.14), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
        </motion.svg>
      </Anchor>

      {/* Rising motes */}
      {Array.from({ length: 10 }).map((_, i) => (
        <Anchor key={i} x={x + ((i * 29) % 96) - 48} y={y + 20}>
          <motion.span
            initial={{ y: 14, opacity: 0, scale: 0.3 }}
            animate={{ y: [-6, -38, -72], opacity: [0, 0.95, 0], scale: [0.4, 1, 0.5] }}
            transition={{ duration: dur(1.15) + (i % 3) * 0.12, delay: dur(0.12) + (i % 4) * 0.05, ease: 'easeOut' }}
            className="block rounded-full"
            style={{
              width: i % 2 ? 4 : 3,
              height: i % 2 ? 4 : 3,
              background: i % 3 === 0 ? '#f5d79a' : i % 3 === 1 ? '#d26045' : '#f4efe0',
              boxShadow: '0 0 7px 1px rgba(240,207,136,0.5)',
            }}
          />
        </Anchor>
      ))}

      <Anchor x={x} y={y - 24}>
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.6 }}
          animate={{ opacity: [0, 1, 1, 0], y: [10, -16, -36, -54], scale: [0.6, 1.1, 1, 0.96] }}
          transition={{ duration: dur(1.24), delay: dur(0.18), times: [0, 0.22, 0.7, 1], ease: 'easeOut' }}
          className="flex flex-col items-center whitespace-nowrap"
        >
          <span className="rounded-sm border border-[#c94a32]/70 bg-[#1b0b08]/90 px-2 py-[2px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#f0c886]">
            {event.text ?? 'Grave Bloom'}
          </span>
          <span
            className="mt-1 font-display text-[calc(2.5rem*var(--text-scale))] font-bold leading-none text-[#f7e2a8]"
            style={{
              textShadow:
                '0 0 16px rgba(239,197,116,0.8), 0 3px 0 #1d1307, 0 6px 12px rgba(0,0,0,0.9)',
            }}
          >
            +{amount}
          </span>
        </motion.div>
      </Anchor>
    </>
  )
}
