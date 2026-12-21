/**
 * Cloud Save panel: guest session, register / sign in, sync and sign out.
 * Purely additive — local play never depends on it.
 */

import { useState } from 'react'
import { useCloudStore } from '../store/cloudStore'

const micro = 'text-[calc(0.6875rem*var(--text-scale))]'
const tiny = 'text-[calc(0.625rem*var(--text-scale))]'

export function CloudSavePanel() {
  const status = useCloudStore((s) => s.status)
  const account = useCloudStore((s) => s.account)
  const lastSync = useCloudStore((s) => s.lastSync)
  const message = useCloudStore((s) => s.message)
  const retry = useCloudStore((s) => s.retry)
  const sync = useCloudStore((s) => s.sync)
  const signIn = useCloudStore((s) => s.signIn)
  const signOut = useCloudStore((s) => s.signOut)

  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy || !username.trim() || password.length < 8) return
    setBusy(true)
    const ok = await signIn(mode, username, password)
    setBusy(false)
    if (ok) {
      setUsername('')
      setPassword('')
    }
  }

  const label =
    status === 'connecting'
      ? 'Linking…'
      : status === 'online'
        ? account?.kind === 'registered'
          ? 'Cloud · registered'
          : 'Cloud · guest'
        : status === 'offline'
          ? 'Offline · local save'
          : 'Local save'

  return (
    <div className="rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/60 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#c9a45a]">
          Cloud Save
        </span>
        <span
          className={`flex items-center gap-1.5 uppercase tracking-[0.08em] ${tiny} ${
            status === 'online'
              ? 'text-[#9fd0a8]'
              : status === 'offline'
                ? 'text-[#e0a292]'
                : 'text-[#8f8d9c]'
          }`}
        >
          <span
            className={`h-[5px] w-[5px] rounded-full ${
              status === 'online'
                ? 'bg-[#7fc18b] shadow-[0_0_5px_rgba(127,193,139,0.7)]'
                : status === 'offline'
                  ? 'bg-[#c94a32]'
                  : 'bg-[#9a7d3a]'
            }`}
          />
          {label}
        </span>
      </div>

      <p className={`mt-1 leading-snug text-[#8f8d9c] ${micro}`}>{message}</p>

      {account ? (
        <>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className={`min-w-0 truncate font-mono text-[#d4c49a] ${micro}`}>
              {account.displayName}
              {account.publicId ? ` · ${account.publicId}` : ''}
            </span>
            <div className="flex shrink-0 gap-1.5">
              {status === 'online' && (
                <button
                  type="button"
                  onClick={() => void sync()}
                  className={`h-[24px] rounded-sm border border-[#9a7d3a]/40 px-2 font-display font-bold uppercase tracking-[0.1em] text-[#d4c49a] hover:border-[#c9a45a]/70 ${tiny}`}
                >
                  Sync
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className={`h-[24px] rounded-sm border border-[#333a46]/60 px-2 font-display font-bold uppercase tracking-[0.1em] text-[#8f8d9c] hover:text-[#e6d9b0] ${tiny}`}
              >
                Sign out
              </button>
            </div>
          </div>

          {account.kind === 'guest' && (
            <div className="mt-2">
              <div className="flex gap-1">
                {(['register', 'login'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`h-[22px] rounded-sm border px-2 font-display font-bold uppercase tracking-[0.1em] ${tiny} ${
                      mode === m
                        ? 'border-[#c9a45a]/70 bg-[#1d180d] text-[#f0dca0]'
                        : 'border-[#333a46]/60 text-[#8f8d9c]'
                    }`}
                  >
                    {m === 'register' ? 'Register' : 'Sign in'}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 flex gap-1.5">
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  autoComplete="username"
                  maxLength={24}
                  className={`h-[26px] min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-2 text-[#e9e2cf] placeholder:text-[#5f6470] ${micro}`}
                />
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void submit()
                  }}
                  placeholder="password"
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className={`h-[26px] w-[92px] rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-2 text-[#e9e2cf] placeholder:text-[#5f6470] ${micro}`}
                />
                <button
                  type="button"
                  disabled={busy || !username.trim() || password.length < 8}
                  onClick={() => void submit()}
                  className={`h-[26px] shrink-0 rounded-sm border px-2 font-display font-bold uppercase tracking-[0.08em] disabled:opacity-45 ${tiny} ${
                    mode === 'register'
                      ? 'border-[#c9a45a]/70 bg-[#2a2213] text-[#f0dca0]'
                      : 'border-[#9a7d3a]/50 bg-[#14110a] text-[#d4c49a]'
                  }`}
                >
                  {busy ? '…' : mode === 'register' ? 'Create' : 'Enter'}
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={() => void retry()}
          className={`mt-1.5 h-[24px] rounded-sm border border-[#9a7d3a]/40 px-2 font-display font-bold uppercase tracking-[0.1em] text-[#d4c49a] hover:border-[#c9a45a]/70 ${tiny}`}
        >
          Retry connection
        </button>
      )}

      {lastSync && (
        <p className="mt-1 font-mono text-[calc(0.5625rem*var(--text-scale))] text-[#5f6470]">
          Last sync {new Date(lastSync).toLocaleTimeString()}
        </p>
      )}
    </div>
  )
}
