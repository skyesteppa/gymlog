import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RestTimer } from './components/RestTimer'
import { cx } from './components/ui'
import { setProgram } from './data/program'
import { cloudReady, flushOutbox } from './lib/cloud'
import { Group } from './screens/Group'
import { useSettings } from './lib/settings'
import { unlockAudio } from './lib/sound'
import { applyTheme } from './lib/theme'
import { Body } from './screens/Body'
import { Charts, ExerciseDetail, type ExerciseRef } from './screens/Charts'
import { Home } from './screens/Home'
import { More } from './screens/More'
import { Onboarding } from './screens/Onboarding'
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

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
)

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Training', icon: icon(<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12" />) },
  { id: 'body', label: 'Lichaam', icon: icon(<><circle cx="12" cy="5" r="2.5" /><path d="M12 8v7m0 0-3 6m3-6 3 6M6 11l6-2 6 2" /></>) },
  { id: 'charts', label: 'Voortgang', icon: icon(<path d="M4 20V4M4 20h16M8 16l4-5 3 3 5-7" />) },
  { id: 'group', label: 'Groep', icon: icon(<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 2 6 5.5" /></>) },
  { id: 'more', label: 'Meer', icon: icon(<><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>) },
]

export default function App() {
  const settings = useSettings()
  const [tab, setTab] = useState<Tab>('home')
  const [route, setRoute] = useState<Route>({ name: 'tabs' })
  const backupRef = useRef<HTMLDivElement>(null)
  const [scrollToBackup, setScrollToBackup] = useState(false)

  // Je eigen schema (of het standaardschema) actief zetten vóór er iets getekend wordt
  if (settings) setProgram(settings.program)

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
  if (!settings.onboarded) return <Onboarding />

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
  } else if (route.name === 'program') {
    content = <ProgramEditor settings={settings} onBack={toTabs} />
  } else if (tab === 'home') {
    content = (
      <Home
        settings={settings}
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
    content = <Group settings={settings} />
  } else if (tab === 'charts') {
    content = <Charts onOpen={(ref) => setRoute({ name: 'exercise', ref })} onOpenSession={openSession} onReport={openReport} />
  } else {
    content = <More settings={settings} backupRef={backupRef} onEditProgram={() => setRoute({ name: 'program' })} />
  }

  return (
    <div className="mx-auto min-h-full max-w-xl">
      {content}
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
