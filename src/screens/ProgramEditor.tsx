import { ArrowLeftRight, ChevronDown, ChevronUp, Pencil, Plus, Share2, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { SwapSheet } from '../components/SwapSheet'
import { ShareProgramSheet } from '../components/SharedPrograms'
import { cloudReady } from '../lib/cloud'
import { estimateMinutes } from '../lib/generator'
import { BackButton, Btn, Card, Chip, cx, ScreenHeader, SectionTitle, Sheet, Stepper, Toggle } from '../components/ui'
import { EXERCISES, EXERCISE_LIST, exerciseImage, exerciseName, GEAR_SHORT, MUSCLE_LABEL, MUSCLE_ORDER } from '../data/exercises'
import { activeSlots, DEFAULT_WORKOUTS, WORKOUT_META, type Slot, type Workout, type WorkoutId } from '../data/program'
import { fmtRange, fmtRest } from '../lib/format'
import { setSetting, switchProgram, type Settings } from '../lib/settings'

type SS = Slot['ss'] | undefined

/** Kies een oefening uit de lijst (gegroepeerd per spiergroep). */
function ExercisePicker({ open, title, allowNone, onPick, onClose }: { open: boolean; title: string; allowNone?: boolean; onPick: (id: string | null) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  if (!open) return null
  const query = q.trim().toLowerCase()
  const all = EXERCISE_LIST.filter((e) => e.name.toLowerCase().includes(query))
  return (
    <Sheet open title={title} onClose={onClose}>
      <input
        className="mb-3 h-12 w-full rounded-2xl bg-card2 px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Zoek…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {allowNone && !query && (
        <button type="button" className="mb-3 min-h-14 w-full rounded-2xl bg-card2 px-4 text-left text-lg font-semibold" onClick={() => onPick(null)}>
          Geen variant B
        </button>
      )}
      {MUSCLE_ORDER.map((m) => {
        const group = all.filter((e) => e.primary[0] === m)
        if (!group.length) return null
        return (
          <div key={m} className="mb-3">
            <div className="mb-1.5 px-1 text-sm font-bold text-acc">{MUSCLE_LABEL[m]}</div>
            <div className="flex flex-col gap-2">
              {group.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className="flex min-h-16 items-center gap-3 rounded-xl bg-card2 p-2 pr-3 text-left active:bg-line"
                  onClick={() => {
                    onPick(e.id)
                    setQ('')
                  }}
                >
                  {exerciseImage(e, 1) ? (
                    <img src={exerciseImage(e, 1)!} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-white object-cover" />
                  ) : (
                    <span className="h-12 w-12 shrink-0 rounded-lg bg-line" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-semibold">{e.name}</span>
                    <span className="block text-sm text-mute">{GEAR_SHORT[e.equip]}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </Sheet>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="mb-1 font-semibold">{label}</div>
      {children}
    </div>
  )
}

/** Bewerk één oefening in het schema. */
function SlotEditor({ slot, onSave, onDelete, onClose }: { slot: Slot; onSave: (s: Slot) => void; onDelete: () => void; onClose: () => void }) {
  const [d, setD] = useState<Slot>(structuredClone(slot))
  const [pick, setPick] = useState<'ex' | 'exB' | null>(null)
  const time = d.unit === 'sec'
  const set = (patch: Partial<Slot>) => setD({ ...d, ...patch })

  return (
    <>
      <Sheet open title="Oefening bewerken" onClose={onClose}>
        <Field label="Oefening (week 1–4, of altijd)">
          <button type="button" className="min-h-14 w-full rounded-2xl bg-card2 px-4 text-left text-lg font-bold" onClick={() => setPick('ex')}>
            {exerciseName(d.ex)} ›
          </button>
        </Field>
        <Field label="Variant B (week 5–8, optioneel)">
          <button type="button" className="min-h-14 w-full rounded-2xl bg-card2 px-4 text-left text-lg font-semibold" onClick={() => setPick('exB')}>
            {d.exB ? exerciseName(d.exB) : 'Geen (zelfde oefening)'} ›
          </button>
        </Field>
        {d.role && (
          <p className="mb-4 text-sm text-mute">
            Dit is een {d.role === 'top' ? 'topset' : 'back-off'}; back-offs worden automatisch berekend uit de topset.
          </p>
        )}
        <Field label="Sets">
          <Stepper value={d.sets} step={1} min={1} max={10} decimal={false} big={false} onChange={(v) => set({ sets: v ?? 1 })} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={time ? 'Min. seconden' : 'Min. reps'}>
            <Stepper value={d.reps[0]} step={time ? 5 : 1} min={1} max={300} decimal={false} big={false} onChange={(v) => set({ reps: [v ?? 1, Math.max(v ?? 1, d.reps[1])] })} />
          </Field>
          <Field label={time ? 'Max. seconden' : 'Max. reps'}>
            <Stepper value={d.reps[1]} step={time ? 5 : 1} min={1} max={300} decimal={false} big={false} onChange={(v) => set({ reps: [Math.min(d.reps[0], v ?? 1), v ?? 1] })} />
          </Field>
        </div>
        {!time && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Min. RIR">
              <Stepper value={d.rir?.[0] ?? 1} step={1} min={0} max={4} decimal={false} big={false} onChange={(v) => set({ rir: [v ?? 0, Math.max(v ?? 0, d.rir?.[1] ?? 2)] })} />
            </Field>
            <Field label="Max. RIR">
              <Stepper value={d.rir?.[1] ?? 2} step={1} min={0} max={4} decimal={false} big={false} onChange={(v) => set({ rir: [Math.min(d.rir?.[0] ?? 1, v ?? 0), v ?? 0] })} />
            </Field>
          </div>
        )}
        <Field label={`Rust (seconden) · nu ${fmtRest(d.rest)}`}>
          <Stepper
            value={d.rest[0]}
            step={15}
            min={0}
            max={600}
            decimal={false}
            big={false}
            onChange={(v) => {
              const r = v ?? 0
              set({ rest: [r, Math.max(r, d.rest[1] === d.rest[0] ? r : d.rest[1])] })
            }}
          />
          <p className="mt-1 text-sm text-mute">0 = geen pauze (eerste deel van een superset).</p>
        </Field>
        <Field label="Superset">
          <div className="grid grid-cols-5 gap-1.5">
            {([undefined, 'A1', 'A2', 'B1', 'B2'] as SS[]).map((s) => (
              <button
                key={s ?? 'geen'}
                type="button"
                onClick={() => set({ ss: s, ...(s?.endsWith('1') ? { rest: [0, 0] as [number, number] } : {}) })}
                className={cx('h-12 rounded-xl font-bold', d.ss === s ? 'bg-acc text-acc-ink' : 'bg-card2')}
              >
                {s ?? 'geen'}
              </button>
            ))}
          </div>
        </Field>
        {!time && (
          <Toggle checked={!!d.star} onChange={(v) => set({ star: v })} label="Sterretje (*)" sub="Vanaf week 5 mag de laatste set tot 0 RIR." />
        )}
        <Field label="Notitie (optioneel)">
          <input
            className="h-12 w-full rounded-2xl bg-card2 px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
            value={d.note ?? ''}
            placeholder="Bv. alleen als pijnvrij"
            onChange={(e) => set({ note: e.target.value || undefined })}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <Btn variant="primary" className="h-14" onClick={() => onSave(d)}>
            Bewaar
          </Btn>
          {!d.role && (
            <Btn variant="danger" onClick={onDelete}>
              Verwijder uit schema
            </Btn>
          )}
        </div>
      </Sheet>
      <ExercisePicker
        open={pick != null}
        title={pick === 'exB' ? 'Variant B' : 'Kies oefening'}
        allowNone={pick === 'exB'}
        onClose={() => setPick(null)}
        onPick={(id) => {
          if (pick === 'ex' && id) set({ ex: id, unit: id === 'side-plank' ? 'sec' : d.unit })
          if (pick === 'exB') set({ exB: id ?? undefined })
          setPick(null)
        }}
      />
    </>
  )
}

const NEW_COLORS = ['#0891b2', '#ca8a04', '#4f46e5', '#059669', '#be185d', '#7c3aed']

export function ProgramEditor({ settings, onBack, onNewPlan }: { settings: Settings; onBack: () => void; onNewPlan: () => void }) {
  const [sharing, setSharing] = useState(false)
  const onShare = cloudReady && settings.groupId ? () => setSharing(true) : undefined
  const [widPick, setWid] = useState<WorkoutId | null>(null)
  const [edit, setEdit] = useState<Slot | null>(null)
  const [adding, setAdding] = useState(false)
  const [replacing, setReplacing] = useState<Slot | null>(null)
  const base: Workout[] = settings.program ?? DEFAULT_WORKOUTS
  const wid = base.some((x) => x.id === widPick) ? widPick! : base[0].id
  const w = base.find((x) => x.id === wid)!
  const slots = activeSlots(w)
  const meta = WORKOUT_META[wid]

  const save = (fn: (p: Workout[]) => void) => {
    const next = structuredClone(base)
    fn(next)
    void setSetting('program', next)
  }
  const inW = (p: Workout[]) => p.find((x) => x.id === wid)!

  const move = (id: string, dir: -1 | 1) =>
    save((p) => {
      const list = inW(p).slots
      const i = list.findIndex((s) => s.id === id)
      let j = i + dir
      while (j >= 0 && j < list.length && list[j].hidden) j += dir
      if (j < 0 || j >= list.length) return
      ;[list[i], list[j]] = [list[j], list[i]]
    })

  /** Eén oefening vervangen (topset en back-offs samen) */
  const replaceSlot = (slot: Slot, to: string) =>
    save((p) => {
      for (const x of inW(p).slots) {
        const linked = x.id === slot.id || x.topSlot === slot.id || (slot.topSlot && (x.id === slot.topSlot || x.topSlot === slot.topSlot))
        if (!linked || x.hidden) continue
        const from = x.ex
        x.ex = to
        if (x.exB === to) delete x.exB
        const time = EXERCISES[to]?.equip === 'time'
        if (time && x.unit !== 'sec') {
          x.unit = 'sec'
          x.reps = [30, 45]
          delete x.rir
        } else if (!time && x.unit === 'sec') {
          delete x.unit
          x.reps = [8, 12]
          x.rir = [1, 2]
        }
        x.swaps = [...new Set([from, ...(x.swaps ?? [])])].filter((y) => y !== to).slice(0, 4)
      }
    })

  const renameWorkout = () => {
    const n = window.prompt('Naam van deze training', w.name)?.trim()
    if (n && n !== w.name) save((p) => void (inW(p).name = n.slice(0, 30)))
  }

  const addWorkout = () => {
    const n = window.prompt('Naam van de nieuwe training', `Training ${base.length + 1}`)?.trim()
    if (!n) return
    const id = `w-${Date.now().toString(36)}`
    save((p) => {
      p.push({ id, name: n.slice(0, 30), kind: 'full', color: NEW_COLORS[p.length % NEW_COLORS.length], slots: [] })
    })
    setWid(id)
  }

  const deleteWorkout = () => {
    if (base.length <= 1) return
    if (!window.confirm(`Training "${w.name}" uit je schema verwijderen? Je gedane trainingen blijven bewaard.`)) return
    void setSetting('programArchive', [...settings.programArchive, structuredClone(w)])
    save((p) => {
      p.splice(
        p.findIndex((x) => x.id === wid),
        1,
      )
    })
    setWid(null)
  }

  return (
    <div className="pb-48">
      <ScreenHeader title="Schema aanpassen" sub="Geldt vanaf je volgende training" left={<BackButton onClick={onBack} />} />

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-4">
        {base.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setWid(x.id)}
            className={cx('h-11 shrink-0 rounded-2xl px-4 font-black', x.id === wid ? 'text-white' : 'bg-card text-mute')}
            style={x.id === wid ? { background: WORKOUT_META[x.id].color } : undefined}
          >
            {x.name}
          </button>
        ))}
        <button type="button" onClick={addWorkout} className="flex h-11 shrink-0 items-center gap-1 rounded-2xl border-2 border-dashed border-line px-3 font-bold text-mute">
          <Plus size={18} /> Dag
        </button>
      </div>

      <div className="flex items-center gap-2 px-4 pt-3">
        <span className="flex-1 truncate text-sm text-mute">
          {slots.length} oefeningen · ±{Math.round(estimateMinutes(slots) / 5) * 5} min
        </span>
        <button type="button" onClick={renameWorkout} className="flex h-11 items-center gap-1.5 rounded-xl bg-card2 px-3 text-sm font-bold">
          <Pencil size={15} /> Naam
        </button>
        {base.length > 1 && (
          <button type="button" aria-label="Training verwijderen" onClick={deleteWorkout} className="flex h-11 w-11 items-center justify-center rounded-xl bg-card2 text-bad">
            <Trash2 size={17} />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2 p-4">
        {slots.length === 0 && <Card className="text-mute">Nog geen oefeningen in deze training. Voeg er hieronder een toe.</Card>}
        {slots.map((s, i) => {
          const ex = EXERCISES[s.ex]
          const img = ex ? exerciseImage(ex, 1) : null
          return (
            <Card key={s.id} className="p-3">
              <div className="flex items-center gap-3">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setEdit(s)}>
                  {img ? (
                    <img src={img} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl bg-white object-cover" />
                  ) : (
                    <span className="h-14 w-14 shrink-0 rounded-xl" style={{ background: meta.color, opacity: 0.25 }} />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {s.ss && <Chip tone="info">{s.ss}</Chip>}
                      {s.role && <Chip tone="acc">{s.role === 'top' ? 'Topset' : 'Back-off'}</Chip>}
                    </span>
                    <span className="block leading-tight font-bold">{exerciseName(s.ex)}</span>
                    <span className="block text-sm text-mute">
                      {s.sets} × {fmtRange(s.reps[0], s.reps[1])}
                      {s.unit === 'sec' ? ' s' : ''} · rust {fmtRest(s.rest)}
                      {s.exB ? ` · wk 5–8: ${exerciseName(s.exB)}` : ''}
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 flex-col gap-1">
                  <button type="button" aria-label="Omhoog" disabled={i === 0} className="flex h-9 w-11 items-center justify-center rounded-lg bg-card2 disabled:opacity-30" onClick={() => move(s.id, -1)}>
                    <ChevronUp size={18} />
                  </button>
                  <button type="button" aria-label="Omlaag" disabled={i === slots.length - 1} className="flex h-9 w-11 items-center justify-center rounded-lg bg-card2 disabled:opacity-30" onClick={() => move(s.id, 1)}>
                    <ChevronDown size={18} />
                  </button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Btn className="flex items-center justify-center gap-1.5 text-sm" onClick={() => setReplacing(s)}>
                  <ArrowLeftRight size={16} /> Vervang
                </Btn>
                <Btn className="flex items-center justify-center gap-1.5 text-sm" onClick={() => setEdit(s)}>
                  <SlidersHorizontal size={16} /> Sets en rust
                </Btn>
              </div>
            </Card>
          )
        })}

        <Btn variant="primary" className="h-14" onClick={() => setAdding(true)}>
          + Oefening toevoegen
        </Btn>

        <SectionTitle>Hele schema</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {onShare && (
            <Btn className="flex h-14 items-center justify-center gap-1.5" onClick={onShare}>
              <Share2 size={17} /> Deel met groep
            </Btn>
          )}
          <Btn className={cx('flex h-14 items-center justify-center gap-1.5', !onShare && 'col-span-2')} onClick={onNewPlan}>
            <Sparkles size={17} /> Nieuw op maat
          </Btn>
        </div>
        <p className="mt-1 text-sm text-mute">
          Tip: tijdens een training kan je bij <b>Wissel</b> ook kiezen voor <b>Ook in mijn schema</b>. Je historiek blijft altijd bewaard.
        </p>
        {settings.program && (
          <Btn
            variant="ghost"
            className="mt-1"
            onClick={() => {
              if (window.confirm('Je huidige schema vervangen door het originele standaardschema (PPL + Upper/Lower)? Je historiek blijft bewaard.')) void switchProgram(settings, null)
            }}
          >
            Standaardschema herstellen
          </Btn>
        )}
      </div>

      {edit && (
        <SlotEditor
          key={edit.id}
          slot={edit}
          onClose={() => setEdit(null)}
          onSave={(d) => {
            save((p) => {
              const list = inW(p).slots
              const i = list.findIndex((s) => s.id === d.id)
              if (i === -1) list.push(d)
              else list[i] = d
            })
            setEdit(null)
          }}
          onDelete={() => {
            if (!window.confirm(`${exerciseName(edit.ex)} uit ${w.name} verwijderen?`)) return
            save((p) => {
              const s = inW(p).slots.find((x) => x.id === edit.id)
              if (s) s.hidden = true
            })
            setEdit(null)
          }}
        />
      )}

      {sharing && <ShareProgramSheet settings={settings} onClose={() => setSharing(false)} />}

      <SwapSheet
        slot={replacing}
        current={replacing?.ex ?? ''}
        pains={settings.joints ?? []}
        settings={settings}
        mode="program"
        onClose={() => setReplacing(null)}
        onPick={(id) => {
          if (replacing) replaceSlot(replacing, id)
          setReplacing(null)
        }}
      />

      <ExercisePicker
        open={adding}
        title={`Toevoegen aan ${w.name}`}
        onClose={() => setAdding(false)}
        onPick={(id) => {
          if (!id) return
          const time = EXERCISES[id]?.equip === 'time'
          const slot: Slot = {
            id: `${wid}-c${Date.now().toString(36)}`,
            ex: id,
            sets: 3,
            reps: time ? [30, 45] : [8, 12],
            rir: time ? undefined : [1, 2],
            rest: [90, 90],
            unit: time ? 'sec' : undefined,
          }
          save((p) => {
            inW(p).slots.push(slot)
          })
          setAdding(false)
        }}
      />
    </div>
  )
}
