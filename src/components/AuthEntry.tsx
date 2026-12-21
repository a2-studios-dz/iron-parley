/**
 * AuthEntry - the single, always-visible account entry.
 *
 * Signed out it shows a clear "Guest" state next to a big SIGN IN / SIGN UP
 * button; signed in it shows the username, the public name#1234 ID, a Friends
 * entry and a visible Sign out. The same component sits in the main-menu top
 * bar, the Duelling Table and the Settings cloud-save block.
 *
 * The account form (AuthForm) is shared with the launch AuthGate. Both are
 * rendered through a portal on document.body with fixed pixel sizing, so the
 * scaled game stage - and the on-screen keyboard shrinking the viewport -
 * can never shrink the panel while typing. When the keyboard opens the panel
 * keeps its size and the overlay scrolls instead.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useCloudStore } from '../store/cloudStore'
import { useGameStore } from '../store/gameStore'
import { usePvpStore } from '../store/pvpStore'
import { useT } from '../i18n/useT'
import { soundEngine } from '../audio/soundEngine'
import { CloseIcon, CrownIcon, SwordsIcon } from './Icons'

export type AuthMode = 'register' | 'login'

interface AuthEntryProps {
  variant?: 'bar' | 'banner'
  /** Friends shortcut; hide it on the friends screen itself. */
  showFriends?: boolean
  /** Extra line shown in the dialog when it opens (e.g. a friends prompt). */
  message?: string
}

