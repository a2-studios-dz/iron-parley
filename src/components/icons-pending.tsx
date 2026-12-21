/**
 * Premium engraved-metal icons (Q17).
 * Each glyph is drawn once and wrapped in a shared top-lit metal gradient so
 * the whole set shares one stroke/fill language. Inline SVG only.
 */

import { useId, type ReactNode, type SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Frame({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

function Metal({ children }: { children: (ids: { face: string }) => ReactNode }) {
  const raw = useId().replace(/[:]/g, '')
  const face = `pm-${raw}`
  return (
    <>
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor="#fff4cf" stopOpacity="0.92" />
          <stop offset="0.42" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      {children({ face })}
    </>
  )
}

export function SwordIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M12 2.4 L14.2 5.6 V13.4 H9.8 V5.6 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M12 3.4 L13.2 5.8 V12.4" stroke="#fff4cf" strokeOpacity="0.45" strokeWidth="0.7" />
            <path d="M7.2 13.4 H16.8" strokeWidth="1.7" />
            <path d="M12 13.4 V18.6" strokeWidth="1.6" />
            <path d="M10.4 15.2 H13.6 M10.4 16.6 H13.6" strokeOpacity="0.5" strokeWidth="0.6" />
            <circle cx="12" cy="20" r="1.5" fill="currentColor" fillOpacity="0.55" />
            <path d="M8 13.8 H16" stroke="#fff4cf" strokeOpacity="0.3" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function ShieldIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M12 2.8 L19.8 5.7 V11.4 C19.8 16.5 16.5 19.9 12 21.5 C7.5 19.9 4.2 16.5 4.2 11.4 V5.7 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M12 4.6 L18 6.8 V11.4 C18 15.4 15.6 18 12 19.4" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
            <path d="M12 6.2 V18.4 M6.8 10.4 H17.2" strokeOpacity="0.4" strokeWidth="0.7" />
            <circle cx="12" cy="10.4" r="1.3" fill="currentColor" fillOpacity="0.7" />
            <circle cx="6.6" cy="6.4" r="0.7" fill="currentColor" stroke="none" />
            <circle cx="17.4" cy="6.4" r="0.7" fill="currentColor" stroke="none" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function FlameIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M12 2.4 C13.9 6 17.8 8.2 17.8 13.3 C17.8 17.5 15.1 20.6 12 20.6 C8.9 20.6 6.2 17.5 6.2 13.3 C6.2 10.4 7.8 8.6 9.4 6.2 C9.8 8.3 10.6 9.2 11.5 9.8 C11.7 6.8 11.8 4.5 12 2.4 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M12 8.6 C13.2 10.8 15 12 15 14.6 C15 16.8 13.7 18.4 12 18.4 C10.3 18.4 9 16.8 9 14.6 C9 12.8 10 11.6 10.8 10.4 C11 11.4 11.4 11.8 11.8 12.1 C11.9 10.8 11.9 9.7 12 8.6 Z" fill="#fff4cf" fillOpacity="0.28" stroke="none" />
            <path d="M9.4 18.6 C10 19.4 11 19.8 12 19.8" strokeOpacity="0.5" strokeWidth="0.7" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function WindIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.2 8.2 H14.4 C16.3 8.2 17.6 6.9 17.6 5.4 C17.6 3.9 16.3 2.8 14.8 2.8 C13.5 2.8 12.4 3.7 12.2 4.8" fill="none" strokeWidth="1.4" />
            <path d="M3.2 12.2 H18.2 C19.7 12.2 21 13.3 21 14.8 C21 16.3 19.7 17.4 18.2 17.4 C16.9 17.4 15.8 16.5 15.6 15.4" fill="none" strokeWidth="1.4" />
            <path d="M3.2 16.2 H9.8" fill="none" strokeWidth="1.4" />
            <path d="M4 7.4 H13.8" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
            <path d="M4 11.4 H17.4" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
            <circle cx="14.6" cy="5.4" r="0.7" fill={`url(#${face})`} stroke="none" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function CrownIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.4 9.4 L7 12.2 L12 5.2 L17 12.2 L20.6 9.4 V17.2 C20.6 18.3 19.7 19.2 18.6 19.2 H5.4 C4.3 19.2 3.4 18.3 3.4 17.2 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M3.8 17.6 H20.2" strokeWidth="1.2" />
            <path d="M5.2 16 H18.8" stroke="#fff4cf" strokeOpacity="0.3" strokeWidth="0.6" />
            <circle cx="3.4" cy="9.4" r="1" fill="currentColor" />
            <circle cx="12" cy="5.2" r="1.1" fill="currentColor" />
            <circle cx="20.6" cy="9.4" r="1" fill="currentColor" />
            <circle cx="12" cy="13.6" r="1.2" fill="#fff4cf" fillOpacity="0.55" />
            <circle cx="8" cy="15.2" r="0.8" fill="currentColor" fillOpacity="0.6" />
            <circle cx="16" cy="15.2" r="0.8" fill="currentColor" fillOpacity="0.6" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function BellIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <g className="icon-ring origin-top">
            <path d="M12 2.8 C8.5 2.8 6.2 5.5 6.2 9.1 V13.8 L4.4 16.6 H19.6 L17.8 13.8 V9.1 C17.8 5.5 15.5 2.8 12 2.8 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M12 4.2 C9.5 4.2 7.8 6.3 7.8 9.1 V14" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
            <path d="M5.6 15.4 H18.4" strokeOpacity="0.45" strokeWidth="0.7" />
            <path d="M12 2.8 V1.8" strokeWidth="1.2" />
            <circle cx="12" cy="19.2" r="1.6" fill="currentColor" fillOpacity="0.7" />
            <path d="M9.2 21.2 C10 21.8 11 22 12 22 C13 22 14 21.8 14.8 21.2" strokeOpacity="0.5" strokeWidth="0.7" />
          </g>
        )}
      </Metal>
    </Frame>
  )
}

