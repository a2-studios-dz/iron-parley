/**
 * AudioControls — shared mixer (master / music / sfx + mute) used by both
 * the floating audio widget and the Settings modal. Subscribes to the audio
 * engine and persists through it.
 */

import { useEffect, useState } from 'react'
import { soundEngine, type AudioSettings } from '../audio/soundEngine'
import { SpeakerIcon } from './Icons'

const ROWS: Array<{ key: 'master' | 'music' | 'sfx'; label: string; hint: string }> = [
  { key: 'master', label: 'Master', hint: 'All output' },
  { key: 'music', label: 'Score', hint: 'Ambient & battle themes' },
  { key: 'sfx', label: 'Effects', hint: 'Clashes, bells, UI' },
]

export function AudioControls({ compact = false }: { compact?: boolean }) {
  const [settings, setSettings] = useState<AudioSettings>(() => soundEngine.settings)

  useEffect(() => soundEngine.subscribe(setSettings), [])

  const set = (key: 'master' | 'music' | 'sfx', v: number) => {
    if (key === 'master') soundEngine.setMaster(v)
    if (key === 'music') soundEngine.setMusic(v)
    if (key === 'sfx') soundEngine.setSfx(v)
  }

  return (
    <div className={compact ? 'flex flex-col gap-3' : 'flex flex-col gap-4'}>
      {ROWS.map((row) => {
        const value = settings[row.key]
        return (
          <label key={row.key} className="block select-none">
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#c9c6d1]">
                {row.label}
              </span>
              <span className="font-mono text-[calc(0.625rem*var(--text-scale))] text-[#9a7d3a]">{Math.round(value * 100)}%</span>
            </div>
            <div className="relative h-4">
              <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[#262b34]" />
              <div
                className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-gradient-to-r from-[#6b5528] to-[#d4c49a]"
                style={{ width: `${value * 100}%` }}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={value}
                aria-label={row.label}
                onChange={(e) => {
                  const v = parseFloat(e.target.value)
                  set(row.key, v)
                }}
                onPointerUp={() => {
                  if (row.key === 'sfx') soundEngine.play('cardSelect')
                }}
                className="brass-range absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent"
              />
            </div>
            {!compact && <p className="mt-0.5 text-[calc(0.625rem*var(--text-scale))] italic text-[#7f8190]">{row.hint}</p>}
          </label>
        )
      })}

      <button
        type="button"
        onClick={() => {
          soundEngine.toggleMute()
          soundEngine.play('uiClick')
        }}
        className="group flex w-full items-center justify-center gap-2 rounded-sm border border-[#9a7d3a]/40 bg-gradient-to-b from-[#1b1a17] to-[#101114] px-3 py-2 font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#d4c49a] transition-colors hover:border-[#d4c49a]/70 hover:text-[#f6e3a8]"
      >
        <SpeakerIcon size={14} muted={settings.muted} className="text-current" />
        {settings.muted ? 'Unmute Sound' : 'Mute Sound'}
      </button>
    </div>
  )
}
