/**
 * Icons — hand-drawn inline SVG sigils for Iron Parley.
 * Stroke/fill inherit `currentColor`; hover animations are driven by CSS
 * keyframes defined in index.css (group-hover triggers).
 */

import { useId, type ReactNode, type SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

/**
 * Shared engraved-metal treatment: a top-lit face gradient plus an edge
 * gradient, unique per icon instance so multiple icons never collide.
 */
function Metal({ children }: { children: (ids: { face: string; edge: string }) => ReactNode }) {
  const raw = useId().replace(/[:]/g, '')
  const face = `face-${raw}`
  const edge = `edge-${raw}`
  return (
    <>
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor="#fff4cf" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={edge} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.95" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {children({ face, edge })}
    </>
  )
}

function Svg({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export function CompassIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face, edge }) => (
          <>
            <circle cx="12" cy="12" r="9.1" fill={`url(#${face})`} fillOpacity="0.35" stroke={`url(#${edge})`} strokeWidth="1.3" />
            <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.7" strokeDasharray="0.7 1.8" />
            <circle cx="12" cy="12" r="5.6" stroke="currentColor" strokeOpacity="0.3" strokeWidth="0.5" />
            <path d="M12 2.7 V4 M12 20 V21.3 M2.7 12 H4 M20 12 H21.3 M5.4 5.4 L6.4 6.4 M17.6 17.6 L18.6 18.6 M18.6 5.4 L17.6 6.4 M6.4 17.6 L5.4 18.6" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1" />
            <g className="icon-spin-slow origin-center">
              <path d="M12 4.9 L13.9 10.1 L19.1 12 L13.9 13.9 L12 19.1 L10.1 13.9 L4.9 12 L10.1 10.1 Z" fill={`url(#${face})`} stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.6" />
              <path d="M12 4.9 L13.9 10.1 L12 12 L10.1 10.1 Z" fill="currentColor" fillOpacity="0.85" stroke="none" />
              <path d="M19.1 12 L13.9 13.9 L12 12 Z" fill="currentColor" fillOpacity="0.4" stroke="none" />
              <path d="M12 19.1 L10.1 13.9 L12 12 Z" fill="currentColor" fillOpacity="0.2" stroke="none" />
              <path d="M4.9 12 L10.1 10.1 L12 12 Z" fill="#fff4cf" fillOpacity="0.25" stroke="none" />
            </g>
            <circle cx="12" cy="12" r="1.55" fill="#0a0c10" stroke="currentColor" strokeWidth="0.8" />
            <circle cx="12" cy="12" r="0.55" fill="currentColor" stroke="none" />
            <path d="M5 8.4 A8.4 8.4 0 0 1 11.2 3.5" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function BannerIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M6.4 21.2 V3" strokeWidth="1.5" />
            <path d="M6.4 21.2 V3" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.5" />
            <circle cx="6.4" cy="2.6" r="1.15" fill="currentColor" stroke="none" />
            <path d="M4.4 20.7 H8.4" strokeOpacity="0.7" />
            <g className="icon-sway origin-left">
              <path d="M6.4 5.2 C9.6 3.4, 13 6.4, 19 5 C19.9 8.2, 19.9 11.4, 19 14.6 C13 16, 9.6 13, 6.4 14.6 Z" fill={`url(#${face})`} strokeWidth="1.1" />
              <path d="M6.4 5.2 C9.6 3.4, 13 6.4, 19 5" stroke="#fff4cf" strokeOpacity="0.45" strokeWidth="0.7" />
              <path d="M6.4 14.6 C9.6 13, 13 16, 19 14.6" />
              <path d="M10.2 7.5 L14.4 9.1 M10.2 11.1 L13.4 12.1" strokeOpacity="0.6" strokeWidth="0.6" />
              <circle cx="14.8" cy="9.8" r="1.7" fill="currentColor" fillOpacity="0.45" />
              <path d="M14.8 8.6 V11 M13.9 9.8 H15.7" stroke="#fff4cf" strokeOpacity="0.7" strokeWidth="0.6" />
              <path d="M19 5 L21.2 6.7 L19 8.4" strokeOpacity="0.55" />
              <path d="M16.5 14.2 L17.2 15.4 M13.4 15 L13.8 16.1" strokeOpacity="0.45" strokeWidth="0.6" />
            </g>
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function SwordsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <g className="icon-sword-l">
        <path d="M4.5 4 L9 4.6 L19.4 15 L16.6 17.8 L6.2 7.4 Z" fill="currentColor" fillOpacity="0.18" />
        <path d="M5.7 5.7 L8.5 6.3 L17.2 15.2" stroke="#fff4cf" strokeOpacity="0.42" strokeWidth="0.7" />
        <path d="M14.8 10.8 L17.6 8 M6 9.8 L8.6 12" strokeWidth="1.6" />
        <circle cx="18.5" cy="15.9" r="1.05" fill="currentColor" stroke="none" />
      </g>
      <g className="icon-sword-r">
        <path d="M19.5 4 L15 4.6 L4.6 15 L7.4 17.8 L17.8 7.4 Z" fill="currentColor" fillOpacity="0.18" />
        <path d="M18.3 5.7 L15.5 6.3 L6.8 15.2" stroke="#fff4cf" strokeOpacity="0.42" strokeWidth="0.7" />
        <path d="M9.2 10.8 L6.4 8 M18 9.8 L15.4 12" strokeWidth="1.6" />
        <circle cx="5.5" cy="15.9" r="1.05" fill="currentColor" stroke="none" />
      </g>
      <circle cx="12" cy="12" r="1.2" fill="#fff4cf" fillOpacity="0.85" className="icon-spark-pulse" />
    </Svg>
  )
}

