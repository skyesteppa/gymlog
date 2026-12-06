// Schema op maat: een paar vragen, daarna een voorstel dat je kan bekijken en overnemen.
import { useMemo, useState, type ReactNode } from 'react'
import { WorkoutTile } from '../components/Icons'
import { BackButton, Btn, cx, ScreenHeader, Toggle } from '../components/ui'
import { EXERCISES, MUSCLE_LABEL, MUSCLE_ORDER, type Joint } from '../data/exercises'
import { setProgram, type Workout } from '../data/program'
import { anchorForWeek } from '../lib/cycle'
import {
  DEFAULT_PROFILE,
  estimateMinutes,
  generatePlan,
  SPLIT_INFO,
  weeklySets,
  type Days,
  type Focus,
  type Gear,
  type Level,
  type Minutes,
  type PlanGoal,
  type PlanProfile,
} from '../lib/generator'
import { setSetting, switchProgram, type Settings } from '../lib/settings'
import { showToast } from '../lib/toast'

interface Option<T> {
  value: T
  label: string
  sub?: string
}

const DAYS: Option<Days>[] = [
  { value: 2, label: '2 dagen', sub: 'Druk leven? Twee keer je hele lichaam.' },
  { value: 3, label: '3 dagen', sub: 'Beste start: elke spier 3× per week.' },
  { value: 4, label: '4 dagen', sub: 'Bovenlichaam en benen apart, elk 2×.' },
  { value: 5, label: '5 dagen', sub: 'Push, pull, legs + upper en lower.' },
  { value: 6, label: '6 dagen', sub: 'Push, pull, legs × 2. Alleen als je goed herstelt.' },
]
const GOALS: Option<PlanGoal>[] = [
  { value: 'spiermassa', label: '💪 Spiermassa', sub: 'Groter en strakker worden. 6–15 herhalingen.' },
  { value: 'kracht', label: '🏋️ Kracht', sub: 'Zwaarder tillen op bankdrukken, squat en deadlift. 3–8 herhalingen.' },
  { value: 'fit', label: '❤️ Fit en gezond', sub: 'Algemeen sterker, meer energie. Iets lichter en korter.' },
]
const LEVELS: Option<Level>[] = [
  { value: 'beginner', label: 'Beginner', sub: 'Minder dan een jaar regelmatig trainen. Eenvoudigere oefeningen, iets meer reserve.' },
  { value: 'gevorderd', label: 'Gevorderd', sub: 'Meer dan een jaar regelmatig. Je kent de basisoefeningen.' },
]
const GEARS: Option<Gear>[] = [
  { value: 'gym', label: '🏢 Fitnesszaal', sub: 'Toestellen, kabels, stangen en dumbbells.' },
  { value: 'vrij', label: '🏋️ Vrije gewichten', sub: 'Stang, rek, bank, dumbbells en een optrekstang.' },
  { value: 'thuis', label: '🏠 Thuis', sub: 'Dumbbells, een bank en je eigen gewicht.' },
]
const MINUTES: Option<Minutes>[] = [
  { value: 45, label: '45 min', sub: 'Kort en krachtig, met supersets.' },
  { value: 60, label: '60 min', sub: 'De gulden middenweg.' },
  { value: 75, label: '75 min', sub: 'Ruim de tijd, meer oefeningen.' },
  { value: 90, label: '90 min', sub: 'Alles erop en eraan.' },
]
const JOINTS: { value: Joint; label: string }[] = [
  { value: 'knie', label: 'Knie' },
  { value: 'onderrug', label: 'Onderrug' },
  { value: 'schouder', label: 'Schouder' },
  { value: 'elleboog', label: 'Elleboog' },
  { value: 'pols', label: 'Pols' },
]
const FOCUS: Option<Focus>[] = [
  { value: 'geen', label: 'Alles evenveel' },
  { value: 'borst', label: 'Borst' },
  { value: 'rug', label: 'Rug' },
  { value: 'schouders', label: 'Schouders' },
  { value: 'armen', label: 'Armen' },
  { value: 'benen', label: 'Benen' },
  { value: 'billen', label: 'Billen' },
]

const STEPS = 7

