// Eenvoudige lijngrafiek in de stijl van de app (één y-as, max. 2 reeksen). Volgt het licht/donker thema.
import { useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtShort } from '../lib/dates'
import { fmtNum } from '../lib/format'
import { cssColor } from '../lib/theme'

export interface ThemeColors {
  series: [string, string]
  grid: string
  tick: string
  card: string
  card2: string
  ink: string
}

function readColors(): ThemeColors {
  return {
    // Gevalideerd op kleurenblindheid tegen zowel de lichte als de donkere achtergrond
    series: [cssColor('series1') || '#e11d48', cssColor('series2') || '#2563eb'],
    grid: cssColor('line'),
    tick: cssColor('mute'),
    card: cssColor('card'),
    card2: cssColor('card2'),
    ink: cssColor('ink'),
  }
}

/** Kleuren van het huidige thema; past zich aan als je wisselt tussen licht en donker. */
export function useThemeColors(): ThemeColors {
  const [c, setC] = useState(readColors)
  useEffect(() => {
    const obs = new MutationObserver(() => setC(readColors()))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return c
}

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
  const c = useThemeColors()
  if (data.length < 2) {
    return <div className="flex h-24 items-center justify-center rounded-2xl bg-card2 text-mute">Nog te weinig gegevens voor een grafiek.</div>
  }
  return (
    <div>
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-4 text-sm text-mute">
          {series.map((s, i) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 rounded" style={{ background: c.series[i], opacity: s.dashed ? 0.7 : 1 }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => fmtShort(d)}
              stroke={c.tick}
              tick={{ fontSize: 12, fill: c.tick }}
              tickLine={false}
              axisLine={{ stroke: c.grid }}
              minTickGap={24}
            />
            <YAxis
              stroke={c.tick}
              tick={{ fontSize: 12, fill: c.tick }}
              tickLine={false}
              axisLine={false}
              domain={['auto', 'auto']}
              reversed={reversed}
              width={48}
              tickFormatter={(v: number) => fmtNum(v)}
            />
            <Tooltip
              cursor={{ stroke: c.tick, strokeWidth: 1 }}
              contentStyle={{ background: c.card, border: `1px solid ${c.grid}`, borderRadius: 12, color: c.ink }}
              labelStyle={{ color: c.tick }}
              labelFormatter={(d) => fmtShort(String(d))}
              formatter={(v, name) => [`${fmtNum(Number(v))} ${unit}`, name]}
            />
            {series.map((s, i) => (
              <Line
                key={s.key}
                type={s.step ? 'stepAfter' : 'monotone'}
                dataKey={s.key}
                name={s.name}
                stroke={c.series[i]}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                dot={s.dots === false ? false : { r: 4, strokeWidth: 2, stroke: c.card, fill: c.series[i] }}
                activeDot={{ r: 6, stroke: c.card, strokeWidth: 2 }}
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