export function BookIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M4.2 5.4 C6.8 4.4, 9.4 4.6, 12 6.2 C14.6 4.6, 17.2 4.4, 19.8 5.4 V18 C17.2 17, 14.6 17.2, 12 18.8 C9.4 17.2, 6.8 17, 4.2 18 Z" fill={`url(#${face})`} strokeWidth="1.1" />
            <path d="M12 6.2 V18.8" strokeWidth="1.1" />
            <path d="M4.2 5.4 V18 M19.8 5.4 V18" strokeOpacity="0.85" />
            <path d="M4.6 5.8 C7 5, 9.3 5.4, 11.6 6.8" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
            <path d="M4.2 8.3 H6.4 M4.2 11.3 H6.4 M4.2 14.3 H6.4 M17.6 8.3 H19.8 M17.6 11.3 H19.8 M17.6 14.3 H19.8" strokeOpacity="0.45" strokeWidth="0.6" />
            <g className="icon-page-l">
              <path d="M6.6 8.7 C8 8.5, 9.2 8.8, 10.2 9.5 M6.6 11.5 C8 11.3, 9.2 11.6, 10.2 12.3" strokeOpacity="0.7" strokeWidth="0.7" />
            </g>
            <g className="icon-page-r">
              <path d="M17.4 8.7 C16 8.5, 14.8 8.8, 13.8 9.5 M17.4 11.5 C16 11.3, 14.8 11.6, 13.8 12.3" strokeOpacity="0.7" strokeWidth="0.7" />
            </g>
            <circle cx="12" cy="13" r="1.05" fill="currentColor" stroke="none" opacity="0.75" />
            <path d="M16.6 18.2 V20.4" strokeOpacity="0.55" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function GearIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <g className="icon-gear-spin origin-center">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                <rect
                  key={angle}
                  x="10.7"
                  y="1.5"
                  width="2.6"
                  height="4.2"
                  rx="0.7"
                  fill={`url(#${face})`}
                  strokeWidth="0.8"
                  transform={`rotate(${angle} 12 12)`}
                />
              ))}
              <circle cx="12" cy="12" r="6.6" fill={`url(#${face})`} fillOpacity="0.5" strokeWidth="1.2" />
              <circle cx="12" cy="12" r="4.2" strokeWidth="0.9" strokeOpacity="0.85" />
              <circle cx="12" cy="12" r="2.4" strokeWidth="0.7" strokeOpacity="0.5" />
            </g>
            <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="12" cy="12" r="0.55" fill="#0a0c10" stroke="none" />
            <path d="M8 8.2 A5.8 5.8 0 0 1 11.6 6.4" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function DoorIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 21 H19 M6.4 21 V5.4 C6.4 4.2, 7.3 3.3, 8.5 3.3 H15.5 C16.7 3.3, 17.6 4.2, 17.6 5.4 V21" fill="currentColor" fillOpacity="0.1" />
      <path d="M9.4 21 V7.4 H14.6 V21" opacity="0.8" />
      <g className="icon-door-nudge">
        <circle cx="13.2" cy="13.2" r="0.9" fill="currentColor" stroke="none" />
      </g>
      <path d="M3 21 H21" />
    </Svg>
  )
}