export function SkullIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M12 2.8 C7.7 2.8 4.6 6 4.6 10.2 C4.6 12.6 5.6 14.3 7 15.5 V18.2 C7 19.4 7.9 20.2 9.1 20.2 H14.9 C16.1 20.2 17 19.4 17 18.2 V15.5 C18.4 14.3 19.4 12.6 19.4 10.2 C19.4 6 16.3 2.8 12 2.8 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M6.4 8.4 C7.2 6.2 9.2 4.4 11.6 4.2" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
            <ellipse cx="9.3" cy="10.2" rx="1.8" ry="2" fill="#0a0c10" fillOpacity="0.8" />
            <ellipse cx="14.7" cy="10.2" rx="1.8" ry="2" fill="#0a0c10" fillOpacity="0.8" />
            <path d="M12 12.4 L10.8 14.6 H13.2 Z" fill="#0a0c10" fillOpacity="0.6" />
            <path d="M9.6 17.2 V20.2 M12 17.2 V20.2 M14.4 17.2 V20.2" strokeOpacity="0.6" strokeWidth="0.8" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function ScrollIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            {/* parchment body between two rolled ends */}
            <path d="M6 6.6 H18 V17.4 H6 Z" fill={`url(#${face})`} fillOpacity="0.45" stroke="none" />
            {/* top roll */}
            <path d="M5.4 4.2 H18.2 C19.2 4.2 20 5 20 6 C20 7 19.2 7.8 18.2 7.8 H5.4 C4.4 7.8 3.6 7 3.6 6 C3.6 5 4.4 4.2 5.4 4.2 Z" fill={`url(#${face})`} strokeWidth="1.1" />
            <path d="M5.4 4.9 C4.9 4.9 4.5 5.3 4.5 5.9 C4.5 6.5 4.9 6.9 5.4 6.9" strokeWidth="0.8" strokeOpacity="0.7" />
            <path d="M6.4 5.4 H17.4" stroke="#fff4cf" strokeOpacity="0.45" strokeWidth="0.6" />
            {/* bottom roll */}
            <path d="M5.4 16.2 H18.2 C19.2 16.2 20 17 20 18 C20 19 19.2 19.8 18.2 19.8 H5.4 C4.4 19.8 3.6 19 3.6 18 C3.6 17 4.4 16.2 5.4 16.2 Z" fill={`url(#${face})`} strokeWidth="1.1" />
            <path d="M6.4 17.4 H17.4" stroke="#fff4cf" strokeOpacity="0.45" strokeWidth="0.6" />
            {/* sheet edges + text */}
            <path d="M7 7.8 V16.2 M18.6 7.8 V16.2" strokeWidth="0.8" strokeOpacity="0.6" />
            <path d="M9.2 10 H16 M9.2 12.4 H16 M9.2 14.6 H13.2" strokeOpacity="0.55" strokeWidth="0.7" />
            {/* wax seal + ribbon */}
            <path d="M14.6 13.6 L13.8 17 L15 16.2 L16.2 17 L15.4 13.6" fill="#7a2016" stroke="#c94a32" strokeWidth="0.7" />
            <circle cx="15" cy="12.8" r="2.1" fill="#8e2418" stroke="#e0765a" strokeWidth="0.9" />
            <circle cx="15" cy="12.8" r="1.1" fill="none" stroke="#f0c886" strokeOpacity="0.6" strokeWidth="0.5" />
            <path d="M14.2 12.2 A1.6 1.6 0 0 1 15.8 12" stroke="#ffd3c4" strokeOpacity="0.5" strokeWidth="0.5" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function DoorIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M5.4 20.8 V7 C5.4 4.8 7.2 3 9.4 3 H14.6 C16.8 3 18.6 4.8 18.6 7 V20.8" fill={`url(#${face})`} fillOpacity="0.65" strokeWidth="1.2" />
            <path d="M8.2 20.8 V8.2 C8.2 7 9.2 6 10.4 6 H13.6 C14.8 6 15.8 7 15.8 8.2 V20.8" strokeOpacity="0.7" strokeWidth="0.9" />
            <path d="M6.4 7.6 C6.6 5.8 8 4.4 9.8 4.2" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
            <circle cx="12" cy="12.6" r="1.2" fill="currentColor" stroke="none" />
            <path d="M12 13.8 V16.4" strokeWidth="1.4" />
            <path d="M5.8 10.2 H7.4 M5.8 15.2 H7.4" strokeOpacity="0.55" strokeWidth="0.8" />
            <path d="M4 20.8 H20" strokeWidth="1.2" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function GraveIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M6.6 20.6 V10.6 C6.6 7 9.1 4.4 12 4.4 C14.9 4.4 17.4 7 17.4 10.6 V20.6 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M8.2 20.2 V10.6 C8.2 8 10 6 12 6" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.7" />
            <path d="M12 8.2 V14 M9.1 11.1 H14.9" strokeWidth="1.3" />
            <path d="M5 20.6 H19" strokeWidth="1.2" />
            <path d="M4.4 20.6 C5 19 6 19 6.6 20.6 M17.4 20.6 C18 19 19 19 19.6 20.6" strokeOpacity="0.6" strokeWidth="0.8" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function ClashIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.4 3.8 L13.6 14" strokeWidth="1.6" />
            <path d="M12.2 12.6 L15.2 15.6 L14 17.2 L10.6 13.8 Z" fill={`url(#${face})`} strokeWidth="1" />
            <path d="M20.6 3.8 L10.4 14" strokeWidth="1.6" />
            <path d="M11.8 12.6 L8.8 15.6 L10 17.2 L13.4 13.8 Z" fill={`url(#${face})`} strokeWidth="1" />
            <path d="M12 8.4 L13.2 10.8 L15.6 12 L13.2 13.2 L12 15.6 L10.8 13.2 L8.4 12 L10.8 10.8 Z" fill="currentColor" fillOpacity="0.65" stroke="none" className="icon-spark-pulse" />
            <path d="M4.2 5.2 L6.2 4.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
            <path d="M19.8 5.2 L17.8 4.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.7" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function CrossStrikeIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.8 4.4 L18.6 16.6" strokeWidth="1.5" />
            <path d="M20.2 4.4 L5.4 16.6" strokeWidth="1.5" />
            <path d="M16.4 14.4 L19.4 16.8 L18.2 18.4 L15 15.8 Z" fill={`url(#${face})`} strokeWidth="0.9" />
            <path d="M7.6 14.4 L4.6 16.8 L5.8 18.4 L9 15.8 Z" fill={`url(#${face})`} strokeWidth="0.9" />
            <path d="M4.6 5.6 L6.4 4.8 M19.4 5.6 L17.6 4.8" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.7" />
            <circle cx="12" cy="11.4" r="2.2" strokeOpacity="0.55" strokeWidth="0.8" strokeDasharray="1 1.4" />
            <circle cx="12" cy="11.4" r="0.9" fill="currentColor" stroke="none" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function FlankCoverIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            {/* central mark */}
            <path d="M12 6.2 L15.6 7.6 V11.2 C15.6 13.5 14.1 15.3 12 16.3 C9.9 15.3 8.4 13.5 8.4 11.2 V7.6 Z" fill={`url(#${face})`} strokeWidth="1.1" />
            <path d="M12 7.8 L14.2 8.6 V11.2 C14.2 12.6 13.3 13.7 12 14.4" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
            <circle cx="12" cy="10.8" r="1.1" fill="currentColor" stroke="none" />
            {/* flank guards closing in */}
            <path d="M7 7.4 L4.2 9.2 V12.6 C4.2 14.6 5.2 16 7 16.9" strokeWidth="1.2" />
            <path d="M8.2 9.2 L6.2 10.6 L8.2 12" strokeWidth="1" strokeOpacity="0.8" />
            <path d="M17 7.4 L19.8 9.2 V12.6 C19.8 14.6 18.8 16 17 16.9" strokeWidth="1.2" />
            <path d="M15.8 9.2 L17.8 10.6 L15.8 12" strokeWidth="1" strokeOpacity="0.8" />
            <path d="M9.4 18.4 H14.6" strokeWidth="1" strokeOpacity="0.6" />
            <path d="M5 8.8 A11 11 0 0 0 5 15.6" stroke="#fff4cf" strokeOpacity="0.25" strokeWidth="0.5" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function RelicIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            {/* candle halo above the reliquary */}
            <path d="M12 2.2 V3.4 M8.4 3.4 L9.2 4.6 M15.6 3.4 L14.8 4.6" strokeOpacity="0.55" strokeWidth="0.7" />
            {/* peaked lid */}
            <path d="M4.8 12.4 L12 7.6 L19.2 12.4 Z" fill={`url(#${face})`} strokeWidth="1.1" />
            <path d="M6.6 11.8 L12 8.2 L17.4 11.8" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
            {/* casket body */}
            <path d="M5.2 12.4 H18.8 V18.2 C18.8 18.9 18.2 19.4 17.5 19.4 H6.5 C5.8 19.4 5.2 18.9 5.2 18.2 Z" fill={`url(#${face})`} fillOpacity="0.55" strokeWidth="1.1" />
            <path d="M6.6 12.4 V19.4 M17.4 12.4 V19.4" strokeWidth="0.8" strokeOpacity="0.7" />
            <path d="M7.2 13.6 H9.4 M14.6 13.6 H16.8" strokeOpacity="0.5" strokeWidth="0.6" />
            {/* bone-white gem window */}
            <path d="M12 12.2 L14.2 14.4 L12 17 L9.8 14.4 Z" fill="#e8e2cf" fillOpacity="0.85" stroke="#c9a45a" strokeWidth="0.7" />
            <path d="M12 12.2 L14.2 14.4 H9.8 Z" fill="#fff" fillOpacity="0.45" stroke="none" />
            <circle cx="12" cy="14.4" r="0.7" fill="#c94a32" fillOpacity="0.8" stroke="none" />
            {/* finial, feet, base */}
            <circle cx="12" cy="6.8" r="1" fill="currentColor" stroke="none" />
            <path d="M5.2 19.4 H8 M16 19.4 H18.8" strokeWidth="1" />
            <path d="M4.2 20.8 H19.8" strokeWidth="1.2" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="12" cy="12" r="9" strokeOpacity="0.45" strokeDasharray="1.4 2.6" strokeWidth="0.9" />
      <Metal>
        {({ face }) => (
          <>
            <path d="M6.8 12.4 L10.4 16 L17.6 8.2" strokeWidth="2.1" />
            <path d="M6.8 12.4 L10.4 16" stroke={`url(#${face})`} strokeWidth="2.1" />
            <path d="M7.8 11.6 L10.6 14.4" stroke="#fff4cf" strokeOpacity="0.45" strokeWidth="0.7" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function HelpIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <circle cx="12" cy="12" r="9.2" fill={`url(#${face})`} fillOpacity="0.4" strokeWidth="1.2" />
            <circle cx="12" cy="12" r="7.6" strokeWidth="0.7" strokeOpacity="0.5" />
            <circle cx="12" cy="12" r="8.5" strokeWidth="0.5" strokeDasharray="1 2.4" strokeOpacity="0.45" />
            {/* engraved question glyph */}
            <path d="M9.1 9.3 C9.1 7.6 10.3 6.4 12 6.4 C13.7 6.4 14.9 7.6 14.9 9.3 C14.9 10.9 13.9 11.6 12.6 12.4 C12.1 12.8 12 13.3 12 14.1" strokeWidth="1.8" />
            <path d="M9.8 9.1 C10 8.2 10.7 7.4 11.8 7.1" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
            <circle cx="12" cy="16.9" r="1.15" fill="currentColor" stroke="none" />
            {/* salt-crystal accent on the rim */}
            <path d="M18.9 15.2 L20.1 15.9 L19.7 17.3 L18.3 17.1 L17.8 15.8 Z" strokeWidth="0.7" strokeOpacity="0.85" />
            <path d="M19.2 16.1 L19.5 16.9" strokeWidth="0.5" strokeOpacity="0.6" />
            {/* bevel highlight and shadow */}
            <path d="M5.4 8.2 A8.6 8.6 0 0 1 10.8 3.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
            <path d="M18 17.6 A8.6 8.6 0 0 1 12.4 20.6" stroke="#000" strokeOpacity="0.25" strokeWidth="0.7" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function SoundOnIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.4 9.2 H6.8 L11.4 5.4 V18.6 L6.8 14.8 H3.4 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M14.2 9 C15.2 10 15.8 11 15.8 12 C15.8 13 15.2 14 14.2 15" strokeWidth="1.3" />
            <path d="M16.6 6.6 C18.4 8 19.4 10 19.4 12 C19.4 14 18.4 16 16.6 17.4" strokeWidth="1.3" />
            <path d="M4.2 10 H6.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function SoundOffIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.4 9.2 H6.8 L11.4 5.4 V18.6 L6.8 14.8 H3.4 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            <path d="M15 9.4 L20 15.4 M20 9.4 L15 15.4" strokeWidth="1.4" />
            <path d="M4.2 10 H6.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <circle cx="12" cy="12" r="9" fill={`url(#${face})`} fillOpacity="0.3" strokeWidth="1.3" />
            <circle cx="12" cy="12" r="7.1" strokeOpacity="0.45" strokeWidth="0.6" />
            <path d="M12 2.8 V4.4 M12 19.6 V21.2 M2.8 12 H4.4 M19.6 12 H21.2" strokeWidth="1" strokeOpacity="0.7" />
            <path d="M12 6.6 V12 L15.4 14.2" strokeWidth="1.6" />
            <path d="M11.2 7 V11.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
            <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
            <path d="M12 3.2 V1.8" strokeWidth="1.2" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function ExpandIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.6 8.4 V3.6 H8.4 M15.6 3.6 H20.4 V8.4 M20.4 15.6 V20.4 H15.6 M8.4 20.4 H3.6 V15.6" strokeWidth="1.5" />
            <rect x="8.6" y="8.6" width="6.8" height="6.8" fill={`url(#${face})`} fillOpacity="0.55" strokeWidth="1" />
            <path d="M4.6 7.4 V4.6 H7.4" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
            <path d="M16.6 4.6 H19.4 V7.4" stroke="#fff4cf" strokeOpacity="0.35" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function SparkIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M12 2.8 C12.8 8 14.6 9.8 19.8 10.6 C14.6 11.4 12.8 13.2 12 18.4 C11.2 13.2 9.4 11.4 4.2 10.6 C9.4 9.8 11.2 8 12 2.8 Z" fill={`url(#${face})`} strokeWidth="1" />
            <path d="M12 7.2 C12.4 9.4 13.2 10.2 15.4 10.6 C13.2 11 12.4 11.8 12 14 C11.6 11.8 10.8 11 8.6 10.6 C10.8 10.2 11.6 9.4 12 7.2 Z" fill="#fff4cf" fillOpacity="0.35" stroke="none" />
            <path d="M18.6 16.4 L19.2 18 L20.8 18.6 L19.2 19.2 L18.6 20.8 L18 19.2 L16.4 18.6 L18 18 Z" fill="currentColor" fillOpacity="0.6" stroke="none" className="icon-spark-pulse" />
            <path d="M5.2 15.4 L5.6 16.6 L6.8 17 L5.6 17.4 L5.2 18.6 L4.8 17.4 L3.6 17 L4.8 16.6 Z" fill="currentColor" fillOpacity="0.45" stroke="none" />
          </>
        )}
      </Metal>
    </Frame>
  )
}

