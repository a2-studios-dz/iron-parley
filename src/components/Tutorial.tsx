/**
 * Scripted three-strike tutorial: Direct Clash, Cross-Strike / Flank Cover and
 * the Exposed → Winded rhythm. Numbers come from the real shared engine.
 * Skippable, and replayable from the Field Manual.
 */

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { computeAttackPreview, createInitialState } from '@iron-parley/engine'
import { CHAMPION_DEFS, makeChampion } from '../data/champions'
import { useProfileStore } from '../store/profileStore'
import { useT } from '../i18n/useT'
import { soundEngine } from '../audio/soundEngine'
import { ChampionCard } from './ChampionCard'
import { CheckIcon, CloseIcon, FlameIcon, ShieldIcon, SwordsIcon, WindIcon } from './Icons'

const def = (id: string) => CHAMPION_DEFS.find((d) => d.id === id)!

export function Tutorial({ onClose }: { onClose: () => void }) {
  const t = useT()
  const dismissTutorial = useProfileStore((s) => s.dismissTutorial)
  const [step, setStep] = useState(0)
  const [struck, setStruck] = useState([false, false])
  const [phase, setPhase] = useState<'strike' | 'exposed' | 'winded'>('strike')

  const directState = useMemo(
    () =>
      createInitialState(
        [makeChampion(def('khorvath-chain-binder'), 2)],
        [makeChampion(def('sister-hollow-tooth'), 2)],
      ),
    [],
  )
  const direct = computeAttackPreview(directState, 2, 2)

  const crossState = useMemo(
    () =>
      createInitialState(
        [
          makeChampion(def('khorvath-chain-binder'), 0),
          makeChampion(def('ash-road-watchman'), 1),
          makeChampion(def('ossuary-hound'), 3),
        ],
        [makeChampion(def('sister-hollow-tooth'), 2)],
      ),
    [],
  )
  const cross = computeAttackPreview(crossState, 0, 2)

  const demoChamp = useMemo(() => {
    const base = makeChampion(def('khorvath-chain-binder'), 2)
    return {
      ...base,
      exposed: phase === 'exposed',
      winded: phase === 'winded',
    }
  }, [phase])

  const finish = () => {
    dismissTutorial()
    onClose()
  }

  const steps = [
    {
      kicker: t('tutorial.kicker1'),
      title: t('tutorial.title1'),
      body: t('tutorial.body1'),
      detail: `${directState.p1[0].atk} ATK + 1 Direct Clash = ${direct.damage}`,
      result: `Sister Hollow-Tooth: ${directState.p2[0].hp} → ${direct.targetHpAfter} HP`,
    },
    {
      kicker: t('tutorial.kicker2'),
      title: t('tutorial.title2'),
      body: t('tutorial.body2'),
      detail: `${crossState.p1[0].atk} ATK − 2 Flank Cover = ${cross.damage}`,
      result: `Sister Hollow-Tooth: ${crossState.p2[0].hp} → ${cross.targetHpAfter} HP`,
    },
    {
      kicker: t('tutorial.kicker3'),
      title: t('tutorial.title3'),
      body: t('tutorial.body3'),
      detail: t('tutorial.detail3'),
      result: '',
    },
  ]
  const current = steps[step]
  const isDone = step < 2 ? struck[step] : phase === 'winded'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      role="dialog"
      aria-modal="true"
      aria-label="Field Tutorial"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#03050a]/88 p-3 backdrop-blur-[3px]"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
        className="relative flex max-h-[calc(100vh-24px)] w-[min(780px,calc(100vw-24px))] flex-col overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#15130f_0%,#0c0d12_58%,#07080c_100%)] shadow-[0_30px_90px_rgba(0,0,0,0.9)]"
      >
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a45a]/80 to-transparent" />
        <span className="pointer-events-none absolute inset-[6px] rounded-sm border border-[#9a7d3a]/12" />

        <div className="relative z-10 flex items-center gap-3 border-b border-[#9a7d3a]/25 px-4 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#151209] text-[#e6cf8b]">
            <SwordsIcon size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-micro font-display uppercase tracking-[0.2em] text-[#8f8a7a]">
              {t('tutorial.step', { a: step + 1, b: 3 })}
            </p>
            <h2 className="m-heading truncate font-display font-bold uppercase tracking-[0.1em] text-[#f3ead2]">
              {current.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiBack')
              finish()
            }}
            className="m-micro flex min-h-[36px] items-center gap-1 rounded-sm border border-[#4b525d]/60 px-2 font-display font-bold uppercase tracking-[0.1em] text-[#9a98a6] hover:text-[#e6d9b0]"
          >
            {t('common.skip')} <CloseIcon size={10} />
          </button>
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3 iron-scroll">
          <p className="m-micro font-display font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
            {current.kicker}
          </p>
          <p className="m-body mt-1 max-w-[640px] text-[#d4d0da]">{current.body}</p>

          {step === 0 && (
            <div className="mt-3 flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-6">
                <div className="w-[92px]">
                  <ChampionCard champ={directState.p1[0]} owner="p1" width={92} selected />
                  <p className="m-micro mt-1 text-center text-[#8f8d9c]">Khorvath</p>
                </div>
                <span className="font-display text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.2em] text-[#c9a45a]">
                  vs
                </span>
                <div className="w-[92px]">
                  <ChampionCard
                    champ={directState.p2[0]}
                    owner="p2"
                    width={92}
                    previewDamage={struck[0] ? undefined : direct.damage}
                    previewLethal={direct.targetDies}
                  />
                  <p className="m-micro mt-1 text-center text-[#8f8d9c]">Sister Hollow-Tooth</p>
                </div>
              </div>
              <p className="m-label font-mono text-[#e6cf8b]">{current.detail}</p>
              {struck[0] ? (
                <p className="m-label flex items-center gap-1 text-[#9fd0a8]">
                  <CheckIcon size={13} /> {current.result}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('directClash')
                    setStruck([true, struck[1]])
                  }}
                  className="m-label mt-1 flex min-h-[44px] w-[220px] items-center justify-center gap-2 rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display font-bold uppercase tracking-[0.16em] text-[#1b1407]"
                >
                  <SwordsIcon size={14} /> {t('common.strike')}
                </button>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="mt-3 flex flex-col items-center gap-2">
              <div className="flex items-start justify-center gap-1.5">
                {crossState.p1.map((c) => (
                  <div key={c.id} className="w-[72px]">
                    <ChampionCard
                      champ={c}
                      owner="p1"
                      width={72}
                      selected={c.col === 0}
                    />
                  </div>
                ))}
                <span className="mt-8 px-1 font-display text-[calc(0.5625rem*var(--text-scale))] uppercase text-[#c9a45a]">
                  vs
                </span>
                <div className="w-[72px]">
                  <ChampionCard
                    champ={crossState.p2[0]}
                    owner="p2"
                    width={72}
                    previewDamage={struck[1] ? undefined : cross.damage}
                    previewLethal={cross.targetDies}
                  />
                </div>
              </div>
              <p className="m-label font-mono text-[#e6cf8b]">{current.detail}</p>
              {struck[1] ? (
                <p className="m-label flex items-center gap-1 text-[#9fd0a8]">
                  <CheckIcon size={13} /> {current.result}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('crossStrike')
                    setStruck([struck[0], true])
                  }}
                  className="m-label mt-1 flex min-h-[44px] w-[220px] items-center justify-center gap-2 rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display font-bold uppercase tracking-[0.16em] text-[#1b1407]"
                >
                  <SwordsIcon size={14} /> {t('common.strike')}
                </button>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="mt-3 flex flex-col items-center gap-2">
              <div className="w-[96px]">
                <ChampionCard champ={demoChamp} owner="p1" width={96} selected />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('directClash')
                    setPhase('exposed')
                  }}
                  className={`m-micro flex min-h-[40px] items-center gap-1 rounded-sm border px-2 font-display font-bold uppercase ${
                    phase === 'exposed'
                      ? 'border-[#c94a32]/70 bg-[#2a0d09] text-[#ffb59e]'
                      : 'border-[#333a46]/70 text-[#8f8d9c]'
                  }`}
                >
                  <FlameIcon size={11} /> {t('tutorial.afterStrike')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('turnStart')
                    setPhase('winded')
                  }}
                  className={`m-micro flex min-h-[40px] items-center gap-1 rounded-sm border px-2 font-display font-bold uppercase ${
                    phase === 'winded'
                      ? 'border-[#5b7fa6]/70 bg-[#0d1926] text-[#a9c8e8]'
                      : 'border-[#333a46]/70 text-[#8f8d9c]'
                  }`}
                >
                  <WindIcon size={11} /> {t('tutorial.nextTurn')}
                </button>
              </div>
              <p className="m-label text-[#c9c2b0]">
                {phase === 'strike'
                  ? t('tutorial.notStruck')
                  : phase === 'exposed'
                    ? t('tutorial.exposed')
                    : t('tutorial.winded')}
              </p>
            </div>
          )}
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 border-t border-[#9a7d3a]/25 px-4 py-2.5">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-[4px] w-8 rounded-[1px] ${
                  i === step ? 'bg-[#e6cf8b]' : i < step ? 'bg-[#9a7d3a]' : 'bg-[#242a33]'
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="m-label min-h-[40px] rounded-sm border border-[#4b525d]/60 px-4 font-display font-bold uppercase tracking-[0.12em] text-[#c9c2b0]"
              >
                {t('common.back')}
              </button>
            )}
            <button
              type="button"
              disabled={!isDone}
              onClick={() => {
                soundEngine.play('uiConfirm')
                if (step === 2) finish()
                else setStep(step + 1)
              }}
              className={`m-label min-h-[40px] rounded-sm px-5 font-display font-bold uppercase tracking-[0.14em] ${
                isDone
                  ? 'bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] text-[#1b1407]'
                  : 'cursor-not-allowed border border-[#333a46]/60 bg-[#12151b] text-[#5f626d]'
              }`}
            >
              {step === 2 ? t('common.finish') : t('common.next')}
            </button>
          </div>
        </div>

        {step === 2 && phase === 'strike' && (
          <span className="pointer-events-none absolute bottom-[62px] left-1/2 -translate-x-1/2">
            <ShieldIcon size={12} className="text-[#9a7d3a]/40" />
          </span>
        )}
      </motion.div>
    </motion.div>
  )
}
