import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { fmtSet } from '../components/SetRow'
import { BackButton, Card, cx, ScreenHeader, SectionTitle } from '../components/ui'
import { MUSCLE_LABEL, MUSCLE_ORDER } from '../data/exercises'
import { WORKOUT_BY_ID, WORKOUTS } from '../data/program'
import { db } from '../db'
import { addDays, fmtShort, fmtWeekday, mondayOf, parseISO, toISO } from '../lib/dates'
import { fmt1, fmtNum, fmtSigned } from '../lib/format'
import { weekReport } from '../lib/insights'
import { loadDoneSessions } from '../lib/session'
import { setSetting } from '../lib/settings'

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-3">
      <div className="text-sm font-semibold text-mute">{label}</div>
      <div className="text-2xl leading-tight font-black">{value}</div>
      {sub && <div className="text-sm text-mute">{sub}</div>}
    </Card>
  )
}

export function Report({ monday, onBack }: { monday: string; onBack: () => void }) {
  const [from, setFrom] = useState(monday)
  const sessions = useLiveQuery(loadDoneSessions, [])
  const bw = useLiveQuery(() => db.bodyweight.toArray(), [])
  const waist = useLiveQuery(() => db.waist.toArray(), [])

  // Rapport van vorige week bekeken → melding op het startscherm verdwijnt
  useEffect(() => {
    void setSetting('reportSeen', monday)
  }, [monday])

  if (!sessions || !bw || !waist) return null
  const r = weekReport(sessions, bw, waist, from)
  const thisMonday = toISO(mondayOf(new Date()))
  const canNext = from < thisMonday

  const top = MUSCLE_ORDER.map((m) => ({ m, v: r.muscle[m], d: r.muscle[m] - r.musclePrev[m] })).filter((x) => x.v > 0 || x.d !== 0)
  const praise =
    r.sessions.length >= WORKOUTS.length
      ? `Perfecte week: alle ${WORKOUTS.length} trainingen gedaan! 🏆`
      : r.sessions.length >= WORKOUTS.length - 1
        ? 'Sterke week! 💪'
        : r.sessions.length >= 2
          ? 'Goed bezig, blijf doorgaan. 👊'
          : r.sessions.length === 1
            ? 'Eén training is beter dan geen. Volgende week meer! 🔁'
            : 'Geen trainingen deze week. Rust is ook oké, maar pak het weer op. 💤'

  return (
    <div className="pb-48">
      <ScreenHeader title="Weekrapport" sub={`${fmtShort(r.from)} – ${fmtShort(r.to)}`} left={<BackButton onClick={onBack} />} />
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <button type="button" className="h-11 rounded-xl bg-card2 px-4 font-bold" onClick={() => setFrom(toISO(addDays(parseISO(from), -7)))}>
          ‹ Vorige
        </button>
        <button
          type="button"
          disabled={!canNext}
          className="h-11 rounded-xl bg-card2 px-4 font-bold disabled:opacity-30"
          onClick={() => setFrom(toISO(addDays(parseISO(from), 7)))}
        >
          Volgende ›
        </button>
      </div>

      <div className="flex flex-col gap-3 p-4">
        <div className="bg-brand shadow-glow rounded-3xl p-4 text-white">
          <div className="text-4xl font-black">{r.sessions.length}/5</div>
          <div className="font-semibold">trainingen</div>
          <div className="mt-2 text-lg font-bold">{praise}</div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {r.sessions.map((s) => (
              <span key={s.id} className="rounded-lg bg-white/20 px-2 py-1 text-sm font-bold">
                {WORKOUT_BY_ID[s.workout].name} · {fmtWeekday(s.date)}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Stat label="Werksets" value={String(r.workSets)} />
          <Stat label="Tijd getraind" value={`${Math.floor(r.minutes / 60)}u ${r.minutes % 60}m`} />
          <Stat
            label="Gewicht (gem.)"
            value={r.bwAvg != null ? `${fmt1(r.bwAvg)} kg` : '–'}
            sub={r.bwAvg != null && r.bwPrevAvg != null ? `${fmtSigned(r.bwAvg - r.bwPrevAvg)} kg vs vorige week` : undefined}
          />
          <Stat
            label="Taille"
            value={r.waist != null ? `${fmt1(r.waist)} cm` : '–'}
            sub={r.waist != null && r.waistPrev != null && r.waist !== r.waistPrev ? `${fmtSigned(r.waist - r.waistPrev)} cm` : undefined}
          />
        </div>

        <SectionTitle>🏆 Records</SectionTitle>
        {r.prs.length === 0 ? (
          <p className="px-1 text-mute">Geen nieuwe records deze week.</p>
        ) : (
          <Card className="flex flex-col gap-1">
            {r.prs.map((p, i) => (
              <div key={i} className="flex justify-between gap-2">
                <span className="font-semibold">{p.name}</span>
                <span className="text-mute">{fmtSet(p.set, p.mode)}</span>
              </div>
            ))}
          </Card>
        )}

        <SectionTitle>Sets per spiergroep</SectionTitle>
        <Card className="flex flex-col gap-1.5">
          {top.length === 0 && <p className="text-mute">Nog geen sets.</p>}
          {top.map(({ m, v, d }) => (
            <div key={m} className="flex items-center justify-between">
              <span>{MUSCLE_LABEL[m]}</span>
              <span className="font-bold">
                {fmtNum(v)}{' '}
                <span className={cx('text-sm font-semibold', d > 0 ? 'text-good' : d < 0 ? 'text-warn' : 'text-mute')}>
                  ({d > 0 ? '+' : ''}
                  {fmtNum(d)})
                </span>
              </span>
            </div>
          ))}
          <p className="mt-1 text-sm text-mute">Tussen haakjes: verschil met de week ervoor.</p>
        </Card>

        {r.pains > 0 && (
          <Card className="border border-bad/30">
            <div className="font-bold text-bad">⚠️ {r.pains}× pijn gemeld</div>
            <p className="text-sm text-mute">Komt het terug bij dezelfde oefening? Gebruik de wisselknop of vraag advies aan een kinesitherapeut.</p>
          </Card>
        )}
      </div>
    </div>
  )
}