export function SwordIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20.4 3.6 L14.6 3.9 L6.2 12.3 L8.3 14.4 L16.7 6 Z" fill="currentColor" fillOpacity="0.2" />
      <path d="M4.6 13.2 L10.8 19.4 M6.2 17.8 L3 21" />
      <path d="M14.6 3.9 L14.9 6.1 L18.1 9.3" opacity="0.7" />
    </Svg>
  )
}

export function ShieldIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2.8 L19.2 5.6 V11.4 C19.2 16, 16.2 19.6, 12 21.2 C7.8 19.6, 4.8 16, 4.8 11.4 V5.6 Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 6 V17.6" opacity="0.65" />
      <path d="M8.6 10.2 H15.4" opacity="0.65" />
    </Svg>
  )
}

export function FlameIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2.8 C13.4 6.2, 17.6 8.4, 17.6 13.6 C17.6 17.4, 15 20.4, 12 21.2 C9 20.4, 6.4 17.4, 6.4 13.6 C6.4 11, 7.6 9.2, 9.2 7.8 C9.4 9.6, 10.2 10.6, 11.2 11 C10.8 8.2, 11.2 5.2, 12 2.8 Z" fill="currentColor" fillOpacity="0.2" />
      <path d="M12 14 C13.1 15.4, 14.2 16.6, 14.2 18 C14.2 19.6, 13.2 20.6, 12 21 C10.8 20.6, 9.8 19.6, 9.8 18 C9.8 16.6, 10.9 15.4, 12 14 Z" fill="currentColor" />
    </Svg>
  )
}

export function WindIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 8.4 H14.2 C16.4 8.4, 17.2 6, 15.8 4.8 C14.7 3.9, 13 4.4, 12.6 5.6" />
      <path d="M3 12.4 H18 C20.2 12.4, 21 15, 19.5 16.1 C18.4 17, 16.8 16.4, 16.4 15.3" />
      <path d="M3 16.4 H11.6 C13.4 16.4, 14 18.4, 12.9 19.3 C12 20, 10.8 19.6, 10.4 18.7" opacity="0.8" />
    </Svg>
  )
}

export function CrownIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.6 8.2 L7.4 12 L12 4.6 L16.6 12 L20.4 8.2 L18.8 18 H5.2 Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M5.6 20.6 H18.4" />
      <circle cx="12" cy="14.6" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function BellIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.4 C8.4 3.4, 7 6.4, 7 9.6 C7 13.2, 5 15, 4 16.4 H20 C19 15, 17 13.2, 17 9.6 C17 6.4, 15.6 3.4, 12 3.4 Z" fill="currentColor" fillOpacity="0.16" className="icon-bell-ring origin-top" />
      <path d="M12 3.4 V2 M10.2 19.4 C10.6 20.6, 11.3 21.2, 12 21.2 C12.7 21.2, 13.4 20.6, 13.8 19.4" />
    </Svg>
  )
}

export function SkullIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3 C7.8 3, 5 6.2, 5 10.2 C5 12.6, 6.2 14.6, 8 15.8 V18.6 C8 19.8, 8.8 20.8, 9.8 20.8 H14.2 C15.2 20.8, 16 19.8, 16 18.6 V15.8 C17.8 14.6, 19 12.6, 19 10.2 C19 6.2, 16.2 3, 12 3 Z" fill="currentColor" fillOpacity="0.16" />
      <circle cx="9.4" cy="11" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="11" r="1.5" fill="currentColor" stroke="none" />
      <path d="M12 13.4 L10.8 15.4 H13.2 Z M10.6 18.8 V17.4 M12 18.8 V17.4 M13.4 18.8 V17.4" />
    </Svg>
  )
}

