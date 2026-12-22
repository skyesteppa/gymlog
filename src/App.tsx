import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChartLine, Dumbbell, Ellipsis, PersonStanding, Users } from 'lucide-react'
import { RestTimer } from './components/RestTimer'
import { ToastView } from './components/ToastView'
import { cx } from './components/ui'
import { setProgram } from './data/program'
import { registerCustom } from './data/exercises'
import { initRestPush, setRestPush } from './lib/restPush'
import { captureInvite, isIOS, isStandalone } from './lib/invite'
import { InviteInstall } from './screens/InviteInstall'

initRestPush()
const startInvite = captureInvite()
import { cloudReady, flushOutbox, pokeText, takePokes } from './lib/cloud'
import { showToast } from './lib/toast'
import { Group } from './screens/Group'
import { useSettings } from './lib/settings'
import { unlockAudio } from './lib/sound'
import { applyTheme } from './lib/theme'
import { Body } from './screens/Body'
import { Charts, ExerciseDetail, type ExerciseRef } from './screens/Charts'
import { Home } from './screens/Home'
import { More } from './screens/More'
import { Onboarding } from './screens/Onboarding'
import { PlanWizard } from './screens/PlanWizard'
import { StretchScreen } from './screens/Stretch'
import type { Routine } from './lib/stretch'
import { ProgramEditor } from './screens/ProgramEditor'
import { Report } from './screens/Report'
import { WorkoutScreen } from './screens/Workout'

type Tab = 'home' | 'body' | 'charts' | 'group' | 'more'
type Route =
  | { name: 'tabs' }
  | { name: 'workout'; id: number }
  | { name: 'exercise'; ref: ExerciseRef }
  | { name: 'report'; monday: string }
  | { name: 'program' }
  | { name: 'wizard' }
  | { name: 'stretch'; routine: Routine }

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Training', icon: <Dumbbell size={24} strokeWidth={2.2} /> },
  { id: 'body', label: 'Lichaam', icon: <PersonStanding size={24} strokeWidth={2.2} /> },
  { id: 'charts', label: 'Voortgang', icon: <ChartLine size={24} strokeWidth={2.2} /> },
  { id: 'group', label: 'Groep', icon: <Users size={24} strokeWidth={2.2} /> },
  { id: 'more', label: 'Meer', icon: <Ellipsis size={24} strokeWidth={2.2} /> },
]

