import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { LineChartCard } from '../components/Chart'
import { Btn, Card, Chip, cx, HeroHeader, SectionTitle, Segmented, Sheet, Stepper } from '../components/ui'
import { db, type BodyWeight, type Photo } from '../db'
import { weightRate } from '../lib/insights'
import type { Settings } from '../lib/settings'
import { addDays, daysBetween, fmtDay, fmtLong, mondayOf, parseISO, todayISO, toISO } from '../lib/dates'
import { fmt1, fmtSigned } from '../lib/format'
import { compressImage } from '../lib/image'
import { weeklyAverages } from '../lib/stats'

type Tab = 'gewicht' | 'taille' | 'fotos'

export function Body({ settings }: { settings: Settings }) {
  const [tab, setTab] = useState<Tab>('gewicht')
  return (
    <div className="pb-48">
      <HeroHeader title="Lichaam 🏃">
        <p className="mt-1 text-white/90">Gewicht, taille en foto's. Alles blijft op je iPhone.</p>
      </HeroHeader>
      <div className="px-4 pt-4">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'gewicht', label: 'Gewicht' },
          { value: 'taille', label: 'Taille' },
          { value: 'fotos', label: "Foto's" },
        ]}
      />
      {tab === 'gewicht' && <WeightTab settings={settings} />}
      {tab === 'taille' && <WaistTab />}
      {tab === 'fotos' && <PhotosTab />}
      </div>
    </div>
  )
}

/** Tempo van je gewicht tegenover je doel, met een schaal en een korte tip. */
function RateCard({ rows, settings }: { rows: BodyWeight[]; settings: Settings }) {
  const rate = weightRate(rows)
  const [lo, hi] = settings.rate
  const goal = settings.goal
  const current = rows[rows.length - 1]?.kg ?? 79
  const goalText = goal === 'opbouwen' ? 'Spier opbouwen' : goal === 'afvallen' ? 'Afvallen' : 'Gewicht behouden'
  const band = `${fmtSigned((lo / 100) * current, 2)} tot ${fmtSigned((hi / 100) * current, 2)} kg/week`

  if (!rate) {
    return (
      <Card className="mt-3">
        <div className="font-bold">Tempo · {goalText}</div>
        <p className="text-sm text-mute">Weeg je minstens 5 keer over 10 dagen, dan zie je hier hoe snel je gewicht verandert. Doel: {band}.</p>
      </Card>
    )
  }
  const p = rate.pctPerWeek
  const status = p < lo ? 'low' : p > hi ? 'high' : 'ok'
  const label =
    status === 'ok'
      ? 'Op schema ✅'
      : goal === 'opbouwen'
        ? status === 'low'
          ? 'Iets te traag'
          : 'Iets te snel'
        : goal === 'afvallen'
          ? status === 'low'
            ? 'Iets te snel'
            : 'Iets te traag'
          : status === 'low'
            ? 'Dalend'
            : 'Stijgend'
  const tip =
    status === 'ok'
      ? 'Mooi zo, ga zo door.'
      : goal === 'opbouwen'
        ? status === 'low'
          ? 'Eet wat meer, bijvoorbeeld een extra snack of een grotere portie.'
          : 'Iets minder eten: zo zet je vooral spier en weinig vet aan.'
        : goal === 'afvallen'
          ? status === 'low'
            ? 'Je valt snel af: eet iets meer om je kracht te behouden.'
            : 'Iets minder eten of meer bewegen.'
          : 'Pas je eten een beetje aan als dit zo blijft.'
  // Schaal van lo−0,5 tot hi+0,5 (% per week)
  const min = lo - 0.5
  const max = hi + 0.5
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100))}%`
  return (
    <Card className="mt-3">
      <div className="flex items-baseline justify-between">
        <span className="font-bold">Tempo · {goalText}</span>
        <span className={cx('font-black', status === 'ok' ? 'text-good' : 'text-warn')}>{label}</span>
      </div>
      <div className="mt-1 text-3xl font-black">
        {fmtSigned(rate.kgPerWeek, 2)} <span className="text-lg font-bold text-mute">kg/week</span>
      </div>
      <div className="relative mt-3 h-4 rounded-full bg-card2">
        <div className="absolute inset-y-0 rounded-full bg-good/30" style={{ left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})` }} />
        <div className="bg-brand absolute -top-1 h-6 w-2 -translate-x-1/2 rounded-full ring-2 ring-card" style={{ left: pos(p) }} />
      </div>
      <p className="mt-2 text-sm text-mute">
        Doel: {band} (groene zone). Trend over de laatste {rate.days} dagen.
      </p>
      <p className="mt-1 text-sm">{tip}</p>
    </Card>
  )
}