export function ScrollIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6.6 4.2 H18.2 V16.8 C18.2 18.5, 17 19.8, 15.4 19.8 H6 C4.6 19.8, 3.6 18.8, 3.6 17.4 C3.6 16.2, 4.6 15.5, 5.7 15.5 H6.6 Z" fill="currentColor" fillOpacity="0.13" />
      <path d="M6.6 4.2 C5.4 4.2, 4.4 5.1, 4.4 6.3 C4.4 7.5, 5.4 8.4, 6.6 8.4" />
      <path d="M18.2 16.8 C18.2 15.6, 17.2 14.9, 16 14.9" opacity="0.7" />
      <path d="M6.6 4.2 V15.5" opacity="0.6" />
      <path d="M9.2 8.8 H15.4 M9.2 11.6 H15.4 M9.2 14.4 H13.2" opacity="0.75" />
      <path d="M15.9 15.2 L14.6 17.6 L16.3 18.9 L18 17.3 Z" fill="currentColor" fillOpacity="0.4" />
      <circle cx="16.3" cy="17.2" r="0.8" fill="currentColor" stroke="none" opacity="0.8" />
    </Svg>
  )
}

export function LockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M8 10.6 V7.8 C8 5.4, 9.8 3.5, 12 3.5 C14.2 3.5, 16 5.4, 16 7.8 V10.6" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8.8 10.4 V7.9 C8.8 5.9, 10.2 4.3, 12 4.3" stroke="#fff4cf" strokeOpacity="0.5" strokeWidth="0.7" />
            <rect x="4.8" y="10.2" width="14.4" height="10.6" rx="2.2" fill={`url(#${face})`} stroke="currentColor" strokeWidth="1.3" />
            <rect x="6.1" y="11.5" width="11.8" height="8" rx="1.4" stroke="#000" strokeOpacity="0.25" strokeWidth="0.7" />
            <circle cx="12" cy="14.9" r="1.6" fill="#0a0c10" fillOpacity="0.8" />
            <path d="M12 15.8 V18.3" stroke="#0a0c10" strokeOpacity="0.8" strokeWidth="1.8" />
            <path d="M6.3 12.2 A13 13 0 0 1 10 11" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function CoinIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face, edge }) => (
          <>
            <circle cx="12" cy="12" r="8.8" fill={`url(#${face})`} stroke={`url(#${edge})`} strokeWidth="1.4" />
            <circle cx="12" cy="12" r="7.1" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.7" />
            <circle cx="12" cy="12" r="5.4" stroke="currentColor" strokeOpacity="0.3" strokeWidth="0.6" strokeDasharray="0.8 1.6" />
            <path d="M12 7.3 L14.3 12 L12 16.7 L9.7 12 Z" fill="currentColor" fillOpacity="0.8" />
            <path d="M12 7.3 L14.3 12 H9.7 Z" fill="#fff4cf" fillOpacity="0.35" />
            <path d="M5.4 8 A8.2 8.2 0 0 1 12 3.2" stroke="#fff4cf" strokeOpacity="0.55" strokeWidth="0.8" />
            <path d="M18.6 16 A8.2 8.2 0 0 1 12 20.8" stroke="#000" strokeOpacity="0.22" strokeWidth="0.8" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M7.2 4.6 L19.2 12 L7.2 19.4 Z" fill={`url(#${face})`} stroke="currentColor" strokeWidth="1.4" />
            <path d="M9.5 7.7 L16.3 12 L9.5 16.3 Z" fill="currentColor" fillOpacity="0.55" />
            <path d="M9.5 7.7 L16.3 12" stroke="#fff4cf" strokeOpacity="0.55" strokeWidth="0.7" />
            <path d="M4.4 7.6 V16.4" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.2" />
            <path d="M4.4 7.6 V16.4" stroke="#fff4cf" strokeOpacity="0.25" strokeWidth="0.5" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function OathIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <circle cx="12" cy="12" r="8.4" fill={`url(#${face})`} fillOpacity="0.4" strokeWidth="1.1" />
            <circle cx="12" cy="12" r="8.4" strokeDasharray="1.4 2.2" strokeOpacity="0.7" strokeWidth="0.8" />
            <circle cx="12" cy="12" r="6.1" strokeOpacity="0.45" strokeWidth="0.6" />
            <path d="M12 4.4 V19.6 M8.2 9.2 C10 10.4, 14 10.4, 15.8 9.2" strokeOpacity="0.65" strokeWidth="0.8" />
            <path d="M12 8.2 L13.6 11.2 L12 14.2 L10.4 11.2 Z" fill="currentColor" fillOpacity="0.55" />
            <circle cx="12" cy="11.2" r="1.1" fill="#fff4cf" fillOpacity="0.8" stroke="none" />
            <path d="M5.2 8.6 A8 8 0 0 1 10.4 4" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function RenownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M8.6 21 L12 16.6 L15.4 21 L12 19.4 Z" fill="currentColor" fillOpacity="0.35" stroke="none" />
            <path d="M12 2.8 L14.2 8.4 L20.2 9 L15.6 13 L17 19 L12 15.8 L7 19 L8.4 13 L3.8 9 L9.8 8.4 Z" fill={`url(#${face})`} strokeWidth="1" />
            <path d="M12 6.8 L13.2 10 L16.4 10.4 L14 12.8 L14.6 16 L12 14.4 L9.4 16 L10 12.8 L7.6 10.4 L10.8 10 Z" fill="#fff4cf" fillOpacity="0.28" stroke="none" />
            <path d="M12 2.8 L14.2 8.4" stroke="#fff4cf" strokeOpacity="0.5" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function HeartIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M12 20.4 C7.2 17, 3.8 13.8, 3.8 9.8 C3.8 6.9, 6 4.8, 8.7 4.8 C10.2 4.8, 11.4 5.5, 12 6.6 C12.6 5.5, 13.8 4.8, 15.3 4.8 C18 4.8, 20.2 6.9, 20.2 9.8 C20.2 13.8, 16.8 17, 12 20.4 Z" fill={`url(#${face})`} strokeWidth="1.1" />
            <path d="M7.2 7.4 C6.2 8.2, 5.7 9.2, 5.8 10.4" stroke="#fff4cf" strokeOpacity="0.5" strokeWidth="0.7" />
            <path d="M12 9 V16.2 M9.4 11.6 H14.6" strokeOpacity="0.6" strokeWidth="0.8" />
            <path d="M12 20.4 L12 16.8" strokeOpacity="0.4" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function GraveIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 20.4 V11 C7 7.2, 9.2 4.6, 12 4.6 C14.8 4.6, 17 7.2, 17 11 V20.4 Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M5.2 20.4 H18.8" />
      <path d="M12 8.2 V14.6 M9.4 10.8 H14.6" opacity="0.7" />
      <path d="M4.6 17.4 C6.4 16.2, 8.2 16.2, 9.4 17.2 M14.6 17.2 C15.8 16.2, 17.6 16.2, 19.4 17.4" opacity="0.45" />
    </Svg>
  )
}

