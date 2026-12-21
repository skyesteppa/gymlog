// Stretchroutine voor thuis: eerst een overzicht met uitleg, daarna begeleid met een timer per oefening.
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Ring } from '../components/Icons'
import { BackButton, Btn, cx, ScreenHeader, Toggle } from '../components/ui'
import { AREA_LABEL, STRETCH_BY_ID, stretchImage, stretchSeconds, type Stretch } from '../data/stretches'
import { todayISO } from '../lib/dates'
import { setSetting, type Settings } from '../lib/settings'
import { chime, unlockAudio } from '../lib/sound'
import type { Routine } from '../lib/stretch'
import { buildRoutine, routineMinutes } from '../lib/stretch'
import { useWakeLock } from '../lib/wakelock'

interface Step {
  i: number
  kind: 'prep' | 'hold'
  side?: 'links' | 'rechts'
  sec: number
}

function buildSteps(list: Stretch[]): Step[] {
  const out: Step[] = []
  list.forEach((s, i) => {
    out.push({ i, kind: 'prep', sec: i === 0 ? 8 : 6 })
    if (s.perSide) {
      out.push({ i, kind: 'hold', side: 'links', sec: s.sec })
      out.push({ i, kind: 'prep', side: 'rechts', sec: 5 })
      out.push({ i, kind: 'hold', side: 'rechts', sec: s.sec })
    } else out.push({ i, kind: 'hold', sec: s.sec })
  })
  return out
}

