// Eenvoudige lijngrafiek in de stijl van de app (één y-as, max. 2 reeksen).
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtShort } from '../lib/dates'
import { fmtNum } from '../lib/format'

// Gevalideerd op kleurenblindheid tegen de donkere achtergrond
export const SERIES = ['#74a61a', '#4a98e6'] as const

export interface SeriesDef {
  key: string
  name: string
  dashed?: boolean
  dots?: boolean
  step?: boolean
}

export function LineChartCard({
  data,
  series,
  unit,
  height = 220,
  reversed = false,
}: {
  data: Record<string, unknown>[]
  series: SeriesDef[]
  unit: string
  height?: number
  /** Lager = beter (bv. assistentie): y-as omgekeerd */
  reversed?: boolean
}) {
  if (data.length < 2) {
    return <div className="flex h-24 items-center justify-center rounded-xl bg-bg/60 text-mute">Nog te weinig gegevens voor een grafiek.</div>
  }
  return (
    <div>
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-4 text-sm text-mute">
          {series.map((s, i) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 rounded" style={{ background: SERIES[i], opacity: s.dashed ? 0.7 : 1 }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="#2b313a" strokeDasharray="0" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => fmtShort(d)}
              stroke="#9aa4af"
              tick={{ fontSize: 12, fill: '#9aa4af' }}
              tickLine={false}
              axisLine={{ stroke: '#2b313a' }}
              minTickGap={24}
            />
            <YAxis
              stroke="#9aa4af"
              tick={{ fontSize: 12, fill: '#9aa4af' }}
              tickLine={false}
              axisLine={false}
              domain={['auto', 'auto']}
              reversed={reversed}
              width={48}
              tickFormatter={(v: number) => fmtNum(v)}
            />
            <Tooltip
              cursor={{ stroke: '#9aa4af', strokeWidth: 1 }}
              contentStyle={{ background: '#1f242b', border: '1px solid #2b313a', borderRadius: 12, color: '#f3f5f7' }}
              labelStyle={{ color: '#9aa4af' }}
              labelFormatter={(d) => fmtShort(String(d))}
              formatter={(v, name) => [`${fmtNum(Number(v))} ${unit}`, name]}
            />
            {series.map((s, i) => (
              <Line
                key={s.key}
                type={s.step ? 'stepAfter' : 'monotone'}
                dataKey={s.key}
                name={s.name}
                stroke={SERIES[i]}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                dot={s.dots === false ? false : { r: 4, strokeWidth: 2, stroke: '#15181d', fill: SERIES[i] }}
                activeDot={{ r: 6, stroke: '#15181d', strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
