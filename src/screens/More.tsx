import { Moon, Pencil, Smartphone, Sparkles, Sun } from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Btn, Card, cx, HeroHeader, SectionTitle, Segmented, Sheet, Stepper, Toggle } from '../components/ui'
import { applyTheme } from '../lib/theme'
import { EQUIP_LABEL, EXERCISE_LIST, EXERCISES } from '../data/exercises'
import { anchorForWeek, cycleInfo } from '../lib/cycle'
import { todayISO } from '../lib/dates'
import { describeBackup, parseBackup, prepareBackupFile, restoreBackup, shareBackupFile } from '../lib/backup'
import { fmtNum } from '../lib/format'
import { GOAL_RATE, incrementFor, setSetting, type Goal, type Settings } from '../lib/settings'
import { beep, unlockAudio } from '../lib/sound'
import { CustomExerciseSheet } from '../components/CustomExerciseSheet'
import { RestPushToggle } from '../components/RestPushToggle'

const dateTimeFmt = new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function More({
  settings,
  backupRef,
  onEditProgram,
  onNewPlan,
}: {
  settings: Settings
  backupRef?: RefObject<HTMLDivElement | null>
  onEditProgram: () => void
  onNewPlan: () => void
}) {
  const info = cycleInfo(settings.cycleAnchor ?? todayISO())
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [editEx, setEditEx] = useState<string | null>(null)
  const [customFor, setCustomFor] = useState<string | null | undefined>(undefined)
  const [storage, setStorage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone)

  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => {
      if (e.usage != null) setStorage(`${fmtNum(Math.round((e.usage / 1024 / 1024) * 10) / 10)} MB gebruikt`)
    })
  }, [])

  const makeBackup = async () => {
    setBusy(true)
    setMsg(null)
    try {
      setFile(await prepareBackupFile())
    } catch (e) {
      setMsg(`Back-up maken mislukt: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const share = async () => {
    if (!file) return
    const ok = await shareBackupFile(file)
    if (ok) {
      await setSetting('lastBackup', Date.now())
      setMsg('Back-up bewaard. Tip: kies "Bewaar in Bestanden" en zet hem in iCloud Drive.')
      setFile(null)
    }
  }

  const importFile = async (f: File) => {
    setMsg(null)
    try {
      const data = parseBackup(await f.text())
      const when = dateTimeFmt.format(new Date(data.exportedAt))
      if (!window.confirm(`Back-up van ${when}\n${describeBackup(data)}\n\nDit VERVANGT alle huidige gegevens op deze iPhone. Doorgaan?`)) return
      setBusy(true)
      await restoreBackup(data)
      setMsg(`Back-up teruggezet: ${describeBackup(data)}.`)
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="pb-48">
      <HeroHeader title="Meer">
        <p className="mt-1 text-white/90">Stijl, schema, doelen en back-up.</p>
      </HeroHeader>
      <div className="px-4">

      <SectionTitle>Stijl</SectionTitle>
      <Segmented
        value={settings.theme}
        onChange={(v) => {
          applyTheme(v)
          void setSetting('theme', v)
        }}
        options={[
          { value: 'licht', label: <><Sun size={17} /> Licht</> },
          { value: 'donker', label: <><Moon size={17} /> Donker</> },
          { value: 'auto', label: <><Smartphone size={17} /> Auto</> },
        ]}
      />
      <p className="mt-1 px-1 text-sm text-mute">Auto volgt de instelling van je iPhone.</p>

      <SectionTitle>Schema</SectionTitle>
      <button type="button" onClick={onNewPlan} className="shadow-card mb-2 flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left active:bg-card2">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-acc/12 text-acc">
          <Sparkles size={24} />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-black">Nieuw schema op maat</span>
          <span className="block text-sm text-mute">
            {settings.planProfile
              ? `Nu: ${settings.planProfile.days} dagen · ${settings.planProfile.goal} · ${settings.planProfile.minutes} min`
              : 'Beantwoord 7 vragen en krijg een voorstel'}
          </span>
        </span>
        <span className="text-2xl text-mute">›</span>
      </button>
      <button type="button" onClick={onEditProgram} className="shadow-card flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left active:bg-card2">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-acc/12 text-acc">
          <Pencil size={22} />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-black">Schema aanpassen</span>
          <span className="block text-sm text-mute">
            {settings.program ? 'Je eigen versie is actief' : 'Oefeningen, sets, reps, rust en supersets'}
          </span>
        </span>
        <span className="text-2xl text-mute">›</span>
      </button>

      <SectionTitle>Doel lichaamsgewicht</SectionTitle>
      <Card>
        <Segmented
          value={settings.goal}
          onChange={(g: Goal) => {
            void setSetting('goal', g)
            void setSetting('rate', GOAL_RATE[g])
          }}
          options={[
            { value: 'opbouwen', label: 'Opbouwen' },
            { value: 'behouden', label: 'Behouden' },
            { value: 'afvallen', label: 'Afvallen' },
          ]}
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <div className="mb-1 text-sm text-mute">Min. % per week</div>
            <Stepper value={settings.rate[0]} step={0.05} min={-2} max={2} big={false} onChange={(v) => void setSetting('rate', [v ?? 0, Math.max(v ?? 0, settings.rate[1])])} />
          </div>
          <div>
            <div className="mb-1 text-sm text-mute">Max. % per week</div>
            <Stepper value={settings.rate[1]} step={0.05} min={-2} max={2} big={false} onChange={(v) => void setSetting('rate', [Math.min(settings.rate[0], v ?? 0), v ?? 0])} />
          </div>
        </div>
        <p className="mt-2 text-sm text-mute">
          Opbouwen: een gangbare richtlijn is +0,25 tot +0,5% van je lichaamsgewicht per week (bij 79 kg ongeveer +0,2 tot +0,4 kg). Zie je resultaat bij Lichaam → Gewicht.
        </p>
      </Card>

      {!standalone && (
        <Card className="mt-4 border border-info/40">
          <div className="font-bold text-info">Zet Gymlog op je beginscherm</div>
          <p className="mt-1 text-sm text-mute">
            In Safari: tik op de deelknop (vierkant met pijl omhoog) → "Zet op beginscherm". Dan opent de app zonder Safari-balk en werkt hij offline.
          </p>
        </Card>
      )}

      <SectionTitle>Cyclus</SectionTitle>
      <Card>
        <p className="mb-3 text-mute">
          Nu: cyclus {info.cycle}, week {info.week} ({info.phase.name}). Elke maandag schuift de week op; na week 8 start een nieuwe cyclus.
        </p>
        <div className="grid grid-cols-8 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
            <button
              key={w}
              type="button"
              className={cx('h-12 rounded-xl text-lg font-bold', w === info.week ? 'bg-acc text-acc-ink' : 'bg-card2 text-ink')}
              onClick={() => {
                if (w !== info.week && window.confirm(`Huidige week op ${w} zetten?`)) void setSetting('cycleAnchor', anchorForWeek(w))
              }}
            >
              {w}
            </button>
          ))}
        </div>
      </Card>

      <div ref={backupRef} />
      <SectionTitle>Back-up</SectionTitle>
      <Card>
        <p className="mb-3 text-mute">
          {settings.lastBackup ? `Laatste back-up: ${dateTimeFmt.format(new Date(settings.lastBackup))}.` : 'Nog geen back-up gemaakt.'} Je
          gegevens staan alleen op deze iPhone: maak geregeld een back-up.
        </p>
        {!file ? (
          <Btn variant="primary" className="w-full" disabled={busy} onClick={makeBackup}>
            {busy ? 'Bezig…' : 'Exporteer back-up'}
          </Btn>
        ) : (
          <Btn variant="primary" className="w-full" onClick={share}>
            Bewaar / deel bestand ({fmtNum(Math.round((file.size / 1024 / 1024) * 10) / 10)} MB)
          </Btn>
        )}
        <Btn className="mt-2 w-full" disabled={busy} onClick={() => fileInput.current?.click()}>
          Importeer back-up
        </Btn>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importFile(f)
          }}
        />
        {msg && <p className="mt-3 text-sm text-ink">{msg}</p>}
      </Card>

      <SectionTitle>Training</SectionTitle>
      <Card className="flex flex-col gap-1">
        <Toggle
          checked={settings.keepAwake}
          onChange={(v) => void setSetting('keepAwake', v)}
          label="Scherm aan houden"
          sub="Tijdens een training gaat het scherm niet op slot, zodat de timer kan piepen."
        />
        <RestPushToggle settings={settings} />
        <Toggle checked={settings.sound} onChange={(v) => void setSetting('sound', v)} label="Geluid bij einde rust" sub="Klinkt over je muziek heen zonder ze te stoppen. Staat je iPhone op stil, dan hoor je het niet; het scherm knippert wel." />
        <Btn
          className="mb-2"
          onClick={() => {
            unlockAudio()
            setTimeout(beep, 50)
          }}
        >
          Test geluid
        </Btn>
        <Toggle
          checked={settings.askFeedback}
          onChange={(v) => void setSetting('askFeedback', v)}
          label="Spierfeedback na de training"
          sub="Kon je meer aan of was het te veel? De app past het aantal sets per spier aan."
        />
        <Toggle
          checked={settings.pullupAssist}
          onChange={(v) => void setSetting('pullupAssist', v)}
          label="Pull-up standaard assisted"
          sub="Uit = verzwaard. Per training te wisselen."
        />
        <div className="mt-2">
          <div className="mb-1 font-semibold">Back-offs lichter dan topset (%)</div>
          <Stepper value={settings.backoffPct} step={2.5} min={5} max={10} big={false} onChange={(v) => void setSetting('backoffPct', v ?? 7.5)} />
        </div>
        <div className="mt-4">
          <div className="mb-1 font-semibold">Gewicht van de stang (kg) voor de schijvencalculator</div>
          <Stepper value={settings.barWeight} step={2.5} min={0} max={30} big={false} onChange={(v) => void setSetting('barWeight', v ?? 20)} />
          <p className="mt-1 text-sm text-mute">EZ-bar rekent met 10 kg, leg press zonder slede.</p>
        </div>
      </Card>

      <SectionTitle>Eigen oefeningen</SectionTitle>
      <div className="flex flex-col gap-1.5">
        {settings.customExercises
          .filter((c) => !c.archived)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              className="shadow-card flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-card px-4 text-left active:bg-card2"
              onClick={() => setCustomFor(c.id)}
            >
              <span className="font-semibold">{c.name}</span>
              <span className="shrink-0 text-sm text-mute">{EQUIP_LABEL[c.equip]}</span>
            </button>
          ))}
        <Btn variant="primary" className="h-14" onClick={() => setCustomFor(null)}>
          + Eigen oefening toevoegen
        </Btn>
        <p className="px-1 text-sm text-mute">Staat een toestel van jouw gym er niet bij? Voeg het toe; het verschijnt dan bij wisselen en in je schema.</p>
      </div>

      <SectionTitle>Oefeningen: stapgrootte en startgewicht</SectionTitle>
      <div className="flex flex-col gap-1.5">
        {EXERCISE_LIST.filter((e) => e.equip !== 'bodyweight' && e.equip !== 'time').map((e) => (
          <button
            key={e.id}
            type="button"
            className="shadow-card flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-card px-4 text-left active:bg-card2"
            onClick={() => setEditEx(e.id)}
          >
            <span className="font-semibold">{e.name}</span>
            <span className="shrink-0 text-sm text-mute">
              +{fmtNum(incrementFor(settings, e.id, e.canAssist ? true : undefined))} kg
              {settings.startWeights[e.id] != null && ` · start ${fmtNum(settings.startWeights[e.id])}`}
            </span>
          </button>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-mute">
        Gymlog 1.1 · alles staat lokaal op dit toestel{storage ? ` · ${storage}` : ''}
      </p>
      </div>

      {customFor !== undefined && <CustomExerciseSheet settings={settings} editId={customFor} onClose={() => setCustomFor(undefined)} />}

      <Sheet open={!!editEx} title={editEx ? EXERCISES[editEx].name : ''} onClose={() => setEditEx(null)}>
        {editEx && (
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-1 font-semibold">
                Stapgrootte (kg) · {EQUIP_LABEL[EXERCISES[editEx].equip]}
                {EXERCISES[editEx].canAssist ? ' (assistentie)' : ''}
              </div>
              <Stepper
                value={incrementFor(settings, editEx, EXERCISES[editEx].canAssist ? true : undefined)}
                step={0.5}
                min={0.5}
                max={20}
                onChange={(v) => void setSetting('increments', { ...settings.increments, [editEx]: v ?? 2.5 })}
              />
            </div>
            <div>
              <div className="mb-1 font-semibold">Startgewicht (kg){EXERCISES[editEx].canAssist ? ' – assistentie' : ''}</div>
              <Stepper
                value={settings.startWeights[editEx] ?? null}
                step={incrementFor(settings, editEx, EXERCISES[editEx].canAssist ? true : undefined)}
                onChange={(v) => {
                  const next = { ...settings.startWeights }
                  if (v == null) delete next[editEx]
                  else next[editEx] = v
                  void setSetting('startWeights', next)
                }}
              />
              <p className="mt-1 text-sm text-mute">Wordt alleen gebruikt als er nog geen vorige keer is.</p>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