export function AuthEntry({ variant = 'bar', showFriends = true, message }: AuthEntryProps) {
  const t = useT()
  const account = useCloudStore((s) => s.account)
  const status = useCloudStore((s) => s.status)
  const signOut = useCloudStore((s) => s.signOut)
  const [dialog, setDialog] = useState<null | 'account' | 'friends'>(null)

  const registered = account?.kind === 'registered'
  const name = account?.displayName ?? t('auth.guest')
  const publicId = account?.publicId

  const openFriends = () => {
    soundEngine.play('uiClick')
    if (!registered) {
      setDialog('friends')
      return
    }
    usePvpStore.getState().requestFriends()
    useGameStore.getState().setScreen('PVP')
  }

  const chip =
    'auth-chip flex min-w-0 items-center gap-2 rounded-sm border px-2.5 text-left'

  return (
    <>
      <div
        data-auth-entry={registered ? 'registered' : 'guest'}
        data-auth-status={status}
        className={
          variant === 'bar'
            ? 'menu-auth flex items-stretch gap-2'
            : 'flex flex-wrap items-stretch gap-2'
        }
      >
        {registered ? (
          <>
            <span
              className={`${chip} border-[#9a7d3a]/55 bg-[#0b0e14]/90 text-[#f0dca0]`}
              title={publicId ? `${name} · ${publicId}` : name}
            >
              <CrownIcon size={16} className="shrink-0 text-[#e6cf8b]" />
              <span className="min-w-0">
                <span className="block truncate font-display text-[calc(0.9375rem*var(--text-scale))] font-bold uppercase tracking-[0.08em]">
                  {name}
                </span>
                {publicId && (
                  <span
                    data-auth-public-id=""
                    className="block truncate font-mono text-[calc(0.8125rem*var(--text-scale))] tracking-[0.02em] text-[#b7a37a]"
                  >
                    {publicId}
                  </span>
                )}
              </span>
            </span>
            {showFriends && (
              <button
                type="button"
                onClick={openFriends}
                className="auth-action tap-primary flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border border-[#9a7d3a]/45 bg-[#0c0f14]/90 px-3 font-display text-[calc(0.875rem*var(--text-scale))] font-bold uppercase tracking-[0.12em] text-[#d4c49a] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8]"
              >
                <SwordsIcon size={13} /> {t('auth.friends')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.play('uiBack')
                void signOut()
              }}
              className="auth-action tap-primary flex items-center justify-center whitespace-nowrap rounded-sm border border-[#333a46]/70 bg-[#0c0f14]/90 px-3 font-display text-[calc(0.8125rem*var(--text-scale))] font-bold uppercase tracking-[0.12em] text-[#9a98a6] transition-colors hover:border-[#c94a32]/60 hover:text-[#e0a292]"
            >
              {t('auth.signOut')}
            </button>
          </>
        ) : (
          <>
            <span
              className={`${chip} border-[#333a46]/70 bg-[#0b0e14]/90 text-[#9a98a6]`}
            >
              <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-[#9a7d3a]" />
              <span className="whitespace-nowrap font-display text-[calc(0.8125rem*var(--text-scale))] font-bold uppercase tracking-[0.16em]">
                {t('auth.guest')}
              </span>
            </span>
            <button
              type="button"
              data-auth-primary=""
              onClick={() => {
                soundEngine.play('uiClick')
                setDialog('account')
              }}
              className="auth-action tap-primary flex items-center justify-center whitespace-nowrap rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] px-4 font-display text-[calc(1.25rem*var(--text-scale))] font-bold uppercase tracking-[0.1em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.55),0_0_18px_rgba(201,164,90,0.3)] transition-[filter] hover:brightness-110"
            >
              {t('auth.signInUp')}
            </button>
            {showFriends && (
              <button
                type="button"
                onClick={openFriends}
                className="auth-action tap-primary flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border border-[#9a7d3a]/45 bg-[#0c0f14]/90 px-3 font-display text-[calc(0.875rem*var(--text-scale))] font-bold uppercase tracking-[0.12em] text-[#d4c49a] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8]"
              >
                <SwordsIcon size={13} /> {t('auth.friends')}
              </button>
            )}
          </>
        )}
      </div>

      {dialog && (
        <AuthDialog
          hint={dialog === 'friends' ? t('auth.friendsNeedAccount') : (message ?? null)}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Shared form                                                         */
/* ------------------------------------------------------------------ */

interface AuthFormProps {
  initialMode?: AuthMode
  hint?: string | null
  /** Larger type for the launch gate; still fixed pixels, never scaled. */
  prominent?: boolean
  /** Focus the username field on mount. Off for the gate (no keyboard pop). */
  autoFocus?: boolean
  onSuccess?: () => void
  /** Extra secondary action rendered under the submit button. */
  footer?: ReactNode
}

export function AuthForm({
  initialMode = 'register',
  hint = null,
  prominent = false,
  autoFocus = true,
  onSuccess,
  footer,
}: AuthFormProps) {
  const t = useT()
  const signIn = useCloudStore((s) => s.signIn)
  const message = useCloudStore((s) => s.message)
  const status = useCloudStore((s) => s.status)
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const usernameRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (autoFocus) usernameRef.current?.focus()
  }, [autoFocus])

  const ready = username.trim().length >= 2 && password.length >= 8 && !busy

  const submit = async () => {
    if (!ready) return
    setBusy(true)
    const ok = await signIn(mode, username.trim(), password)
    setBusy(false)
    if (ok) {
      soundEngine.play('uiConfirm')
      onSuccess?.()
    } else {
      soundEngine.play('uiBack')
    }
  }

  const labelSize = prominent ? 'text-[13px]' : 'text-[calc(0.6875rem*var(--text-scale))]'
  const fieldSize = prominent ? 'text-[20px]' : 'text-[calc(1.125rem*var(--text-scale))]'
  const submitSize = prominent ? 'text-[18px]' : 'text-[calc(1rem*var(--text-scale))]'

  return (
    <>
      {hint && (
        <p className="mb-3 rounded-sm border border-[#9a7d3a]/35 bg-[#14110a]/80 px-3 py-2 text-[calc(0.8125rem*var(--text-scale))] leading-snug text-[#d4c49a]">
          {hint}
        </p>
      )}

      <div className="flex rounded-sm border border-[#9a7d3a]/30 bg-[#0a0c10]/80 p-[3px]">
        {(['register', 'login'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m)
              soundEngine.play('cardHover')
            }}
            className={`flex-1 rounded-[2px] px-3 font-display font-bold uppercase tracking-[0.16em] transition-colors ${
              prominent ? 'py-3 text-[16px]' : 'py-2 text-[calc(0.8125rem*var(--text-scale))]'
            } ${
              mode === m
                ? 'bg-gradient-to-b from-[#3a2f17] to-[#1d180d] text-[#f6e3a8] shadow-[inset_0_0_0_1px_rgba(201,164,90,0.5)]'
                : 'text-[#8f8d9c] hover:text-[#d4c49a]'
            }`}
          >
            {m === 'register' ? t('auth.registerTab') : t('auth.loginTab')}
          </button>
        ))}
      </div>

      <label
        htmlFor="auth-username"
        className={`mt-3 block font-display ${labelSize} font-bold uppercase tracking-[0.2em] text-[#c9a45a]`}
      >
        {t('auth.username')}
      </label>
      <input
        id="auth-username"
        ref={usernameRef}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder={t('auth.usernamePlaceholder')}
        autoComplete="username"
        autoCapitalize="none"
        maxLength={24}
        className={`auth-field mt-1 w-full rounded-sm border border-[#4b525d]/70 bg-[#080a0f] px-3 ${fieldSize} text-[#e9e2cf] placeholder:text-[#5f6470] focus:border-[#c9a45a]/80 focus:outline-none`}
      />
      <p className="mt-1 text-[calc(0.6875rem*var(--text-scale))] leading-snug text-[#7f8190]">
        {t('auth.usernameHint')}
      </p>

      <label
        htmlFor="auth-password"
        className={`mt-3 block font-display ${labelSize} font-bold uppercase tracking-[0.2em] text-[#c9a45a]`}
      >
        {t('auth.password')}
      </label>
      <input
        id="auth-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void submit()
        }}
        type="password"
        placeholder="••••••••"
        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        className={`auth-field mt-1 w-full rounded-sm border border-[#4b525d]/70 bg-[#080a0f] px-3 ${fieldSize} text-[#e9e2cf] placeholder:text-[#5f6470] focus:border-[#c9a45a]/80 focus:outline-none`}
      />
      <p className="mt-1 text-[calc(0.6875rem*var(--text-scale))] leading-snug text-[#7f8190]">
        {t('auth.passwordHint')}
      </p>

      <button
        type="button"
        disabled={!ready}
        onClick={() => void submit()}
        className={`auth-submit tap-primary mt-4 flex w-full items-center justify-center gap-2 rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] px-4 ${submitSize} font-display font-bold uppercase tracking-[0.18em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.55),0_0_18px_rgba(201,164,90,0.3)] transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45`}
      >
        {busy ? t('auth.busy') : mode === 'register' ? t('auth.create') : t('auth.enter')}
      </button>

      <p
        data-auth-message=""
        className="mt-2 min-h-[1.2em] text-center text-[calc(0.75rem*var(--text-scale))] leading-snug text-[#b6b2c0]"
      >
        {message}
      </p>

      {footer}

      <p className="mt-2 border-t border-[#333a46]/60 pt-2 text-[calc(0.6875rem*var(--text-scale))] leading-snug text-[#7f8190]">
        {status === 'offline' ? t('auth.offline') : t('auth.keptLocal')}
      </p>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

/** Fixed-pixel panel: readable at any stage scale and with the keyboard up. */
const PANEL =
  'auth-panel relative mx-auto my-auto flex w-[600px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#15181f_0%,#0b0d12_60%,#080a0e_100%)] shadow-[0_30px_90px_rgba(0,0,0,0.85)]'

export function AuthDialog({
  hint,
  onClose,
  initialMode = 'register',
}: {
  hint: string | null
  onClose: () => void
  initialMode?: AuthMode
}) {
  const t = useT()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      data-auth-overlay=""
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="auth-overlay fixed inset-0 z-[85] overflow-y-auto overscroll-contain bg-[#04060a]/86 backdrop-blur-[3px]"
    >
      <div className="flex min-h-full items-start justify-center p-2">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-dialog-title"
          data-auth-dialog=""
          className={PANEL}
          style={{ maxHeight: 'calc(100dvh - 16px)' }}
        >
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a45a]/70 to-transparent" />
          <div className="flex shrink-0 items-center gap-3 border-b border-[#9a7d3a]/25 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#151209] text-[#e6cf8b]">
              <CrownIcon size={18} />
            </span>
            <div className="min-w-0">
              <h2
                id="auth-dialog-title"
                className="font-display text-[calc(1.0625rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.18em] text-[#efe3c2]"
              >
                {t('auth.dialogTitle')}
              </h2>
              <p className="mt-1 font-display text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.2em] text-[#8f8d9c]">
                {t('auth.dialogSubtitle')}
              </p>
            </div>
            <button
              type="button"
              aria-label={t('auth.close')}
              onClick={onClose}
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#4b525d]/60 text-[#9a98a6] transition-colors hover:border-[#c9a45a]/80 hover:bg-[#1d1a12] hover:text-[#f0dca0]"
            >
              <CloseIcon size={14} />
            </button>
          </div>

          <div className="iron-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3.5 text-left">
            <AuthForm initialMode={initialMode} hint={hint} onSuccess={onClose} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