export function ClashIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2.8 L14 10 M12 21.2 L10 14" />
      <path d="M12 6.4 L13.4 10.6 L12 12.4 L10.6 10.6 Z" fill="currentColor" fillOpacity="0.4" />
      <path d="M12 17.6 L13.4 13.4 L12 11.6 L10.6 13.4 Z" fill="currentColor" fillOpacity="0.4" />
      <path d="M6 12 H9 M15 12 H18" opacity="0.55" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M3.4 9.8 L6 12 L3.4 14.2 M20.6 9.8 L18 12 L20.6 14.2" opacity="0.45" />
    </Svg>
  )
}

export function CrossStrikeIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.4 4.4 L18.2 18.2" />
      <path d="M18.2 4.4 L4.4 18.2" opacity="0.35" strokeDasharray="2 2.4" />
      <path d="M4.4 4.4 L6.6 9.8 L9.8 6.6 Z" fill="currentColor" fillOpacity="0.4" />
      <path d="M13.8 9.4 C16 10, 17.4 11.6, 18 13.6" opacity="0.6" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function FlankCoverIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.4 L18 5.8 V11.4 C18 15.4, 15.6 18.6, 12 20.4 C8.4 18.6, 6 15.4, 6 11.4 V5.8 Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M12 6.4 V17.2 M9 9.4 H15" opacity="0.6" />
      <path d="M2.8 8.6 L5.4 11 L2.8 13.4 M21.2 8.6 L18.6 11 L21.2 13.4" opacity="0.65" />
    </Svg>
  )
}

