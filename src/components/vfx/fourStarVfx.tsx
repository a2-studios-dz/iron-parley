/**
 * 4★ Sworn attack signatures.
 * Each Sworn champion gets a bespoke, hand-built SVG / motion impact layered
 * over the shared lunge and damage readout:
 *   Khorvath, Chain-Binder   iron chains, shackle snap, column drag
 *   Sister Hollow-Tooth      fanged maw, crimson-gold claw arcs
 *   Vael Ash-Taxer           burning brand rune, cinder vortex, delayed Ash Brand
 *   Orin Salt-Bearer         salt-crystal prism burst under a ward dome
 */

import { motion } from 'framer-motion'
import { CARD_H, CARD_W } from '../Stage'
import { Anchor, Sparks, dur } from './vfxCore'

/* ------------------------------------------------------------------ */
/* Khorvath, Chain-Binder                                              */
/* ------------------------------------------------------------------ */

export function KhorvathStrike({
  atkX,
  atkY,
  x,
  y,
  oldX,
  moved,
  angle,
}: {
  atkX: number
  atkY: number
  x: number
  y: number
  oldX: number
  moved: boolean
  angle: number
}) {
  const dist = Math.max(48, Math.hypot(x - atkX, y - atkY))
  const links = Math.max(8, Math.min(22, Math.floor(dist / 17)))

  return (
    <>
      {/* Iron chain fired along the strike line */}
      <div className="absolute" style={{ left: atkX, top: atkY }}>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          transition={{ duration: dur(0.84), times: [0, 0.16, 0.68, 1], ease: 'easeOut' }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            rotate: angle,
            transformOrigin: '0% 50%',
          }}
        >
          <svg
            width={dist}
            height="26"
            viewBox={`0 0 ${dist} 26`}
            className="overflow-visible"
            style={{ position: 'absolute', left: 0, top: -13 }}
          >
            {Array.from({ length: links }).map((_, i) => {
              const cx = 10 + (i * (dist - 20)) / Math.max(1, links - 1)
              const bright = i % 3 === 0
              return (
                <motion.ellipse
                  key={i}
                  cx={cx}
                  cy={13}
                  rx={7}
                  ry={4.2}
                  fill="none"
                  stroke={bright ? '#f6dba1' : i % 2 ? '#c7ad7e' : '#8d7c62'}
                  strokeWidth={bright ? 2.6 : 2.1}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: [0, 1, 1, 0], scale: [0.45, 1, 1, 0.86] }}
                  transition={{
                    duration: dur(0.76),
                    delay: dur(i * 0.016),
                    times: [0, 0.14, 0.68, 1],
                    ease: 'easeOut',
                  }}
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                />
              )
            })}
            <motion.path
              d={`M 0 13 H ${dist}`}
              fill="none"
              stroke="#fff0c6"
              strokeWidth="1.6"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: [0, 0.85, 0.8, 0] }}
              transition={{ duration: dur(0.72), ease: 'easeOut' }}
              style={{ filter: 'drop-shadow(0 0 6px rgba(240,211,154,0.75))' }}
            />
          </svg>
        </motion.div>
      </div>

      {/* Heatless brass flash where the shackle bites */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.2, opacity: 0.95 }}
          animate={{ scale: 2.05, opacity: 0 }}
          transition={{ duration: dur(0.55), delay: dur(0.14), ease: 'easeOut' }}
          className="h-28 w-28 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(248,222,170,0.82) 0%, rgba(154,125,58,0.36) 42%, transparent 70%)',
          }}
        />
      </Anchor>

      {/* Heavy manacle and lock plate clamping the target */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="174"
          height="184"
          viewBox="0 0 174 184"
          initial={{ opacity: 0, scale: 1.35, rotate: -9 }}
          animate={{
            opacity: [0, 1, 1, 0],
            scale: [1.35, 0.94, 1.01, 1.12],
            rotate: [-9, -3, 2, 0],
          }}
          transition={{
            duration: dur(1.05),
            delay: dur(0.12),
            times: [0, 0.24, 0.68, 1],
            ease: 'easeOut',
          }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 12px rgba(201,164,90,0.6))' }}
        >
          <circle
            cx="87"
            cy="76"
            r="54"
            fill="none"
            stroke="#cbb182"
            strokeWidth="7"
            strokeDasharray="118 32"
            strokeLinecap="round"
          />
          <circle
            cx="87"
            cy="76"
            r="54"
            fill="none"
            stroke="#231b12"
            strokeWidth="2.4"
            strokeDasharray="18 20"
          />
          <circle
            cx="87"
            cy="76"
            r="62"
            fill="none"
            stroke="rgba(240,211,154,0.34)"
            strokeWidth="1.3"
            strokeDasharray="3 8"
          />
          <path
            d="M54 42 C68 28, 86 22, 102 24"
            fill="none"
            stroke="#fff0c6"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <rect
            x="61"
            y="122"
            width="52"
            height="38"
            rx="4"
            fill="#2a2118"
            stroke="#e2c185"
            strokeWidth="2.5"
          />
          <rect
            x="67"
            y="128"
            width="40"
            height="26"
            rx="2"
            fill="none"
            stroke="rgba(201,164,90,0.4)"
            strokeWidth="1"
          />
          <circle cx="87" cy="138" r="4.2" fill="#e2c185" />
          <rect x="85" y="139" width="4" height="11" rx="1.5" fill="#e2c185" />
          <circle cx="25" cy="76" r="3.4" fill="#e2c185" />
          <circle cx="149" cy="76" r="3.4" fill="#e2c185" />
          <circle cx="65" cy="27" r="2.6" fill="#f6dba1" />
          <circle cx="109" cy="27" r="2.6" fill="#f6dba1" />
        </motion.svg>
      </Anchor>

      {/* The target is yanked from its old column to Khorvath's lane */}
      {moved && Math.abs(x - oldX) > 1 && (
        <>
          <Anchor x={oldX} y={y}>
            <motion.div
              initial={{ opacity: 0, x: 0 }}
              animate={{ opacity: [0, 0.9, 0], x: [0, (x - oldX) * 0.55, (x - oldX) * 0.95] }}
              transition={{ duration: dur(0.64), delay: dur(0.12), ease: 'easeOut' }}
              className="rounded-[7px] border-2 border-dashed"
              style={{
                width: CARD_W,
                height: CARD_H,
                borderColor: 'rgba(226,193,133,0.65)',
                background: 'linear-gradient(120deg, rgba(240,211,154,0.1), transparent)',
              }}
            />
          </Anchor>
          <Anchor x={x} y={y}>
            <motion.div
              initial={{ opacity: 0, scale: 0.65 }}
              animate={{ opacity: [0, 0.95, 0], scale: [0.65, 1.08, 1.25] }}
              transition={{ duration: dur(0.58), delay: dur(0.4), ease: 'easeOut' }}
              className="rounded-[7px] border-2"
              style={{
                width: CARD_W,
                height: CARD_H,
                borderColor: 'rgba(240,211,154,0.85)',
                boxShadow: '0 0 22px rgba(226,193,133,0.45)',
              }}
            />
          </Anchor>
          <div className="absolute" style={{ left: Math.min(oldX, x), top: y }}>
            <motion.div
              initial={{ opacity: 0, scaleX: 0.2 }}
              animate={{ opacity: [0, 0.85, 0], scaleX: [0.2, 1, 1] }}
              transition={{ duration: dur(0.55), delay: dur(0.2), ease: 'easeOut' }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: Math.abs(x - oldX),
                height: 2,
                transformOrigin: '0% 50%',
                background:
                  'linear-gradient(90deg, rgba(226,193,133,0.05), rgba(240,211,154,0.85), rgba(226,193,133,0.05))',
              }}
            />
          </div>
        </>
      )}

      {/* Cold iron and brass sparks */}
      <Sparks
        x={x}
        y={y}
        count={10}
        colors={['#f5e4bd', '#c9a45a', '#8f98a3', '#fff6e0']}
        glow="rgba(201,164,90,0.7)"
        distance={58}
        duration={0.55}
        delay={0.14}
        shape="shard"
        seed={3}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Sister Hollow-Tooth                                                 */
