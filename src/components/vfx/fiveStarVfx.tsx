/**
 * 5★ Calamity attack signatures + Solvane's adjacent Eclipse Mark.
 *   Solvane, Eclipse Bell   eclipse disc & corona, spectral tolling bell,
 *                           dark-gold crescent slash, toll rings
 *   Salt-King's Effigy      spectral crowned skull, rising grave-fire streams,
 *                           heavy executioner cleave, crown shatter on a kill
 */

import { motion } from 'framer-motion'
import { Anchor, Sparks, dur } from './vfxCore'

/* ------------------------------------------------------------------ */
/* Solvane, Eclipse Bell                                               */
/* ------------------------------------------------------------------ */

export function SolvaneStrike({
  x,
  y,
  direct,
}: {
  x: number
  y: number
  direct: boolean
}) {
  return (
    <>
      {/* The table dims under an eclipse veil */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0.7, 0] }}
        transition={{ duration: dur(1.5), times: [0, 0.18, 0.66, 1], ease: 'easeOut' }}
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at ${x}px ${y}px, rgba(255,214,132,0.15) 0%, rgba(24,13,5,0.42) 34%, rgba(4,5,8,0.52) 70%, transparent 100%)`,
        }}
      />

      {/* Rotating corona rays */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="360"
          height="360"
          viewBox="0 0 360 360"
          initial={{ opacity: 0, scale: 0.55, rotate: -18 }}
          animate={{
            opacity: [0, 0.92, 0.68, 0],
            scale: [0.55, 1.04, 1.26, 1.46],
            rotate: [-18, 4, 12, 20],
          }}
          transition={{ duration: dur(1.48), times: [0, 0.24, 0.66, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 14px rgba(224,168,80,0.6))' }}
        >
          <circle
            cx="180"
            cy="180"
            r="112"
            fill="none"
            stroke="rgba(229,177,88,0.42)"
            strokeWidth="1.2"
            strokeDasharray="3 9"
          />
          <circle
            cx="180"
            cy="180"
            r="124"
            fill="none"
            stroke="rgba(178,58,36,0.3)"
            strokeWidth="0.9"
          />
          {Array.from({ length: 18 }).map((_, i) => {
            const inner = 118
            const outer = 132 + (i % 4) * 13
            return (
              <line
                key={i}
                x1="180"
                y1={180 - inner}
                x2="180"
                y2={180 - outer}
                transform={`rotate(${i * 20} 180 180)`}
                stroke={i % 3 === 0 ? '#ffe7b3' : i % 3 === 1 ? '#d9953f' : '#b85a2e'}
                strokeWidth={i % 2 ? 1.3 : 2.1}
                strokeLinecap="round"
                opacity={i % 2 ? 0.55 : 0.85}
              />
            )
          })}
        </motion.svg>
      </Anchor>

      {/* Eclipse disc: black sun inside a blood-gold corona */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{
            scale: [0.3, 1.04, 1.16, 1.34],
            opacity: [0, 1, 0.9, 0],
          }}
          transition={{ duration: dur(1.32), delay: dur(0.04), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="relative flex h-[224px] w-[224px] items-center justify-center"
        >
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle, transparent 0 40%, rgba(245,205,120,0.95) 41% 44%, rgba(201,128,43,0.55) 46% 51%, rgba(255,225,160,0.28) 53% 57%, transparent 68%)',
              boxShadow: '0 0 44px 10px rgba(233,167,72,0.44)',
            }}
          />
          <div
            className="absolute h-[132px] w-[132px] rounded-full border border-[#f3d18b]/75"
            style={{
              background:
                'radial-gradient(circle at 38% 34%, #322b24 0%, #0b0a09 47%, #040404 100%)',
              boxShadow:
                '0 0 28px rgba(247,206,120,0.65), inset -12px -10px 24px rgba(180,112,44,0.32), inset 6px 8px 16px rgba(255,214,140,0.08)',
            }}
          />
          <div className="absolute h-[150px] w-[150px] rounded-full border border-[#d79a4a]/35" />
        </motion.div>
      </Anchor>

      {/* Spectral bell descending to toll the blow */}
      <Anchor x={x} y={y - 4}>
        <motion.svg
          width="176"
          height="196"
          viewBox="0 0 176 196"
          initial={{ opacity: 0, y: -48, rotate: -6, scale: 0.86 }}
          animate={{
            opacity: [0, 0.97, 0.86, 0],
            y: [-48, -4, -1, -8],
            rotate: [-6, 3, -2, 3],
            scale: [0.86, 1, 1.02, 1.1],
          }}
          transition={{ duration: dur(1.44), delay: dur(0.04), times: [0, 0.24, 0.7, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 14px rgba(243,206,128,0.6))' }}
        >
          <path
            d="M88 22 C66 22 58 42 58 62 C58 92 44 108 36 126 C58 138 118 138 140 126 C132 108 118 92 118 62 C118 42 110 22 88 22 Z"
            fill="rgba(16,11,7,0.8)"
            stroke="#f1d391"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M76 26 C84 18 92 18 100 26"
            fill="none"
            stroke="#f1d391"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle
            cx="88"
            cy="150"
            r="12"
            fill="rgba(20,13,8,0.86)"
            stroke="#e6bc71"
            strokeWidth="2.4"
          />
          <path d="M88 138 V128" stroke="#e6bc71" strokeWidth="2.4" />
          <path
            d="M60 118 C82 126 98 126 120 118"
            fill="none"
            stroke="rgba(255,228,170,0.55)"
            strokeWidth="1.5"
          />
          <path
            d="M68 96 C82 102 96 102 110 96"
            fill="none"
            stroke="rgba(255,228,170,0.32)"
            strokeWidth="1.2"
          />
          <circle cx="88" cy="78" r="17" fill="none" stroke="#e6bc71" strokeWidth="1.4" opacity="0.65" />
          <path
            d="M96 68 A12 12 0 1 0 96 88 A9 9 0 1 1 96 68 Z"
            fill="#e6bc71"
            opacity="0.65"
          />
          <motion.path
            d="M24 72 C12 92 12 112 24 132"
            fill="none"
            stroke="#f1d391"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.85, 0.72, 0] }}
            transition={{ duration: dur(1.02), delay: dur(0.22), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M152 72 C164 92 164 112 152 132"
            fill="none"
            stroke="#f1d391"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.85, 0.72, 0] }}
            transition={{ duration: dur(1.02), delay: dur(0.22), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M8 58 C-8 92 -8 118 8 150"
            fill="none"
            stroke="rgba(201,128,43,0.7)"
            strokeWidth="1.6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.7, 0.55, 0] }}
            transition={{ duration: dur(0.96), delay: dur(0.3), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M168 58 C184 92 184 118 168 150"
            fill="none"
            stroke="rgba(201,128,43,0.7)"
            strokeWidth="1.6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.7, 0.55, 0] }}
            transition={{ duration: dur(0.96), delay: dur(0.3), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
        </motion.svg>
      </Anchor>

      {/* Tolling rings */}
      <Anchor x={x} y={y}>
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 0.75, 0], scale: [0.5, 1.8 + i * 0.32, 2.2 + i * 0.36] }}
            transition={{
              duration: dur(1.15),
              delay: dur(0.2) + i * 0.15,
              times: [0, 0.3, 1],
              ease: 'easeOut',
            }}
            className="absolute -left-[78px] -top-[78px] h-[156px] w-[156px] rounded-full border"
            style={{
              borderColor:
                i === 0
                  ? 'rgba(243,209,139,0.82)'
                  : i === 1
                    ? 'rgba(201,128,43,0.5)'
                    : 'rgba(178,58,36,0.42)',
            }}
          />
        ))}
      </Anchor>

      {/* Dark-gold crescent slash */}
      <Anchor x={x} y={y}>
        <svg width="300" height="300" viewBox="0 0 300 300" className="overflow-visible">
          <motion.path
            d="M36 190 C78 76, 200 44, 268 136 C218 94, 118 118, 68 214 Z"
            fill="rgba(22,12,6,0.7)"
            stroke="#f4d38a"
            strokeWidth="3.4"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 1, 0.92, 0] }}
            transition={{ duration: dur(0.86), delay: dur(0.08), times: [0, 0.28, 0.7, 1], ease: 'easeOut' }}
            style={{ filter: 'drop-shadow(0 0 10px rgba(233,167,72,0.62))' }}
          />
          <motion.path
            d="M52 142 C106 56, 210 50, 254 112"
            fill="none"
            stroke="#b23a24"
            strokeWidth="5.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.84, 1, 1], opacity: [0, 1, 0.88, 0] }}
            transition={{ duration: dur(0.7), delay: dur(0.12), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M66 204 C118 130, 204 122, 252 172"
            fill="none"
            stroke="#ffe6b0"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.84, 1, 1], opacity: [0, 0.95, 0.82, 0] }}
            transition={{ duration: dur(0.68), delay: dur(0.16), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
          {direct && (
            <motion.path
              d="M150 16 C136 92, 140 196, 154 282"
              fill="none"
              stroke="rgba(255,220,150,0.5)"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.85, 0.65, 0] }}
              transition={{ duration: dur(0.72), delay: dur(0.18), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            />
          )}
        </svg>
      </Anchor>

      {/* Eclipse embers */}
      <Sparks
        x={x}
        y={y}
        count={17}
        colors={['#ffe5ae', '#e6b25e', '#b33f27', '#fff3d6', '#1d1712']}
        glow="rgba(233,167,72,0.7)"
        distance={74}
        duration={0.74}
        delay={0.1}
        shape="ember"
        rise={-6}
        seed={17}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Salt-King's Effigy                                                  */
/* ------------------------------------------------------------------ */

export function EffigyStrike({
  x,
  y,
  lethal,
  graveCount,
}: {
  x: number
  y: number
  lethal: boolean
  graveCount: number
}) {
  const flames = 4 + Math.max(0, Math.min(4, graveCount))

  return (
    <>
      {/* Grave-fire glow pooling under the target */}
      <Anchor x={x} y={y + 8}>
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: [0, 0.95, 0.62, 0], scale: [0.7, 1.2, 1.36, 1.52] }}
          transition={{ duration: dur(1.36), times: [0, 0.24, 0.7, 1], ease: 'easeOut' }}
          className="h-[216px] w-[190px] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at 50% 72%, rgba(201,214,150,0.32) 0%, rgba(154,125,58,0.22) 36%, rgba(20,14,8,0.18) 58%, transparent 74%)',
          }}
        />
      </Anchor>

      {/* Crowned grave-sigil ring */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="278"
          height="278"
          viewBox="0 0 278 278"
          initial={{ opacity: 0, rotate: -16, scale: 0.62 }}
          animate={{
            opacity: [0, 0.92, 0.7, 0],
            rotate: [-16, 6, 14, 20],
            scale: [0.62, 1, 1.06, 1.16],
          }}
          transition={{ duration: dur(1.52), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 10px rgba(206,214,156,0.45))' }}
        >
          <circle
            cx="139"
            cy="139"
            r="97"
            fill="none"
            stroke="rgba(212,196,154,0.4)"
            strokeWidth="1.2"
            strokeDasharray="2 8"
          />
          <circle
            cx="139"
            cy="139"
            r="111"
            fill="none"
            stroke="rgba(143,125,58,0.28)"
            strokeWidth="0.8"
          />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <path
              key={deg}
              d="M139 26 L145 38 L139 50 L133 38 Z"
              fill="rgba(16,18,13,0.6)"
              stroke="#cfc796"
              strokeWidth="1.2"
              transform={`rotate(${deg} 139 139)`}
            />
          ))}
        </motion.svg>
      </Anchor>

      {/* Grave-fire ribbons */}
      {Array.from({ length: flames }).map((_, i) => {
        const offset = (i - (flames - 1) / 2) * 20
        const h = 104 + (i % 3) * 30
        return (
          <Anchor key={i} x={x + offset} y={y + 54}>
            <motion.svg
              width="26"
              height={h}
              viewBox={`0 0 26 ${h}`}
              initial={{ opacity: 0, y: 20, scaleY: 0.35 }}
              animate={{
                opacity: [0, 0.9, 0.62, 0],
                y: [20, 0, -18, -48],
                scaleY: [0.35, 1, 1.12, 0.72],
              }}
              transition={{
                duration: dur(1.05) + (i % 3) * 0.12,
                delay: dur(0.04) + i * 0.055,
                times: [0, 0.25, 0.7, 1],
                ease: 'easeOut',
              }}
              className="overflow-visible"
            >
              <path
                d={`M13 ${h} C 2 ${h * 0.7}, 22 ${h * 0.48}, 11 ${h * 0.25} C 6 ${h * 0.17}, 17 6, 13 0`}
                fill="none"
                stroke={i % 3 === 0 ? '#e1e4b8' : i % 3 === 1 ? '#c9d39f' : '#c9a55a'}
                strokeWidth="4.2"
                strokeLinecap="round"
                opacity="0.58"
              />
              <path
                d={`M13 ${h} C 6 ${h * 0.72}, 18 ${h * 0.5}, 12 ${h * 0.3} C 9 ${h * 0.2}, 15 8, 13 0`}
                fill="none"
                stroke="#fff4cf"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.78"
              />
            </motion.svg>
          </Anchor>
        )
      })}

      {/* Spectral crowned skull rising over the target */}
      <Anchor x={x} y={y - 34}>
        <motion.svg
          width="132"
          height="156"
          viewBox="0 0 128 150"
          initial={{ opacity: 0, y: 26, scale: 0.7 }}
          animate={{
            opacity: [0, 1, 0.94, 0],
            y: [26, -2, -10, -24],
            scale: [0.7, 1, 1.02, 1.08],
          }}
          transition={{ duration: dur(1.54), delay: dur(0.04), times: [0, 0.2, 0.66, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 12px rgba(214,205,150,0.6))' }}
        >
          {/* Crown */}
          <path
            d="M34 40 L26 16 L45 27 L58 10 L71 27 L90 16 L82 40 Z"
            fill="rgba(24,20,11,0.88)"
            stroke="#e8d49a"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M34 40 H82" stroke="#e8d49a" strokeWidth="2.2" />
          <circle cx="58" cy="29" r="2.3" fill="#f2d797" />
          <circle cx="37" cy="33" r="1.8" fill="#c9822b" />
          <circle cx="79" cy="33" r="1.8" fill="#c9822b" />
          {/* Skull */}
          <path
            d="M40 50 C40 40 88 40 88 50 C96 62 94 84 82 94 L82 106 C82 116 46 116 46 106 L46 94 C34 84 32 62 40 50 Z"
            fill="rgba(15,17,13,0.78)"
            stroke="#e8e1b8"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <ellipse cx="54" cy="76" rx="7.5" ry="8.5" fill="#07090c" stroke="#cfc796" strokeWidth="1.2" />
          <ellipse cx="74" cy="76" rx="7.5" ry="8.5" fill="#07090c" stroke="#cfc796" strokeWidth="1.2" />
          <circle cx="54" cy="77" r="2.2" fill="#e7dfaa" opacity="0.85" />
          <circle cx="74" cy="77" r="2.2" fill="#e7dfaa" opacity="0.85" />
          <path d="M64 86 L59 95 H69 Z" fill="#07090c" stroke="#cfc796" strokeWidth="1" />
          <path
            d="M50 105 V113 M58 106 V115 M66 106 V115 M74 105 V113"
            stroke="#cfc796"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M46 60 L52 68 L49 74 M84 62 L78 66"
            fill="none"
            stroke="rgba(232,225,184,0.42)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </motion.svg>
      </Anchor>

      {/* Heavy executioner cleave */}
      <Anchor x={x} y={y}>
        <svg width="310" height="310" viewBox="0 0 310 310" className="overflow-visible">
          <motion.path
            d="M60 30 C120 14, 198 58, 244 248"
            fill="none"
            stroke="rgba(202,216,158,0.35)"
            strokeWidth="20"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.72, 1, 1], opacity: [0, 0.85, 0.45, 0] }}
            transition={{ duration: dur(0.76), delay: dur(0.08), times: [0, 0.22, 0.62, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M58 28 C118 12, 196 56, 242 246"
            fill="none"
            stroke="#f3e7c2"
            strokeWidth="7.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 1, 0.9, 0] }}
            transition={{ duration: dur(0.64), delay: dur(0.12), times: [0, 0.24, 0.66, 1], ease: 'easeOut' }}
            style={{ filter: 'drop-shadow(0 0 10px rgba(219,203,154,0.8))' }}
          />
          <motion.path
            d="M76 24 C130 26, 192 74, 230 228"
            fill="none"
            stroke="#8f6d2e"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.95, 0.8, 0] }}
            transition={{ duration: dur(0.62), delay: dur(0.16), times: [0, 0.28, 0.68, 1], ease: 'easeOut' }}
          />
          <motion.g
            initial={{ opacity: 0, x: -18, y: -16 }}
            animate={{ opacity: [0, 1, 1, 0], x: [-18, 0, 18, 26], y: [-16, 0, 14, 20] }}
            transition={{ duration: dur(0.64), delay: dur(0.1), times: [0, 0.25, 0.7, 1], ease: 'easeOut' }}
          >
            <path
              d="M30 12 L86 30 L76 66 L38 44 Z"
              fill="rgba(22,20,15,0.88)"
              stroke="#e6d9ae"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M50 22 L80 34" stroke="#fff0c9" strokeWidth="1.6" strokeLinecap="round" />
          </motion.g>
        </svg>
      </Anchor>

      {/* Ground split under the cleave */}
      <Anchor x={x} y={y + 30}>
        <svg width="182" height="86" viewBox="0 0 182 86" className="overflow-visible">
          <motion.path
            d="M14 46 L52 36 L86 44 L118 30 L168 40"
            fill="none"
            stroke="rgba(238,231,184,0.85)"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.9, 0.7, 0] }}
            transition={{ duration: dur(0.6), delay: dur(0.24), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M34 62 L70 52 M108 54 L146 64"
            fill="none"
            stroke="rgba(201,165,90,0.65)"
            strokeWidth="1.7"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.8, 0.55, 0] }}
            transition={{ duration: dur(0.58), delay: dur(0.28), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={16}
        colors={['#e8e1b8', '#c7cf9c', '#d0a450', '#8f8c7a']}
        glow="rgba(206,214,156,0.58)"
        distance={74}
        duration={0.62}
        delay={0.16}
        shape="shard"
        seed={13}
      />

      {lethal && <CrownShatter x={x} y={y - 52} />}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Crown shatter (Effigy lethal)                                       */
/* ------------------------------------------------------------------ */

function CrownShatter({ x, y }: { x: number; y: number }) {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => {
        const a = -Math.PI * 0.92 + (i / 5) * Math.PI * 0.84
        const d = 46 + (i % 3) * 18
        const spin = (i % 2 ? 1 : -1) * (160 + i * 28)
        return (
          <Anchor key={i} x={x} y={y}>
            <motion.span
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
              animate={{
                x: [0, Math.cos(a) * d * 0.6, Math.cos(a) * d],
                y: [0, Math.sin(a) * d * 0.6 - 8, Math.sin(a) * d + 40],
                opacity: [0, 1, 0.9, 0],
                scale: [0.4, 1, 0.9, 0.5],
                rotate: [0, spin * 0.55, spin],
              }}
              transition={{
                duration: dur(0.96),
                delay: dur(0.62) + (i % 3) * 0.035,
                times: [0, 0.28, 0.7, 1],
                ease: 'easeOut',
              }}
              className="block"
              style={{
                width: i % 2 ? 14 : 11,
                height: i % 2 ? 18 : 14,
                background: i % 3 === 0 ? '#f3e7c2' : i % 3 === 1 ? '#d0a450' : '#8f6d2e',
                clipPath:
                  i % 2
                    ? 'polygon(50% 0%, 100% 32%, 80% 100%, 14% 84%, 0% 26%)'
                    : 'polygon(0% 24%, 44% 0%, 100% 38%, 78% 100%, 10% 78%)',
                boxShadow: '0 0 10px rgba(226,207,150,0.65)',
              }}
            />
          </Anchor>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Eclipse Mark (Solvane exposes adjacent enemies)                     */
/* ------------------------------------------------------------------ */

export function EclipseMark({
  x,
  y,
  label = 'Exposed · Eclipse',
}: {
  x: number
  y: number
  label?: string
}) {
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: [0, 0.72, 0], scale: [0.4, 1.04, 1.18] }}
          transition={{ duration: dur(1.25), times: [0, 0.3, 1], ease: 'easeOut' }}
          className="flex h-[172px] w-[136px] items-center justify-center rounded-[8px] border"
          style={{
            borderColor: 'rgba(224,168,80,0.56)',
            background:
              'radial-gradient(circle, rgba(255,211,128,0.12) 0%, rgba(28,14,7,0.3) 54%, transparent 74%)',
            boxShadow: '0 0 24px rgba(224,168,80,0.22)',
          }}
        />
      </Anchor>

      <Anchor x={x} y={y - 6}>
        <motion.svg
          width="176"
          height="176"
          viewBox="0 0 176 176"
          initial={{ opacity: 0, scale: 0.5, rotate: -25 }}
          animate={{
            opacity: [0, 1, 0.9, 0],
            scale: [0.5, 1.02, 1.12],
            rotate: [-25, 2, 10],
          }}
          transition={{ duration: dur(1.3), delay: dur(0.04), times: [0, 0.26, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 12px rgba(224,168,80,0.6))' }}
        >
          <circle
            cx="88"
            cy="82"
            r="36"
            fill="#090807"
            stroke="#f0cc80"
            strokeWidth="2.4"
          />
          <circle cx="88" cy="82" r="46" fill="none" stroke="rgba(201,74,50,0.62)" strokeWidth="1.4" strokeDasharray="3 6" />
          <circle cx="88" cy="82" r="55" fill="none" stroke="rgba(240,204,128,0.35)" strokeWidth="1" />
          <path
            d="M88 22 V36 M88 128 V142 M28 82 H42 M134 82 H148 M45 39 L55 49 M121 115 L131 125 M131 39 L121 49 M55 115 L45 125"
            stroke="#e7b96a"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M58 140 C70 150, 86 154, 102 150"
            fill="none"
            stroke="#c94a32"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </motion.svg>
      </Anchor>

      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.5, rotate: 0 }}
          animate={{ opacity: [0, 0.5, 0], scale: [0.5, 1.3, 1.65], rotate: 24 }}
          transition={{ duration: dur(1.0), delay: dur(0.1), ease: 'easeOut' }}
          className="h-[164px] w-[126px] rounded-full border border-dashed"
          style={{ borderColor: 'rgba(224,168,80,0.55)' }}
        />
      </Anchor>

      <Anchor x={x} y={y + 88}>
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: [0, 1, 1, 0], y: [4, 0, -2, -4] }}
          transition={{ duration: dur(1.12), delay: dur(0.12), times: [0, 0.25, 0.75, 1] }}
          className="whitespace-nowrap rounded-sm border border-[#c94a32]/75 bg-[#1c0b07]/92 px-2 py-[2px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#ffc0a8] shadow-[0_4px_14px_rgba(0,0,0,0.55)]"
        >
          {label}
        </motion.div>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={8}
        colors={['#f4d38a', '#c94a32', '#ffe6b0']}
        glow="rgba(224,168,80,0.6)"
        distance={48}
        duration={0.68}
        delay={0.06}
        shape="ember"
        seed={19}
      />
    </>
  )
}