export function RelicIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2.8 L17.2 8 L12 21.2 L6.8 8 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M6.8 8 H17.2 M12 2.8 L9.2 8 L12 21.2 L14.8 8 Z" opacity="0.65" />
      <circle cx="12" cy="8" r="1.3" fill="currentColor" stroke="none" />
      <path d="M4.4 6 H7.2 M16.8 6 H19.6" opacity="0.45" />
    </Svg>
  )
}

export function CheckIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.4 12.6 L9.6 17.8 L19.6 6.6" />
      <path d="M6.4 12.8 L9.6 16 L16.4 8.2" opacity="0.4" />
      <circle cx="12" cy="12" r="9.2" strokeDasharray="1.5 3" opacity="0.45" />
    </Svg>
  )
}

export function HelpIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity="0.08" />
      <path d="M9.2 9.2 C9.4 7.4, 10.6 6.4, 12 6.4 C13.8 6.4, 15 7.6, 15 9.2 C15 11, 13.4 11.6, 12.4 12.6 C12 13, 12 13.4, 12 14.2" />
      <circle cx="12" cy="17.4" r="1.1" fill="currentColor" stroke="none" />
      <path d="M3.6 12 H5 M19 12 H20.4" opacity="0.4" />
    </Svg>
  )
}

export function SoundOnIconLegacy(props: IconProps) {
  return <SpeakerIconLegacy {...props} />
}

export function SoundOffIconLegacy(props: IconProps) {
  return <SpeakerIconLegacy {...props} muted />
}

export function ClockIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity="0.1" />
      <path d="M12 6.6 V12 L15.8 14.2" />
      <path d="M12 3.4 V4.8 M20.6 12 H19.2 M12 20.6 V19.2 M3.4 12 H4.8" opacity="0.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function GemIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <Metal>
        {({ face, edge }) => (
          <>
            <path d="M7 3.4 H17 L21 9 L12 21 L3 9 Z" fill={`url(#${face})`} stroke={`url(#${edge})`} strokeWidth="1.3" />
            <path d="M7 3.4 L9 9 L12 21 L3 9 Z" fill="currentColor" fillOpacity="0.2" />
            <path d="M17 3.4 L15 9 L12 21 L21 9 Z" fill="#000" fillOpacity="0.18" />
            <path d="M3 9 H21" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.7" />
            <path d="M9 9 H15" stroke="#fff4cf" strokeOpacity="0.55" strokeWidth="0.7" />
            <path d="M9 9 L12 21 M15 9 L12 21" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.6" />
            <path d="M7.6 4.2 H11 L9.4 8.4 Z" fill="#fff4cf" fillOpacity="0.5" />
            <path d="M3.6 9.4 H7.4" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Svg>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M19 12 H5" strokeWidth="1.8" />
      <path d="M11 6 L5 12 L11 18" strokeWidth="1.8" />
      <path d="M19 10.8 H6.2" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
      <path d="M10.4 7.2 L6.4 11.2" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
    </Svg>
  )
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12 H19" strokeWidth="1.8" />
      <path d="M13 6 L19 12 L13 18" strokeWidth="1.8" />
      <path d="M5 10.8 H17.8" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
      <path d="M13.6 7.2 L17.6 11.2" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
    </Svg>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6 L18 18 M18 6 L6 18" strokeWidth="1.8" />
      <path d="M7 6.6 L17.4 17 M17 6.6 L6.6 17" stroke="#fff4cf" strokeOpacity="0.3" strokeWidth="0.6" />
      <circle cx="12" cy="12" r="1" fill="currentColor" fillOpacity="0.35" stroke="none" />
    </Svg>
  )
}