function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="date"
      value={value}
      max={todayISO()}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className="h-12 w-full rounded-xl bg-bg px-3 text-ink outline-none focus:ring-2 focus:ring-acc"
    />
  )
}

function WeightTab({ settings }: { settings: Settings }) {
  const rows = useLiveQuery(() => db.bodyweight.orderBy('date').toArray(), [])
  const [date, setDate] = useState(todayISO())
  const [kg, setKg] = useState<number | null>(null)
  const existing = rows?.find((r) => r.date === date)
  const last = rows?.[rows.length - 1]

  useEffect(() => {
    if (!rows) return
    setKg(existing?.kg ?? last?.kg ?? 79)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows === undefined, date])

  const weeks = useMemo(() => weeklyAverages((rows ?? []).map((r) => ({ date: r.date, value: r.kg }))), [rows])
  const thisMon = toISO(mondayOf(new Date()))
  const prevMon = toISO(addDays(mondayOf(new Date()), -7))
  const avgNow = weeks.get(thisMon)
  const avgPrev = weeks.get(prevMon)

  const from = toISO(addDays(mondayOf(new Date()), -7 * 11))
  const data = (rows ?? [])
    .filter((r) => r.date >= from)
    .map((r) => ({ date: r.date, kg: r.kg, avg: weeks.get(toISO(mondayOf(parseISO(r.date)))) }))

  if (!rows) return null
  return (
    <>
      <Card className="mt-4">
        <div className="mb-1 font-bold">'s Ochtends nuchter</div>
        <div className="mb-3">
          <DateField value={date} onChange={setDate} />
        </div>
        <Stepper value={kg} step={0.1} unit="kg" min={30} max={250} onChange={setKg} />
        <Btn
          variant="primary"
          className="mt-3 w-full"
          disabled={kg == null}
          onClick={() => kg != null && void db.bodyweight.put({ date, kg: Math.round(kg * 10) / 10 })}
        >
          {existing ? (existing.kg === kg ? 'Bewaard ✓' : 'Bijwerken') : 'Opslaan'}
        </Btn>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Card>
          <div className="text-sm text-mute">Gemiddelde deze week</div>
          <div className="text-3xl font-black">{avgNow != null ? fmt1(avgNow) : '–'}</div>
        </Card>
        <Card>
          <div className="text-sm text-mute">t.o.v. vorige week</div>
          <div className="text-3xl font-black">{avgNow != null && avgPrev != null ? fmtSigned(avgNow - avgPrev) : '–'}</div>
          {avgPrev != null && <div className="text-sm text-mute">vorige: {fmt1(avgPrev)} kg</div>}
        </Card>
      </div>

      <RateCard rows={rows} settings={settings} />

      <SectionTitle>Laatste 12 weken</SectionTitle>
      <Card>
        <LineChartCard
          data={data}
          unit="kg"
          series={[
            { key: 'kg', name: 'Dagelijks' },
            { key: 'avg', name: 'Weekgemiddelde', step: true, dots: false },
          ]}
        />
      </Card>

      <SectionTitle>Metingen</SectionTitle>
      <EntryList rows={[...rows].reverse().map((r) => ({ date: r.date, value: r.kg }))} unit="kg" onDelete={(d) => db.bodyweight.delete(d)} />
    </>
  )
}

