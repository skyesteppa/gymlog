import { useState } from 'react'
import { Btn, cx } from '../components/ui'
import { anchorForWeek, phaseOf } from '../lib/cycle'
import { setSetting } from '../lib/settings'

export function Onboarding() {
  const [week, setWeek] = useState(3)
  const phase = phaseOf(week)
  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col px-5">
      <h1 className="text-brand mt-6 text-5xl font-black">Welkom bij Gymlog 💪</h1>
      <p className="mt-2 text-lg text-mute">Je schema loopt in cycli van 8 weken. In welke week zit je nu?</p>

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
