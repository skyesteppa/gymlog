// Schema's delen in de groep en overnemen van een vriend.
import { ClipboardList, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { deleteSharedProgram, shareProgramToGroup, type GroupData, type SharedProgramRow } from '../lib/cloud'
import { DEFAULT_WORKOUTS } from '../data/program'
import { adoptProgram, describeProgram, packProgram, unpackProgram } from '../lib/shareProgram'
import type { Settings } from '../lib/settings'
import { showToast } from '../lib/toast'
import { PlanPreview } from '../screens/PlanWizard'
import { Avatar } from './Avatar'
import { relDay } from './GroupFeed'
import { toISO } from '../lib/dates'
import { Btn, Sheet } from './ui'

/** Je huidige schema delen met je groep. */
export function ShareProgramSheet({ settings, myName, onClose }: { settings: Settings; myName?: string; onClose: () => void }) {
  const program = settings.program ?? DEFAULT_WORKOUTS
  const data = useMemo(() => packProgram(program, settings.customExercises), [program, settings.customExercises])
  const [name, setName] = useState(myName ? `Schema van ${myName}` : `Mijn ${data.workouts.length}-dagenschema`)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open title="Deel je schema" onClose={onClose}>
      <p className="mb-3 text-mute">Je groep ziet je oefeningen, sets en rusttijden en kan het met één tik overnemen. Je gewichten en historiek deel je niet.</p>
      <div className="mb-1 font-semibold">Naam</div>
      <input
        className="mb-3 h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="mb-1 font-semibold">Waarom is het goed? (optioneel)</div>
      <textarea
        rows={2}
        maxLength={300}
        className="mb-3 w-full rounded-xl bg-bg px-4 py-3 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Bv. veel benen, past in een uur"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <p className="mb-3 text-sm font-semibold text-mute">{describeProgram(data)}</p>
      <Btn
        variant="primary"
        className="h-14 w-full text-lg"
        disabled={busy || !name.trim()}
        onClick={async () => {
          setBusy(true)
          try {
            await shareProgramToGroup(settings.groupId!, name, note, data)
            showToast('Schema gedeeld met je groep 📋')
            onClose()
          } catch (e) {
            showToast((e as Error).message, 'warn', 5000)
            setBusy(false)
          }
        }}
      >
        Delen met de groep
      </Btn>
    </Sheet>
  )
}

/** Kaartje in de feed: iemand deelde een schema. */
export function SharedProgramCard({
  row,
  data,
  settings,
  isAdmin,
  onChanged,
  onProfile,
}: {
  row: SharedProgramRow
  data: GroupData
  settings: Settings
  isAdmin: boolean
  onChanged: () => void
  onProfile: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const who = data.members.find((m) => m.id === row.user_id)
  const mine = row.user_id === data.me
  const plan = useMemo(() => (open ? unpackProgram(row.data, 'preview') : []), [open, row.data])
  return (
    <>
      <div className="shadow-card rounded-3xl bg-card p-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => onProfile(row.user_id)} aria-label={`Profiel van ${who?.name ?? 'lid'}`}>
            <Avatar p={who} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate">
              <b>{mine ? 'Jij' : (who?.name ?? 'Iemand')}</b> deelde een schema
            </div>
            <div className="text-sm text-mute">{relDay(toISO(new Date(row.created_at)))}</div>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/12 text-info">
            <ClipboardList size={20} />
          </span>
        </div>
        <div className="mt-2 rounded-2xl bg-card2 p-3">
          <div className="text-lg leading-tight font-black">{row.name}</div>
          <div className="text-sm text-mute">{describeProgram(row.data)}</div>
          {row.note && <p className="mt-1 text-[15px]">“{row.note}”</p>}
        </div>
        <div className="mt-2 flex gap-2">
          <Btn variant="primary" className="flex-1" onClick={() => setOpen(true)}>
            Bekijk{mine ? '' : ' en neem over'}
          </Btn>
          {(mine || isAdmin) && (
            <button
              type="button"
              aria-label="Gedeeld schema wissen"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card2 text-mute"
              onClick={() => {
                if (!window.confirm('Dit gedeelde schema wissen uit de groep?')) return
                void deleteSharedProgram(row.id).then(onChanged, (e: Error) => showToast(e.message, 'warn'))
              }}
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </div>
      {open && (
        <Sheet open title={row.name} onClose={() => setOpen(false)}>
          {row.note && <p className="mb-3 text-mute">“{row.note}”</p>}
          <PlanPreview plan={plan} />
          {!mine && (
            <>
              <p className="mt-3 text-sm text-mute">
                Je huidige schema gaat naar je archief en je historiek blijft bewaard. Je kan het daarna nog naar je zin aanpassen bij Meer → Schema aanpassen.
              </p>
              <Btn
                variant="primary"
                className="mt-3 h-14 w-full text-lg"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm(`"${row.name}" als je eigen schema gebruiken?`)) return
                  setBusy(true)
                  try {
                    const n = await adoptProgram(settings, row.data)
                    showToast(`Overgenomen: ${n} trainingen staan klaar 💪`)
                    setOpen(false)
                  } catch (e) {
                    showToast((e as Error).message, 'warn', 5000)
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                Gebruik dit schema
              </Btn>
            </>
          )}
        </Sheet>
      )}
    </>
  )
}