function WaistTab() {
  const rows = useLiveQuery(() => db.waist.orderBy('date').toArray(), [])
  const [date, setDate] = useState(todayISO())
  const [cm, setCm] = useState<number | null>(null)
  const existing = rows?.find((r) => r.date === date)
  const last = rows?.[rows.length - 1]

  useEffect(() => {
    if (!rows) return
    setCm(existing?.cm ?? last?.cm ?? 85)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows === undefined, date])

  if (!rows) return null
  const due = !last || daysBetween(parseISO(last.date), new Date()) >= 7
  const prev = rows[rows.length - 2]

  return (
    <>
      <Card className="mt-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="font-bold">Wekelijks, op navelhoogte</span>
          {due && <Chip tone="warn">Tijd voor een meting</Chip>}
        </div>
        <div className="mb-3">
          <DateField value={date} onChange={setDate} />
        </div>
        <Stepper value={cm} step={0.5} unit="cm" min={40} max={200} onChange={setCm} />
        <Btn variant="primary" className="mt-3 w-full" disabled={cm == null} onClick={() => cm != null && void db.waist.put({ date, cm })}>
          {existing ? (existing.cm === cm ? 'Bewaard ✓' : 'Bijwerken') : 'Opslaan'}
        </Btn>
      </Card>

      {last && (
        <Card className="mt-3">
          <div className="text-sm text-mute">Laatste meting ({fmtDay(last.date)})</div>
          <div className="text-3xl font-black">
            {fmt1(last.cm)} cm {prev && <span className="text-lg font-semibold text-mute">{fmtSigned(last.cm - prev.cm)} cm</span>}
          </div>
        </Card>
      )}

      <SectionTitle>Verloop</SectionTitle>
      <Card>
        <LineChartCard data={rows.map((r) => ({ date: r.date, cm: r.cm }))} unit="cm" series={[{ key: 'cm', name: 'Taille' }]} />
      </Card>

      <SectionTitle>Metingen</SectionTitle>
      <EntryList rows={[...rows].reverse().map((r) => ({ date: r.date, value: r.cm }))} unit="cm" onDelete={(d) => db.waist.delete(d)} />
    </>
  )
}

function EntryList({ rows, unit, onDelete }: { rows: { date: string; value: number }[]; unit: string; onDelete: (date: string) => void }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, 10)
  if (!rows.length) return <p className="px-1 text-mute">Nog geen metingen.</p>
  return (
    <div className="flex flex-col gap-1.5">
      {shown.map((r) => (
        <div key={r.date} className="flex min-h-12 items-center gap-3 rounded-xl bg-card px-4">
          <span className="flex-1 text-mute">{fmtDay(r.date)}</span>
          <span className="text-lg font-bold">
            {fmt1(r.value)} {unit}
          </span>
          <button
            type="button"
            aria-label="Verwijder"
            className="h-10 w-10 rounded-lg text-xl text-mute active:bg-card2"
            onClick={() => window.confirm(`Meting van ${fmtDay(r.date)} verwijderen?`) && onDelete(r.date)}
          >
            ×
          </button>
        </div>
      ))}
      {rows.length > 10 && !all && (
        <Btn variant="ghost" onClick={() => setAll(true)}>
          Toon alles ({rows.length})
        </Btn>
      )}
    </div>
  )
}

// ---------- Foto's ----------

const POSES: Photo['pose'][] = ['voor', 'zij', 'rug']

function useObjectURL(blob: Blob | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) return setUrl(null)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

function Thumb({ photo, className, onClick }: { photo?: Photo; className?: string; onClick?: () => void }) {
  const url = useObjectURL(photo?.blob)
  return (
    <button type="button" onClick={onClick} disabled={!photo} className={cx('overflow-hidden rounded-xl bg-bg', className)}>
      {url ? <img src={url} alt={photo?.pose} className="h-full w-full object-cover" /> : <span className="text-sm text-mute">–</span>}
    </button>
  )
}

function PhotoImg({ photo }: { photo: Photo }) {
  const url = useObjectURL(photo.blob)
  return url ? <img src={url} alt={photo.pose} className="absolute inset-0 h-full w-full object-cover" /> : null
}