/* ------------------------------------------------------------------ */

export function SisterStrike({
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
      {/* Blood-gold bloom behind the strike */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.45, opacity: 0 }}
          animate={{ opacity: [0, 0.95, 0.55, 0], scale: [0.45, 1.05, 1.18, 1.34] }}
          transition={{ duration: dur(1.15), times: [0, 0.24, 0.66, 1], ease: 'easeOut' }}
          className="h-[200px] w-[166px] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(240,207,136,0.2) 0%, rgba(201,74,50,0.28) 42%, rgba(90,20,14,0.14) 60%, transparent 74%)',
          }}
        />
      </Anchor>

      {/* Fanged maw closing from above and below */}
      <Anchor x={x} y={y}>
        <svg width="264" height="264" viewBox="0 0 264 264" className="overflow-visible">
          <motion.g
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: [-24, 0, 0, -3], opacity: [0, 1, 1, 0] }}
            transition={{ duration: dur(0.96), delay: dur(0.06), times: [0, 0.24, 0.7, 1], ease: 'easeOut' }}
          >
            <path
              d="M48 100 C74 46, 190 46, 216 100"
              fill="none"
              stroke="#f0cf88"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              d="M60 94 C88 58, 176 58, 204 94"
              fill="none"
              stroke="#8d271c"
              strokeWidth="7"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path d="M68 84 L90 76 L84 110 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
            <path d="M100 73 L124 68 L116 108 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
            <path d="M131 66 L155 67 L144 112 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.6" />
            <path d="M162 69 L185 76 L176 106 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
            <path d="M190 80 L209 90 L200 112 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
          </motion.g>

          <motion.g
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: [24, 0, 0, 3], opacity: [0, 1, 1, 0] }}
            transition={{ duration: dur(0.96), delay: dur(0.06), times: [0, 0.24, 0.7, 1], ease: 'easeOut' }}
          >
            <path
              d="M48 164 C74 218, 190 218, 216 164"
              fill="none"
              stroke="#f0cf88"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              d="M60 170 C88 206, 176 206, 204 170"
              fill="none"
              stroke="#8d271c"
              strokeWidth="7"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path d="M68 180 L90 188 L84 154 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
            <path d="M100 191 L124 196 L116 156 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
            <path d="M131 198 L155 197 L144 152 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.6" />
            <path d="M162 195 L185 188 L176 158 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
            <path d="M190 184 L209 174 L200 152 Z" fill="#7d1d16" stroke="#f3d38d" strokeWidth="1.5" />
          </motion.g>
        </svg>
      </Anchor>

      {/* Three crimson claw arcs with gold edges */}
      <Anchor x={x} y={y}>
        <svg width="286" height="286" viewBox="0 0 286 286" className="overflow-visible">
          <motion.path
            d="M42 182 C82 102, 162 70, 242 96"
            fill="none"
            stroke="#c94a32"
            strokeWidth="7"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.86, 1, 1], opacity: [0, 1, 0.9, 0] }}
            transition={{ duration: dur(0.76), delay: dur(0.08), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            style={{ filter: 'drop-shadow(0 0 9px rgba(201,74,50,0.75))' }}
          />
          <motion.path
            d="M44 134 C104 78, 180 62, 242 112"
            fill="none"
            stroke="#f1d18a"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 1, 0.85, 0] }}
            transition={{ duration: dur(0.7), delay: dur(0.12), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M54 208 C100 148, 174 118, 242 150"
            fill="none"
            stroke="#b63a29"
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.85, 1, 1], opacity: [0, 1, 0.88, 0] }}
            transition={{ duration: dur(0.74), delay: dur(0.1), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            style={{ filter: 'drop-shadow(0 0 8px rgba(201,74,50,0.65))' }}
          />
          <motion.path
            d="M66 220 C112 166, 180 136, 244 164"
            fill="none"
            stroke="#f6dfa4"
            strokeWidth="1.8"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.9, 0.8, 0] }}
            transition={{ duration: dur(0.68), delay: dur(0.14), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
          {direct && (
            <motion.path
              d="M144 24 C132 86, 136 180, 150 258"
              fill="none"
              stroke="rgba(240,207,136,0.55)"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.9, 0.7, 0] }}
              transition={{ duration: dur(0.7), delay: dur(0.16), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            />
          )}
        </svg>
      </Anchor>

      {/* Blood droplets and gold motes */}
      <Sparks
        x={x}
        y={y}
        count={11}
        colors={['#c94a32', '#f0cf88', '#8a2016', '#ffe8b4']}
        glow="rgba(201,74,50,0.55)"
        distance={62}
        duration={0.68}
        delay={0.16}
        shape="ember"
        rise={20}
        seed={5}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Vael Ash-Taxer                                                      */
/* ------------------------------------------------------------------ */

export function VaelStrike({
  x,
  y,
  extraDamage,
}: {
  x: number
  y: number
  extraDamage: number
}) {
  const cinders = 16
  return (
    <>
      {/* Smoldering brand flash */}
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: [0, 0.95, 0.6, 0], scale: [0.5, 1.05, 1.24, 1.4] }}
          transition={{ duration: dur(1.15), times: [0, 0.22, 0.66, 1], ease: 'easeOut' }}
          className="h-[210px] w-[210px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,167,74,0.34) 0%, rgba(201,74,50,0.22) 38%, rgba(22,14,9,0.28) 56%, transparent 72%)',
          }}
        />
      </Anchor>

      {/* Ash smoke wisps */}
      {Array.from({ length: 5 }).map((_, i) => (
        <Anchor key={i} x={x + (i - 2) * 22} y={y - 8}>
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.5 }}
            animate={{ opacity: [0, 0.26, 0], y: [-14, -50, -88], scale: [0.5, 1.5, 2.05] }}
            transition={{ duration: dur(1.5), delay: i * 0.07, ease: 'easeOut' }}
            className="h-[56px] w-[56px] rounded-full blur-[2px]"
            style={{ background: 'radial-gradient(circle, rgba(124,116,106,0.62), transparent 70%)' }}
          />
        </Anchor>
      ))}

      {/* Burning brand sigil */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="220"
          height="220"
          viewBox="0 0 220 220"
          initial={{ opacity: 0, scale: 0.62, rotate: -14 }}
          animate={{
            opacity: [0, 1, 0.92, 0],
            scale: [0.62, 1, 1.04, 1.11],
            rotate: [-14, -3, 3, 6],
          }}
          transition={{ duration: dur(1.28), times: [0, 0.22, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 11px rgba(255,146,64,0.68))' }}
        >
          <circle
            cx="110"
            cy="110"
            r="80"
            fill="none"
            stroke="#f0b35c"
            strokeWidth="1.8"
            strokeDasharray="10 7"
          />
          <circle cx="110" cy="110" r="90" fill="none" stroke="rgba(255,152,72,0.26)" strokeWidth="1" />
          <motion.path
            d="M110 26 L172 110 L110 194 L48 110 Z"
            fill="rgba(30,15,8,0.24)"
            stroke="#ffd48a"
            strokeWidth="3.6"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.84, 1, 1], opacity: [0, 1, 0.9, 0] }}
            transition={{ duration: dur(1.05), delay: dur(0.04), times: [0, 0.28, 0.7, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M110 50 V170 M80 106 H140 M90 78 L128 138 M128 78 L90 138"
            fill="none"
            stroke="#ffb45e"
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 1, 0.85, 0] }}
            transition={{ duration: dur(1.02), delay: dur(0.1), times: [0, 0.3, 0.7, 1], ease: 'easeOut' }}
          />
          {[22, 88, 154, 220].map((deg) => (
            <path
              key={deg}
              d="M110 12 L116 26 L104 26 Z"
              fill="#ffcf86"
              opacity="0.8"
              transform={`rotate(${deg} 110 110)`}
            />
          ))}
        </motion.svg>
      </Anchor>

      {/* Cinder vortex */}
      {Array.from({ length: cinders }).map((_, i) => {
        const a = (i / cinders) * Math.PI * 2 + 0.2
        const r0 = 22 + (i % 3) * 9
        const r1 = 58 + ((i * 13) % 30)
        const r2 = r1 + 18
        const pts = [0, 0.35, 0.76, 1].map((_, k) => {
          if (k === 0) return { x: Math.cos(a) * r0, y: Math.sin(a) * r0 * 0.65 }
          if (k === 1)
            return {
              x: Math.cos(a + 0.55) * (r0 + (r1 - r0) * 0.7),
              y: Math.sin(a + 0.55) * (r0 + (r1 - r0) * 0.7) * 0.72 - 10,
            }
          if (k === 2) return { x: Math.cos(a + 1.2) * r2, y: Math.sin(a + 1.2) * r2 * 0.62 - 34 }
          return { x: Math.cos(a + 1.7) * (r2 + 12), y: Math.sin(a + 1.7) * (r2 + 8) * 0.55 - 62 }
        })
        const size = i % 4 === 0 ? 5 : 3.2
        return (
          <Anchor key={i} x={x} y={y}>
            <motion.span
              initial={{ x: pts[0].x, y: pts[0].y, opacity: 0, scale: 0.45 }}
              animate={{
                x: pts.map((p) => p.x),
                y: pts.map((p) => p.y),
                opacity: [0, 0.95, 0.72, 0],
                scale: [0.45, 1.12, 0.8, 0.2],
              }}
              transition={{
                duration: dur(1.08) + (i % 4) * 0.09,
                delay: dur(0.05) + (i % 5) * 0.03,
                times: [0, 0.32, 0.72, 1],
                ease: 'easeOut',
              }}
              className="block rounded-full"
              style={{
                width: size,
                height: size,
                background: i % 3 === 0 ? '#ffe0a3' : i % 3 === 1 ? '#ff9c45' : '#b6b0a4',
                boxShadow: `0 0 8px 2px ${
                  i % 3 === 2 ? 'rgba(170,160,146,0.35)' : 'rgba(255,140,60,0.48)'
                }`,
              }}
            />
          </Anchor>
        )
      })}

      {/* Ember slash */}
      <Anchor x={x} y={y}>
        <svg width="280" height="280" viewBox="0 0 280 280" className="overflow-visible">
          <motion.path
            d="M42 154 C90 64, 184 56, 240 118"
            fill="none"
            stroke="#ffb35e"
            strokeWidth="4.6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.86, 1, 1], opacity: [0, 1, 0.85, 0] }}
            transition={{ duration: dur(0.7), delay: dur(0.05), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            style={{ filter: 'drop-shadow(0 0 9px rgba(255,146,64,0.72))' }}
          />
          <motion.path
            d="M52 126 C110 64, 188 76, 232 154"
            fill="none"
            stroke="#ffe9c0"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.95, 0.8, 0] }}
            transition={{ duration: dur(0.68), delay: dur(0.09), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      <Sparks
        x={x}
        y={y}
        count={12}
        colors={['#ffe0a3', '#ff9c45', '#c94a32', '#d8d2c6']}
        glow="rgba(255,140,60,0.62)"
        distance={66}
        duration={0.6}
        delay={0.12}
        shape="ember"
        rise={-8}
        seed={7}
      />

      {/* Delayed Ash Brand rider (3 damage after the base blow) */}
      {extraDamage > 0 && (
        <>
          <Anchor x={x} y={y}>
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: [0, 0.92, 0], scale: [0.7, 1.06, 1.2] }}
              transition={{ duration: dur(0.62), delay: dur(0.54), ease: 'easeOut' }}
              className="h-[146px] w-[146px] rounded-full border-2 border-[#ffb65c]/80"
              style={{
                boxShadow: '0 0 26px rgba(255,146,64,0.55), inset 0 0 24px rgba(255,146,64,0.26)',
              }}
            />
          </Anchor>
          <Anchor x={x + 58} y={y + 12}>
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.6 }}
              animate={{ opacity: [0, 1, 1, 0], y: [10, -14, -34, -54], scale: [0.6, 1.18, 1.04, 0.96] }}
              transition={{ duration: dur(1.05), delay: dur(0.6), times: [0, 0.2, 0.7, 1], ease: 'easeOut' }}
              className="flex flex-col items-center whitespace-nowrap"
            >
              <span className="rounded-sm border border-[#ff9c4c]/70 bg-[#1d1108]/92 px-2 py-[2px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#ffd79a]">
                Ash Brand
              </span>
              <span
                className="mt-1 font-display text-[calc(2.5rem*var(--text-scale))] font-bold leading-none text-[#ffc27a]"
                style={{
                  textShadow:
                    '0 0 16px rgba(255,146,64,0.85), 0 3px 0 #1b0d05, 0 6px 12px rgba(0,0,0,0.9)',
                }}
              >
                −{extraDamage}
              </span>
            </motion.div>
          </Anchor>
          <Sparks
            x={x}
            y={y}
            count={8}
            colors={['#ffe0a3', '#ff9c45', '#c94a32']}
            glow="rgba(255,140,60,0.62)"
            distance={48}
            duration={0.55}
            delay={0.58}
            shape="ember"
            seed={11}
          />
        </>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Orin Salt-Bearer                                                    */