function Choice<T extends string | number>({ options, value, onPick }: { options: Option<T>[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onPick(o.value)}
          className={cx(
            'flex min-h-16 w-full flex-col justify-center rounded-2xl px-4 py-3 text-left transition-colors',
            o.value === value ? 'bg-brand shadow-glow text-white' : 'shadow-card bg-card text-ink active:bg-card2',
          )}
        >
          <span className="text-lg font-black">{o.label}</span>
          {o.sub && <span className={cx('text-sm', o.value === value ? 'text-white/85' : 'text-mute')}>{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

function Question({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-3xl leading-tight font-black">{title}</h2>
      {sub && <p className="mt-1 text-mute">{sub}</p>}
      <div className="mt-5">{children}</div>
    </div>
  )
}

export function PlanPreview({ plan }: { plan: Workout[] }) {
  const sets = weeklySets(plan)
  const max = Math.max(20, ...Object.values(sets))
  return (
    <div className="flex flex-col gap-3">
      {plan.map((w) => (
        <div key={w.id} className="shadow-card rounded-3xl bg-card p-4">
          <div className="mb-2 flex items-center gap-3">
            <WorkoutTile id={w.id} kind={w.kind} color={w.color} size={40} radius={12} />
            <div className="flex-1">
              <div className="text-lg font-black">{w.name}</div>
              <div className="text-sm text-mute">
                {w.slots.length} oefeningen · ±{Math.round(estimateMinutes(w.slots) / 5) * 5} min
              </div>
            </div>
          </div>
          <ul className="flex flex-col gap-1">
            {w.slots.map((s) => (
              <li key={s.id} className="flex items-baseline gap-2 text-[15px]">
                <span className="w-6 shrink-0 text-xs font-bold text-acc">{s.ss ?? ''}</span>
                <span className="flex-1">{EXERCISES[s.ex]?.name ?? s.ex}</span>
                <span className="shrink-0 font-semibold text-mute tabular-nums">
                  {s.sets}×{s.reps[0]}–{s.reps[1]}
                  {s.unit === 'sec' ? 's' : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="shadow-card rounded-3xl bg-card p-4">
        <div className="text-lg font-black">Sets per spier per week</div>
        <p className="mb-3 text-sm text-mute">10–20 harde sets per week is ideaal voor groei. Hulpspieren tellen voor de helft.</p>
        <div className="flex flex-col gap-1.5">
          {MUSCLE_ORDER.filter((m) => sets[m]).map((m) => (
            <div key={m} className="flex items-center gap-2 text-sm">
              <span className="w-24 shrink-0 font-semibold">{MUSCLE_LABEL[m]}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-card2">
                <span className="bg-brand block h-full rounded-full" style={{ width: `${(Math.min(sets[m], max) / max) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right font-bold tabular-nums">{Math.round(sets[m])}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function PlanWizard({ settings, firstRun = false, onBack, onDone }: { settings: Settings; firstRun?: boolean; onBack: () => void; onDone: () => void }) {
  const [p, setP] = useState<PlanProfile>(settings.planProfile ?? { ...DEFAULT_PROFILE, joints: settings.joints ?? [] })
  const [step, setStep] = useState(0)
  const [restart, setRestart] = useState(true)
  const [busy, setBusy] = useState(false)
  const plan = useMemo(() => (step >= STEPS ? generatePlan(p) : []), [p, step])

  const set = <K extends keyof PlanProfile>(k: K, v: PlanProfile[K], next = true) => {
    setP((x) => ({ ...x, [k]: v }))
    if (next) window.setTimeout(() => setStep((s) => s + 1), 160)
  }

  const back = () => (step === 0 ? onBack() : setStep((s) => s - 1))

  const apply = async () => {
    setBusy(true)
    await switchProgram(settings, plan)
    setProgram(plan, [...settings.programArchive, ...(settings.program ?? [])])
    await setSetting('planProfile', p)
    await setSetting('joints', p.joints)
    if (restart || firstRun) await setSetting('cycleAnchor', anchorForWeek(1))
    if (firstRun) await setSetting('onboarded', true)
    showToast('Je nieuwe schema staat klaar 🎉')
    onDone()
  }

  let body: ReactNode
  if (step === 0)
    body = (
      <Question title="Hoeveel dagen per week wil je trainen?" sub="Kies wat je echt volhoudt. Regelmaat wint van een perfect schema.">
        <Choice options={DAYS} value={p.days} onPick={(v) => set('days', v)} />
      </Question>
    )
  else if (step === 1)
    body = (
      <Question title="Wat is je doel?">
        <Choice options={GOALS} value={p.goal} onPick={(v) => set('goal', v)} />
      </Question>
    )
  else if (step === 2)
    body = (
      <Question title="Hoe lang train je al?">
        <Choice options={LEVELS} value={p.level} onPick={(v) => set('level', v)} />
      </Question>
    )
  else if (step === 3)
    body = (
      <Question title="Waar train je?" sub="Zo kiezen we alleen oefeningen die je echt kan doen.">
        <Choice options={GEARS} value={p.gear} onPick={(v) => set('gear', v)} />
      </Question>
    )
  else if (step === 4)
    body = (
      <Question title="Hoeveel tijd heb je per training?" sub="Inclusief opwarmen.">
        <Choice options={MINUTES} value={p.minutes} onPick={(v) => set('minutes', v)} />
      </Question>
    )
  else if (step === 5)
    body = (
      <Question title="Heb je ergens last van?" sub="Optioneel. We kiezen dan oefeningen die die plek sparen, en bij wisselen tonen we de zachtste opties eerst.">
        <div className="grid grid-cols-2 gap-2">
          {JOINTS.map((j) => {
            const on = p.joints.includes(j.value)
            return (
              <button
                key={j.value}
                type="button"
                onClick={() => set('joints', on ? p.joints.filter((x) => x !== j.value) : [...p.joints, j.value], false)}
                className={cx('h-14 rounded-2xl text-lg font-bold', on ? 'bg-brand text-white' : 'shadow-card bg-card text-ink')}
              >
                {on ? '✓ ' : ''}
                {j.label}
              </button>
            )
          })}
        </div>
        <Btn variant="primary" className="mt-5 h-14 w-full text-lg" onClick={() => setStep(6)}>
          {p.joints.length ? 'Verder' : 'Nergens last van'}
        </Btn>
      </Question>
    )
  else if (step === 6)
    body = (
      <Question title="Wil je ergens extra op focussen?" sub="Die spiergroep krijgt een extra oefening en een set meer.">
        <Choice options={FOCUS} value={p.focus} onPick={(v) => set('focus', v)} />
      </Question>
    )
  else
    body = (
      <div>
        <div className="bg-brand shadow-glow rounded-3xl p-5 text-white">
          <div className="text-sm font-bold tracking-wider text-white/80 uppercase">Jouw schema</div>
          <div className="text-3xl font-black">{SPLIT_INFO[p.days].title}</div>
          <p className="mt-1 text-white/90">{SPLIT_INFO[p.days].why}</p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {[
            GOALS.find((g) => g.value === p.goal)!.label,
            LEVELS.find((g) => g.value === p.level)!.label,
            GEARS.find((g) => g.value === p.gear)!.label,
            `${p.minutes} min`,
            ...(p.joints.length ? [`spaart ${p.joints.join(', ')}`] : []),
            ...(p.focus !== 'geen' ? [`focus ${p.focus}`] : []),
          ].map((t) => (
            <span key={t} className="rounded-full bg-card2 px-3 py-1 font-semibold">
              {t}
            </span>
          ))}
        </div>
        <p className="mt-3 mb-3 text-sm text-mute">
          Het schema volgt de cyclus van 8 weken: rustig starten, opbouwen, zwaarder, en in week 8 een lichtere week. Hulpoefeningen wisselen in week 5
          naar een variant. Alles blijft aan te passen via Meer → Schema aanpassen.
        </p>
        <PlanPreview plan={plan} />
        {!firstRun && (
          <div className="mt-3">
            <Toggle checked={restart} onChange={setRestart} label="Opnieuw beginnen in week 1" sub="Aanbevolen bij een nieuw schema. Je historiek blijft bewaard." />
          </div>
        )}
        <Btn variant="primary" className="mt-4 h-16 w-full text-xl" disabled={busy} onClick={() => void apply()}>
          Gebruik dit schema
        </Btn>
        <Btn className="mt-2 h-12 w-full" onClick={() => setStep(0)}>
          Antwoorden aanpassen
        </Btn>
      </div>
    )

  return (
    <div className="pb-28">
      <ScreenHeader
        title={step >= STEPS ? 'Jouw voorstel' : 'Schema op maat'}
        sub={step >= STEPS ? undefined : `Vraag ${step + 1} van ${STEPS}`}
        left={<BackButton onClick={back} />}
      />
      {step < STEPS && (
        <div className="h-1.5 bg-card2">
          <div className="bg-brand h-full transition-all" style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
        </div>
      )}
      <div className="p-5">{body}</div>
    </div>
  )
}
