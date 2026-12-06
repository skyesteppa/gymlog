import { useState } from 'react'
import { Btn, cx } from '../components/ui'
import { anchorForWeek, phaseOf } from '../lib/cycle'
import { setSetting, type Settings } from '../lib/settings'
import { PlanWizard } from './PlanWizard'

export function Onboarding({ settings }: { settings: Settings }) {
  const [mode, setMode] = useState<'start' | 'wizard' | 'standard'>('start')
  const [week, setWeek] = useState(1)
  const phase = phaseOf(week)

  if (mode === 'wizard') return <PlanWizard settings={settings} firstRun onBack={() => setMode('start')} onDone={() => {}} />

  if (mode === 'start')
    return (
      <div className="pt-safe pb-safe flex min-h-full flex-col px-5">
        <h1 className="text-brand mt-6 text-5xl font-black">Welkom bij Gymlog 💪</h1>
        <p className="mt-2 text-lg text-mute">Je logboek, coach en trainingsmaatjes in één app. Eerst je schema:</p>
        <button
          type="button"
          onClick={() => setMode('wizard')}
          className="bg-brand shadow-glow mt-6 flex w-full flex-col rounded-3xl p-5 text-left text-white active:brightness-95"
        >
          <span className="text-2xl font-black">✨ Maak mijn schema</span>
          <span className="text-white/90">7 korte vragen: hoeveel dagen, je doel, waar je traint… Je krijgt meteen een voorstel.</span>
        </button>
        <button type="button" onClick={() => setMode('standard')} className="shadow-card mt-3 flex w-full flex-col rounded-3xl bg-card p-5 text-left active:bg-card2">
          <span className="text-xl font-black">Standaardschema</span>
          <span className="text-mute">5 dagen: Push, Pull, Legs, Upper en Lower. Al ingevuld met startgewichten.</span>
        </button>
        <p className="mt-4 text-sm text-mute">Je kan later altijd een ander schema kiezen bij Meer → Schema.</p>
      </div>
    )

  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col px-5">
      <button type="button" className="mt-4 self-start font-semibold text-acc" onClick={() => setMode('start')}>
        ‹ Terug
      </button>
      <h1 className="mt-2 text-4xl font-black">In welke week zit je?</h1>
      <p className="mt-2 text-lg text-mute">Het schema loopt in cycli van 8 weken. Nieuw? Begin in week 1.</p>

      <div className="mt-6 grid grid-cols-4 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => setWeek(w)}
            className={cx('h-16 rounded-2xl text-2xl font-black', w === week ? 'bg-brand shadow-glow text-white' : 'shadow-card bg-card text-ink')}
          >
            {w}
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-2xl bg-card p-4">
        <div className="text-xl font-bold">
          Week {week}: {phase.name}
        </div>
        <div className="text-mute">{phase.desc}</div>
      </div>
      <p className="mt-4 text-sm text-mute">
        Elke maandag schuift de week automatisch één op. Je kan dit later aanpassen bij Meer → Cyclus. Startgewichten zijn al ingevuld en
        aanpasbaar bij Meer → Oefeningen.
      </p>

      <div className="flex-1" />
      <Btn
        variant="primary"
        className="mb-4 h-16 text-xl"
        onClick={async () => {
          await setSetting('cycleAnchor', anchorForWeek(week))
          await setSetting('onboarded', true)
        }}
      >
        Start in week {week}
      </Btn>
    </div>
  )
}