export default function App() {
  const settings = useSettings()
  // Uitgenodigd en nog geen groep? Dan meteen naar Groep.
  const [tab, setTab] = useState<Tab>(startInvite ? 'group' : 'home')
  const [installHint, setInstallHint] = useState(!!startInvite && isIOS() && !isStandalone())
  const [route, setRoute] = useState<Route>({ name: 'tabs' })
  const backupRef = useRef<HTMLDivElement>(null)
  const [scrollToBackup, setScrollToBackup] = useState(false)

  // Je eigen schema (of het standaardschema) actief zetten vóór er iets getekend wordt
  if (settings) {
    registerCustom(settings.customExercises)
    setRestPush(settings.restPush)
    setProgram(settings.program, settings.programArchive)
  }

  // Thema toepassen; bij "auto" ook volgen als de iPhone wisselt
  const theme = settings?.theme
  useEffect(() => {
    if (!theme) return
    applyTheme(theme)
    if (theme !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const h = () => applyTheme('auto')
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [theme])

  // Gedeelde trainingen die wachtten op bereik: versturen bij opstarten en zodra er internet is
  useEffect(() => {
    if (!cloudReady) return
    void flushOutbox()
    const h = () => void flushOutbox()
    window.addEventListener('online', h)
    document.addEventListener('visibilitychange', h)
    return () => {
      window.removeEventListener('online', h)
      document.removeEventListener('visibilitychange', h)
    }
  }, [])

  // Aanmoedigingen en porren van je groep tonen (bij openen en elke 30 s)
  const groupId = settings?.groupId
  useEffect(() => {
    if (!cloudReady || !groupId) return
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      const pokes = await takePokes()
      pokes.forEach((p, i) => window.setTimeout(() => showToast(pokeText(p.kind, p.name), p.kind === 'cheer' ? 'gold' : 'info', 3500), i * 3700))
    }
    void check()
    const t = window.setInterval(() => void check(), 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', check)
    }
  }, [groupId])

  // Geluid vrijgeven bij de eerste tik (iOS-vereiste)
  useEffect(() => {
    const h = () => unlockAudio()
    window.addEventListener('pointerdown', h, { once: true })
    return () => window.removeEventListener('pointerdown', h)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route, tab])

  useEffect(() => {
    if (scrollToBackup && tab === 'more') {
      backupRef.current?.scrollIntoView({ behavior: 'smooth' })
      setScrollToBackup(false)
    }
  }, [scrollToBackup, tab])

  if (!settings) return <div className="pt-safe p-6 text-mute">Laden…</div>
  if (installHint && startInvite) return <InviteInstall invite={startInvite} onContinue={() => setInstallHint(false)} />
  if (!settings.onboarded) return <Onboarding settings={settings} />

  const toTabs = () => setRoute({ name: 'tabs' })
  const openSession = (id: number) => setRoute({ name: 'workout', id })
  const openReport = (monday: string) => setRoute({ name: 'report', monday })

  let content: ReactNode
  if (route.name === 'workout') {
    content = <WorkoutScreen key={route.id} id={route.id} settings={settings} onExit={toTabs} />
  } else if (route.name === 'exercise') {
    content = <ExerciseDetail refEx={route.ref} onBack={toTabs} />
  } else if (route.name === 'report') {
    content = <Report monday={route.monday} onBack={toTabs} />
  } else if (route.name === 'stretch') {
    content = <StretchScreen routine={route.routine} settings={settings} onBack={toTabs} />
  } else if (route.name === 'wizard') {
    content = <PlanWizard settings={settings} onBack={toTabs} onDone={toTabs} />
  } else if (route.name === 'program') {
    content = <ProgramEditor settings={settings} onBack={toTabs} onNewPlan={() => setRoute({ name: 'wizard' })} />
  } else if (tab === 'home') {
    content = (
      <Home
        settings={settings}
        onStretch={(routine) => setRoute({ name: 'stretch', routine })}
        onOpen={openSession}
        onReport={openReport}
        onGoBackup={() => {
          setTab('more')
          setScrollToBackup(true)
        }}
      />
    )
  } else if (tab === 'body') {
    content = <Body settings={settings} />
  } else if (tab === 'group') {
    content = <Group settings={settings} onOpenSession={openSession} />
  } else if (tab === 'charts') {
    content = <Charts settings={settings} onOpen={(ref) => setRoute({ name: 'exercise', ref })} onOpenSession={openSession} onReport={openReport} />
  } else {
    content = <More settings={settings} backupRef={backupRef} onEditProgram={() => setRoute({ name: 'program' })} onNewPlan={() => setRoute({ name: 'wizard' })} />
  }

  return (
    <div className="mx-auto min-h-full max-w-xl">
      {content}
      <ToastView />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl">
        <div className="pointer-events-auto">
          <RestTimer sound={settings.sound} />
        </div>
        {route.name === 'tabs' ? (
          <nav className="pointer-events-auto pb-safe grid grid-cols-5 border-t border-line bg-card/95 backdrop-blur">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cx('flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold', tab === t.id ? 'text-acc' : 'text-mute')}
              >
                <span className={cx('flex h-9 w-12 items-center justify-center rounded-2xl transition-colors', tab === t.id && 'bg-acc/12')}>{t.icon}</span>
                {t.label}
              </button>
            ))}
          </nav>
        ) : (
          <div className="pb-safe" />
        )}
      </div>
    </div>
  )
}