export function EqualizerIcon({ playing = true, ...props }: IconProps & { playing?: boolean }) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <g className={playing ? 'eq-bars' : undefined} fill={`url(#${face})`} strokeWidth="0.6">
            <rect x="3.4" y="12" width="3" height="8" rx="1.2" className="eq-bar eq-bar-1" />
            <rect x="8.2" y="7" width="3" height="13" rx="1.2" className="eq-bar eq-bar-2" />
            <rect x="13" y="3.8" width="3" height="16.2" rx="1.2" className="eq-bar eq-bar-3" />
            <rect x="17.8" y="9.4" width="3" height="10.6" rx="1.2" className="eq-bar eq-bar-4" />
          </g>
        )}
      </Metal>
    </Frame>
  )
}

export function SpeakerIcon({ muted = false, ...props }: IconProps & { muted?: boolean }) {
  return (
    <Frame {...props}>
      <Metal>
        {({ face }) => (
          <>
            <path d="M3.4 9.2 H6.8 L11.4 5.4 V18.6 L6.8 14.8 H3.4 Z" fill={`url(#${face})`} strokeWidth="1.2" />
            {muted ? (
              <path d="M14.6 9.4 L19.4 15 M19.4 9.4 L14.6 15" strokeWidth="1.4" />
            ) : (
              <path d="M14 8.6 C15.4 9.6 16.2 10.7 16.2 12 C16.2 13.3 15.4 14.4 14 15.4" strokeWidth="1.3" />
            )}
            <path d="M4.2 10 H6.6" stroke="#fff4cf" strokeOpacity="0.4" strokeWidth="0.6" />
          </>
        )}
      </Metal>
    </Frame>
  )
}