/* ------------------------------------------------------------------ */

export function OrinStrike({ x, y }: { x: number; y: number }) {
  return (
    <>
      {/* Salt ward dome flaring over the impact */}
      <Anchor x={x} y={y - 2}>
        <motion.div
          initial={{ opacity: 0, scale: 0.58 }}
          animate={{
            opacity: [0, 0.9, 0.55, 0],
            scale: [0.58, 1, 1.1, 1.22],
          }}
          transition={{ duration: dur(1.2), times: [0, 0.25, 0.68, 1], ease: 'easeOut' }}
          className="h-[214px] w-[180px] rounded-t-full rounded-b-[42px] border"
          style={{
            borderColor: 'rgba(232,241,236,0.65)',
            background:
              'linear-gradient(180deg, rgba(232,241,236,0.3), rgba(184,216,216,0.1) 46%, rgba(201,164,90,0.08) 100%)',
            boxShadow:
              '0 0 28px rgba(215,232,229,0.36), inset 0 0 32px rgba(222,238,234,0.28)',
          }}
        />
      </Anchor>

      {/* Salt rune ring with prism points */}
      <Anchor x={x} y={y}>
        <motion.svg
          width="240"
          height="240"
          viewBox="0 0 240 240"
          initial={{ opacity: 0, scale: 0.6, rotate: -18 }}
          animate={{
            opacity: [0, 0.95, 0.78, 0],
            scale: [0.6, 1, 1.06, 1.16],
            rotate: [-18, 2, 8, 14],
          }}
          transition={{ duration: dur(1.3), times: [0, 0.24, 0.68, 1], ease: 'easeOut' }}
          className="overflow-visible"
          style={{ filter: 'drop-shadow(0 0 10px rgba(222,238,234,0.55))' }}
        >
          <circle
            cx="120"
            cy="120"
            r="86"
            fill="none"
            stroke="#e9f1ec"
            strokeWidth="1.6"
            strokeDasharray="4 10"
          />
          <motion.circle
            cx="120"
            cy="120"
            r="66"
            fill="none"
            stroke="#d4c49a"
            strokeWidth="2.2"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.84, 1, 1], opacity: [0, 0.95, 0.8, 0] }}
            transition={{ duration: dur(1), delay: dur(0.05), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M120 24 L128 36 L120 48 L112 36 Z"
              fill="rgba(232,241,236,0.22)"
              stroke="#e7dcc0"
              strokeWidth="1.5"
              transform={`rotate(${deg} 120 120)`}
            />
          ))}
        </motion.svg>
      </Anchor>

      {/* Prism burst — diamond salt shards */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.26
        const dist = 64 + (i % 3) * 20
        const p = [0.55, 0.94, 1.04].map((f) => ({ x: Math.cos(a) * dist * f, y: Math.sin(a) * dist * f }))
        return (
          <Anchor key={i} x={x} y={y}>
            <motion.div
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.3, rotate: 0 }}
              animate={{
                x: [0, p[0].x, p[1].x, p[2].x],
                y: [0, p[0].y, p[1].y, p[2].y],
                opacity: [0, 1, 0.85, 0],
                scale: [0.3, 1.1, 0.95, 0.35],
                rotate: [0, (i * 30 + 80) % 360, (i * 30 + 130) % 360, (i * 30 + 180) % 360],
              }}
              transition={{
                duration: dur(0.9) + (i % 3) * 0.08,
                delay: dur(0.04) + (i % 4) * 0.025,
                times: [0, 0.3, 0.72, 1],
                ease: 'easeOut',
              }}
              style={{
                width: i % 3 === 0 ? 9 : 6,
                height: i % 3 === 0 ? 20 : 14,
                clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
                background:
                  i % 2
                    ? 'linear-gradient(135deg, #ffffff, #cfe1e0 55%, #8fa6aa)'
                    : 'linear-gradient(135deg, #f7efd7, #d4c49a 60%, #8d7746)',
                boxShadow: '0 0 9px rgba(226,240,236,0.62)',
              }}
            />
          </Anchor>
        )
      })}

      {/* Crystal lattice cut across the target */}
      <Anchor x={x} y={y}>
        <svg width="260" height="260" viewBox="0 0 260 260" className="overflow-visible">
          <motion.path
            d="M36 158 L130 32 L224 158 L130 226 Z"
            fill="rgba(232,241,236,0.06)"
            stroke="#edf3ef"
            strokeWidth="2.2"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.95, 0.85, 0] }}
            transition={{ duration: dur(0.76), delay: dur(0.06), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            style={{ filter: 'drop-shadow(0 0 8px rgba(222,238,234,0.6))' }}
          />
          <motion.path
            d="M74 152 L130 72 L186 152 L130 200 Z"
            fill="none"
            stroke="#d4c49a"
            strokeWidth="1.6"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.8, 1, 1], opacity: [0, 0.9, 0.8, 0] }}
            transition={{ duration: dur(0.74), delay: dur(0.1), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M76 114 L184 146"
            fill="none"
            stroke="#f8fbf8"
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.84, 1, 1], opacity: [0, 1, 0.85, 0] }}
            transition={{ duration: dur(0.62), delay: dur(0.1), times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
          />
          <motion.path
            d="M86 158 L178 102"
            fill="none"
            stroke="#d4c49a"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 0.82, 1, 1], opacity: [0, 0.95, 0.8, 0] }}
            transition={{ duration: dur(0.64), delay: dur(0.14), times: [0, 0.32, 0.72, 1], ease: 'easeOut' }}
          />
        </svg>
      </Anchor>

      {/* Falling salt grains */}
      {Array.from({ length: 14 }).map((_, i) => (
        <Anchor key={i} x={x + ((i * 37) % 124) - 62} y={y - 42 + (i % 5) * 10}>
          <motion.span
            initial={{ y: 0, opacity: 0, rotate: 0 }}
            animate={{ y: [0, 32, 78], opacity: [0, 0.92, 0], rotate: [0, 90 + ((i * 23) % 80), 170] }}
            transition={{ duration: dur(1.05) + (i % 3) * 0.12, delay: dur(0.08) + (i % 5) * 0.04, ease: 'easeIn' }}
            className="block"
            style={{
              width: i % 2 ? 4 : 3,
              height: i % 2 ? 4 : 3,
              background: i % 3 === 0 ? '#f5f1df' : '#d3e2e0',
              clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
              boxShadow: '0 0 5px rgba(239,247,243,0.6)',
            }}
          />
        </Anchor>
      ))}

      <Sparks
        x={x}
        y={y}
        count={11}
        colors={['#ffffff', '#e7f0ea', '#d4c49a', '#b8cfd0']}
        glow="rgba(230,242,238,0.62)"
        distance={62}
        duration={0.58}
        delay={0.1}
        shape="shard"
        seed={9}
      />
    </>
  )
}