export function StarIcon({ filled = true, size = 14, ...rest }: IconProps & { filled?: boolean }) {
  const raw = useId().replace(/[:]/g, '')
  const face = `star-${raw}`
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...rest}>
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#fff4cf" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="currentColor" stopOpacity="0.7" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.6 L14.9 8.7 L21.6 9.6 L16.7 14.2 L17.9 20.9 L12 17.6 L6.1 20.9 L7.3 14.2 L2.4 9.6 L9.1 8.7 Z"
        fill={filled ? `url(#${face})` : 'none'}
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M12 6.4 L13.6 9.9 L17.4 10.4 L14.5 13 L15.2 16.8 L12 15 L8.8 16.8 L9.5 13 L6.6 10.4 L10.4 9.9 Z"
          fill="#fff4cf"
          fillOpacity="0.3"
        />
      )}
    </svg>
  )
}

export function ExpandIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <g className="icon-expand">
        <path d="M3.6 9 V3.6 H9" />
        <path d="M15 3.6 H20.4 V9" />
        <path d="M20.4 15 V20.4 H15" />
        <path d="M9 20.4 H3.6 V15" />
        <path d="M5.8 8 V5.8 H8 M16 5.8 H18.2 V8 M18.2 16 V18.2 H16 M8 18.2 H5.8 V16" opacity="0.6" />
      </g>
      <path d="M12 7.8 L16.2 12 L12 16.2 L7.8 12 Z" fill="currentColor" fillOpacity="0.18" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function SparkIconLegacy(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2.5 L13.8 9.2 L20.5 12 L13.8 14.8 L12 21.5 L10.2 14.8 L3.5 12 L10.2 9.2 Z" fill="currentColor" fillOpacity="0.25" />
    </Svg>
  )
}

/**
 * Animated equalizer bars for the audio widget. Pauses when muted.
 */
export function EqualizerIconLegacy({ playing, size = 16, className = '' }: { playing: boolean; size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-end justify-center ${className}`}
      style={{ width: size, height: size, gap: Math.max(1, size * 0.11) }}
      aria-hidden="true"
    >
      {[0.55, 1, 0.72, 0.9, 0.48].map((h, i) => (
        <span
          key={i}
          className={`eq-bar ${playing ? 'eq-bar-anim' : ''}`}
          style={{
            width: Math.max(1.5, size * 0.12),
            height: playing ? `${h * 100}%` : '18%',
            animationDelay: `${i * 0.11}s`,
            animationDuration: `${0.62 + (i % 3) * 0.16}s`,
          }}
        />
      ))}
    </span>
  )
}

export function SpeakerIconLegacy({ muted = false, ...props }: IconProps & { muted?: boolean }) {
  return (
    <Svg {...props}>
      <path d="M4 9.6 H7.4 L12 5.6 V18.4 L7.4 14.4 H4 Z" fill="currentColor" fillOpacity="0.18" />
      {muted ? (
        <path d="M15.6 9.4 L20 14.6 M20 9.4 L15.6 14.6" />
      ) : (
        <>
          <path d="M15.2 9.2 C16.4 10.4, 16.4 13.6, 15.2 14.8" className="icon-wave-1" />
          <path d="M17.8 7.2 C20 9.4, 20 14.6, 17.8 16.8" className="icon-wave-2" opacity="0.7" />
        </>
      )}
    </Svg>
  )
}

// Q17 premium redraws: the public names resolve to icons-pending.tsx.
export { SwordIcon, ShieldIcon, FlameIcon, WindIcon, CrownIcon, BellIcon, SkullIcon, ScrollIcon, DoorIcon, GraveIcon, ClashIcon, CrossStrikeIcon, FlankCoverIcon, RelicIcon, CheckIcon, HelpIcon, SoundOnIcon, SoundOffIcon, ClockIcon, ExpandIcon, SparkIcon, EqualizerIcon, SpeakerIcon } from './icons-pending'