function Demo({ s, big }: { s: Stretch; big?: boolean }) {
  const [f, setF] = useState<0 | 1>(0)
  useEffect(() => {
    setF(0)
    const t = window.setInterval(() => setF((x) => (x ? 0 : 1)), 1400)
    return () => window.clearInterval(t)
  }, [s.id])
  return (
    <div className={cx('relative w-full overflow-hidden bg-card2', big ? 'aspect-[3/2] rounded-3xl' : 'aspect-[3/2] rounded-xl')}>
      <img src={stretchImage(s, 0)} alt={`${s.name}: begin`} className="absolute inset-0 h-full w-full object-cover" />
      <img
        src={stretchImage(s, 1)}
        alt={`${s.name}: houding`}
        className={cx('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', f ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  )
}

function Details({ s }: { s: Stretch }) {
  return (
    <div className="flex flex-col gap-2 text-[15px]">
      <p>
        <b>Waarom:</b> {s.why}
      </p>
      <div>
        <b>Zo doe je het:</b>
        <ol className="mt-1 list-decimal pl-5">
          {s.how.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>
      </div>
      <p>
        <b>Je voelt:</b> {s.feel}
      </p>
      <p className="rounded-xl bg-warn/10 px-3 py-2 text-warn">
        <b>Let op:</b> {s.careful}
      </p>
    </div>
  )
}

export function StretchScreen({ routine: initial, settings, onBack }: { routine: Routine; settings: Settings; onBack: () => void }) {
  // De routine werd opgebouwd met de keuze van bij het openen; verandert die, dan opnieuw opbouwen
  const [builtStanding] = useState(settings.stretchStanding)
  const [standing, setStanding] = useState(settings.stretchStanding)
  const routine = useMemo(
    () => (standing === builtStanding ? initial : { ...initial, ids: buildRoutine(initial.muscles, initial.max, standing) }),
    [initial, standing, builtStanding],
  )
  const list = useMemo(() => routine.ids.map((id) => STRETCH_BY_ID[id]).filter(Boolean), [routine])
  const steps = useMemo(() => buildSteps(list), [list])
  const [phase, setPhase] = useState<'overview' | 'run' | 'done'>('overview')
  const [open, setOpen] = useState<string | null>(null)
  const [si, setSi] = useState(0)
  const [endAt, setEndAt] = useState(0)
  const [paused, setPaused] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const [showHow, setShowHow] = useState(false)
  const firedRef = useRef(-1)
  useWakeLock(phase === 'run')

  const step = steps[si]
  const cur = step ? list[step.i] : null
  const left = paused ?? Math.max(0, endAt - now)

  const go = (n: number) => {
    if (n >= steps.length) {
      setPhase('done')
      const log = [...new Set([...settings.stretchLog, todayISO()])].slice(-60)
      void setSetting('stretchLog', log)
      return
    }
    const k = Math.max(0, n)
    setSi(k)
    setPaused(null)
    setEndAt(Date.now() + steps[k].sec * 1000)
    setNow(Date.now())
    firedRef.current = -1
  }

  useEffect(() => {
    if (phase !== 'run' || paused != null) return
    const t = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(t)
  }, [phase, paused])

  // Stap voorbij → geluidje en door naar de volgende
  useEffect(() => {
    if (phase !== 'run' || paused != null || !step) return
    if (now >= endAt && firedRef.current !== si) {
      firedRef.current = si
      if (settings.sound) chime(step.kind === 'prep')
      go(si + 1)
    }
  })

  const start = () => {
    unlockAudio()
    setPhase('run')
    go(0)
  }

  // Volgende/vorige oefening (niet stap)
  const jump = (dir: 1 | -1) => {
    const target = (step?.i ?? 0) + dir
    if (target >= list.length) return go(steps.length)
    const idx = steps.findIndex((x) => x.i === Math.max(0, target))
    go(idx)
  }

  if (phase === 'overview')
    return (
      <div className="pb-32">
        <ScreenHeader title={routine.title} sub={`${list.length} stretches · ±${routineMinutes(routine.ids)} min · voor ${routine.focus}`} left={<BackButton onClick={onBack} />} />
        <div className="flex flex-col gap-3 p-4">
          <div className="rounded-3xl bg-info/10 p-4 text-[15px]">
            <b>Waarom stretchen?</b> Het maakt je soepeler, zodat je squats, deadlifts en drukoefeningen beter uitvoert, en het helpt je ontspannen.
            Eerlijk: tegen spierpijn helpt het weinig. Rustig wandelen voelt daarvoor vaak beter. Hou elke stretch rustig aan, adem door en ga nooit tot pijn.
          </div>
          <Toggle
            checked={standing}
            onChange={(v) => {
              setStanding(v)
              setOpen(null)
              void setSetting('stretchStanding', v)
            }}
            label="Alleen staand"
            sub="Geen mat nodig: handig in de gym, op kantoor of als je niet op de grond wil."
          />
          {list.map((s, i) => {
            const isOpen = open === s.id
            return (
              <div key={s.id} className="shadow-card overflow-hidden rounded-3xl bg-card">
                <button type="button" className="flex w-full items-center gap-3 p-3 text-left" onClick={() => setOpen(isOpen ? null : s.id)}>
                  <img src={stretchImage(s, 1)} alt="" className="h-14 w-20 shrink-0 rounded-xl bg-card2 object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-mute">
                      {i + 1}. {s.pos}
                    </span>
                    <span className="block leading-tight font-black">{s.name}</span>
                    <span className="block text-sm text-mute">
                      {s.dynamic ? `${s.sec} s bewegen` : `${s.sec} s aanhouden`}
                      {s.perSide ? ' per kant' : ''} · {s.areas.slice(0, 2).map((a) => AREA_LABEL[a]).join(', ')}
                    </span>
                  </span>
                  <ChevronDown size={20} className={cx('shrink-0 text-mute transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="px-3 pb-3">
                    <Demo s={s} />
                    <div className="mt-3">
                      <Details s={s} />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-xl bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 pt-6 pb-4">
          <Btn variant="primary" className="h-16 w-full text-xl" onClick={start}>
            <span className="flex items-center justify-center gap-2">
              <Play size={22} fill="currentColor" /> Start ({routineMinutes(routine.ids)} min)
            </span>
          </Btn>
        </div>
      </div>
    )

  if (phase === 'done' || !cur || !step)
    return (
      <div className="pt-safe flex min-h-full flex-col items-center justify-center px-6 pb-24 text-center">
        <div className="text-7xl">🧘</div>
        <h1 className="mt-4 text-3xl font-black">Klaar, goed bezig!</h1>
        <p className="mt-2 text-mute">
          {list.length} stretches voor {routine.focus}. Drink wat water, en een korte wandeling doet je spieren ook goed.
        </p>
        <Btn variant="primary" className="mt-8 h-14 w-full text-lg" onClick={onBack}>
          Terug naar start
        </Btn>
      </div>
    )

  const total = step.sec * 1000
  const secs = Math.ceil(left / 1000)
  const nextStretch = list[step.i + 1]
  const label = step.kind === 'prep' ? (step.side === 'rechts' ? 'Wissel van kant' : 'Maak je klaar') : step.side ? `${step.side === 'links' ? 'Linkerkant' : 'Rechterkant'}` : cur.dynamic ? 'Rustig bewegen' : 'Aanhouden'

  return (
    <div className="pt-safe flex min-h-full flex-col pb-8">
      <div className="flex items-center gap-2 px-4 pt-2">
        <button type="button" aria-label="Stoppen" className="flex h-11 w-11 items-center justify-center rounded-xl bg-card2" onClick={() => window.confirm('Stretchen stoppen?') && onBack()}>
          <X size={20} />
        </button>
        <div className="flex flex-1 gap-1">
          {list.map((s, i) => (
            <span key={s.id} className={cx('h-1.5 flex-1 rounded-full', i < step.i ? 'bg-acc' : i === step.i ? 'bg-acc/60' : 'bg-card2')} />
          ))}
        </div>
        <span className="w-12 text-right text-sm font-bold text-mute">
          {step.i + 1}/{list.length}
        </span>
      </div>

      <div className="px-4 pt-3">
        <Demo s={cur} big />
        <h1 className="mt-3 text-2xl leading-tight font-black">{cur.name}</h1>
        <p className="text-mute">{cur.feel}</p>
      </div>

      <div className="mt-4 flex flex-col items-center">
        <Ring value={total ? left / total : 0} size={150} stroke={12} color={step.kind === 'prep' ? 'var(--color-warn)' : 'var(--color-acc)'} track="var(--color-card2)">
          <span className="text-center leading-none">
            <span className="block text-5xl font-black tabular-nums">{secs}</span>
            <span className="mt-1 block text-xs font-bold text-mute uppercase">{label}</span>
          </span>
        </Ring>
        {step.kind === 'prep' && step.side !== 'rechts' && <p className="mt-2 px-6 text-center text-sm font-semibold">{cur.how[0]}</p>}
      </div>

      <div className="mt-5 flex items-center justify-center gap-3 px-4">
        <button type="button" aria-label="Vorige" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card2 disabled:opacity-40" disabled={step.i === 0} onClick={() => jump(-1)}>
          <ChevronLeft size={26} />
        </button>
        <button
          type="button"
          aria-label={paused != null ? 'Verder' : 'Pauze'}
          className="bg-brand shadow-glow flex h-16 w-24 items-center justify-center rounded-2xl text-white"
          onClick={() => {
            if (paused != null) {
              setEndAt(Date.now() + paused)
              setPaused(null)
              setNow(Date.now())
            } else setPaused(Math.max(0, endAt - Date.now()))
          }}
        >
          {paused != null ? <Play size={28} fill="currentColor" /> : <Pause size={28} fill="currentColor" />}
        </button>
        <button type="button" aria-label="Volgende" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card2" onClick={() => jump(1)}>
          <ChevronRight size={26} />
        </button>
      </div>
      <div className="mt-2 flex justify-center gap-2">
        <button
          type="button"
          className="h-10 rounded-xl px-4 text-sm font-bold text-acc active:bg-card2"
          onClick={() => (paused != null ? setPaused(paused + 15000) : setEndAt((e) => e + 15000))}
        >
          +15 s
        </button>
        <button type="button" className="h-10 rounded-xl px-4 text-sm font-bold text-acc active:bg-card2" onClick={() => setShowHow(!showHow)}>
          {showHow ? 'Verberg uitleg' : 'Hoe doe ik dit?'}
        </button>
      </div>
      {showHow && (
        <div className="mx-4 mt-2 rounded-3xl bg-card p-4">
          <Details s={cur} />
        </div>
      )}
      {nextStretch && (
        <div className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-card2 p-2">
          <img src={stretchImage(nextStretch, 1)} alt="" className="h-10 w-14 rounded-lg object-cover" />
          <span className="text-sm">
            <span className="block text-xs font-bold text-mute uppercase">Hierna</span>
            <span className="font-bold">{nextStretch.name}</span> · {stretchSeconds(nextStretch)} s
          </span>
        </div>
      )}
    </div>
  )
}