function PhotosTab() {
  const photos = useLiveQuery(() => db.photos.toArray(), [])
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState<string | null>(null)
  const [view, setView] = useState<Photo | null>(null)
  const [cmpA, setCmpA] = useState<string>('')
  const [cmpB, setCmpB] = useState<string>('')

  const dates = useMemo(() => [...new Set((photos ?? []).map((p) => p.date))].sort().reverse(), [photos])
  const byDate = (d: string, pose: Photo['pose']) => photos?.find((p) => p.date === d && p.pose === pose)

  useEffect(() => {
    if (dates.length >= 2) {
      if (!cmpA || !dates.includes(cmpA)) setCmpA(dates[dates.length - 1])
      if (!cmpB || !dates.includes(cmpB)) setCmpB(dates[0])
    }
  }, [dates, cmpA, cmpB])

  const add = async (pose: Photo['pose'], file: File) => {
    setBusy(pose)
    try {
      const { blob, width, height } = await compressImage(file)
      const old = byDate(date, pose)
      await db.transaction('rw', db.photos, async () => {
        if (old?.id != null) await db.photos.delete(old.id)
        await db.photos.add({ date, pose, blob, width, height })
      })
    } catch (e) {
      window.alert(`Foto bewaren mislukt: ${(e as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  if (!photos) return null
  return (
    <>
      <Card className="mt-4">
        <div className="mb-1 font-bold">Nieuwe foto's</div>
        <p className="mb-3 text-sm text-mute">Zelfde licht, zelfde plek, zelfde tijdstip. Foto's blijven op je iPhone en gaan mee in de back-up.</p>
        <div className="mb-3">
          <DateField value={date} onChange={setDate} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {POSES.map((pose) => {
            const p = byDate(date, pose)
            return (
              <label key={pose} className="relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl bg-card2 active:bg-line">
                {/* Geen knop in het label: anders opent tikken de fotokiezer niet (foto vervangen) */}
                {p ? <PhotoImg photo={p} /> : <span className="text-3xl text-mute">+</span>}
                <span className="absolute bottom-1 rounded-md bg-black/60 px-2 text-sm font-semibold capitalize">
                  {busy === pose ? 'bezig…' : p ? `${pose} · vervang` : pose}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void add(pose, f)
                    e.target.value = ''
                  }}
                />
              </label>
            )
          })}
        </div>
      </Card>

      {dates.length >= 2 && (
        <>
          <SectionTitle>Vergelijk</SectionTitle>
          <Card>
            <div className="mb-3 grid grid-cols-2 gap-2">
              {[cmpA, cmpB].map((v, i) => (
                <select
                  key={i}
                  value={v}
                  onChange={(e) => (i === 0 ? setCmpA(e.target.value) : setCmpB(e.target.value))}
                  className="h-12 rounded-xl bg-bg px-3 text-ink"
                >
                  {dates.map((d) => (
                    <option key={d} value={d}>
                      {fmtDay(d)}
                    </option>
                  ))}
                </select>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              {POSES.map((pose) => (
                <div key={pose}>
                  <div className="mb-1 text-sm font-semibold text-mute capitalize">{pose}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[cmpA, cmpB].map((d, i) => {
                      const p = byDate(d, pose)
                      return <Thumb key={i} photo={p} className="flex aspect-[3/4] items-center justify-center" onClick={() => p && setView(p)} />
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <SectionTitle>Alle datums</SectionTitle>
      {dates.length === 0 && <p className="px-1 text-mute">Nog geen foto's.</p>}
      <div className="flex flex-col gap-2">
        {dates.map((d) => (
          <Card key={d}>
            <div className="mb-2 font-bold">{fmtDay(d)}</div>
            <div className="grid grid-cols-3 gap-2">
              {POSES.map((pose) => {
                const p = byDate(d, pose)
                return <Thumb key={pose} photo={p} className="flex aspect-[3/4] items-center justify-center" onClick={() => p && setView(p)} />
              })}
            </div>
          </Card>
        ))}
      </div>

      <Sheet open={!!view} title={view ? `${view.pose} · ${fmtLong(view.date)}` : ''} onClose={() => setView(null)}>
        {view && <FullPhoto photo={view} />}
        {view && (
          <Btn
            variant="danger"
            className="mt-3 w-full"
            onClick={async () => {
              if (!window.confirm('Deze foto verwijderen?')) return
              await db.photos.delete(view.id!)
              setView(null)
            }}
          >
            Foto verwijderen
          </Btn>
        )}
      </Sheet>
    </>
  )
}

function FullPhoto({ photo }: { photo: Photo }) {
  const url = useObjectURL(photo.blob)
  return url ? <img src={url} alt={photo.pose} className="w-full rounded-xl" /> : null
}
