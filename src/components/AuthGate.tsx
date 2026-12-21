/**
 * Launch gate: SIGN IN / SIGN UP comes first, before the menu.
 *
 * Shown only when this device has no registered session (see auth/gate.ts).
 * "Continue as guest" is a deliberately small secondary link; the guest
 * choice lives in sessionStorage so it cannot bypass the gate on a fresh
 * launch.
 *
 * The panel is fixed-pixel and lives in a body portal, outside the scaled
 * stage: an on-screen keyboard that shrinks the viewport scrolls the overlay
 * instead of shrinking the form.
 */

import { createPortal } from 'react-dom'
import { useT } from '../i18n/useT'
import { AuthForm } from './AuthEntry'
import { CrownIcon } from './Icons'

export function AuthGate({ onGuest }: { onGuest: () => void }) {
  const t = useT()
  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      data-auth-gate=""
      className="auth-overlay fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_50%_30%,#141a22_0%,#05070a_70%)]"
    >
      <div className="flex min-h-full items-start justify-center p-2">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-gate-title"
          data-auth-gate-panel=""
          className="auth-panel relative mx-auto my-auto flex w-[620px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#15181f_0%,#0b0d12_60%,#080a0e_100%)] shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
          style={{ maxHeight: 'calc(100dvh - 16px)' }}
        >
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a45a]/70 to-transparent" />

          <div className="flex shrink-0 items-center gap-3 border-b border-[#9a7d3a]/25 px-5 py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#151209] text-[#e6cf8b]">
              <CrownIcon size={22} />
            </span>
            <div className="min-w-0">
              <h2
                id="auth-gate-title"
                className="font-display text-[22px] font-bold uppercase leading-none tracking-[0.16em] text-[#efe3c2]"
              >
                {t('auth.gateTitle')}
              </h2>
              <p className="mt-1.5 font-display text-[11px] uppercase tracking-[0.2em] text-[#9a97a6]">
                {t('auth.gateSubtitle')}
              </p>
            </div>
          </div>

          <div className="iron-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4 text-left">
            <AuthForm
              initialMode="register"
              prominent
              autoFocus={false}
              footer={
                <button
                  type="button"
                  data-auth-guest-continue=""
                  onClick={onGuest}
                  className="mx-auto mt-3 block px-3 py-1 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#7f8190] underline decoration-[#9a7d3a]/40 underline-offset-4 transition-colors hover:text-[#d4c49a]"
                >
                  {t('auth.continueGuest')}
                </button>
              }
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
