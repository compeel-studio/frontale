"use client"

import type { ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { Bucket } from "@/lib/analytics"
import { fmtCompact, fmtFCFA } from "@/lib/format"

/** Séries validées (écarts de couleur, contraste, daltonisme). Le gris est un contexte (facturé), pas un état. */
export const COLORS = { billed: "#8c938d", collected: "#0e7c57", due: "#c47f17", out: "#3d6db5", net: "#1e2321" }
export const COMPARE_COLORS = ["#0e7c57", "#c47f17", "#3d6db5"]

const GRID = "#e8e6dd"
const AXIS = "#646b66"

export function Legend({ items }: { items: { label: string; color: string; kind?: "rect" | "line" }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.kind === "line" ? (
            <span className="h-[3px] w-3.5 rounded-full" style={{ background: i.color }} aria-hidden />
          ) : (
            <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} aria-hidden />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

interface TipRow {
  label: string
  value: number
  color: string
}

function TipBox({ title, rows, footer }: { title: string; rows: TipRow[]; footer?: ReactNode }) {
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs ring-1 ring-foreground/5">
      <p className="mb-1.5 font-medium text-foreground">{title}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-[3px] w-3 rounded-full" style={{ background: r.color }} aria-hidden />
              {r.label}
            </span>
            <span className="num text-[13px] font-medium text-foreground">{fmtFCFA(r.value)}</span>
          </li>
        ))}
      </ul>
      {footer && <div className="mt-1.5 border-t pt-1.5 text-muted-foreground">{footer}</div>}
    </div>
  )
}

const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: AXIS, fontSize: 12 },
} as const

interface EvoDatum {
  label: string
  longLabel: string
  billed: number
  collected: number
  cumBilled: number
  cumCollected: number
}

function toEvo(buckets: Bucket[]): EvoDatum[] {
  let cb = 0
  let cc = 0
  return buckets.map((b) => {
    cb += b.billed
    cc += b.collected
    return { label: b.label, longLabel: b.longLabel, billed: b.billed, collected: b.collected, cumBilled: cb, cumCollected: cc }
  })
}

// Recharts passe un objet de props au contenu du tooltip.
interface TipProps {
  active?: boolean
  payload?: readonly { payload?: EvoDatum }[]
}

export function EvolutionChart({ buckets, mode }: { buckets: Bucket[]; mode: "periode" | "cumul" }) {
  const data = toEvo(buckets)
  const bestIdx = data.reduce((best, d, i) => (d.collected > (data[best]?.collected ?? 0) ? i : best), 0)
  const summary = `Évolution ${mode === "cumul" ? "cumulée" : ""} du facturé et de l'encaissé sur ${data.length} ${data.length > 1 ? "périodes" : "période"}.`

  const tip = ({ active, payload }: TipProps) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    const rows =
      mode === "cumul"
        ? [
            { label: "Facturé cumulé", value: d.cumBilled, color: COLORS.billed },
            { label: "Encaissé cumulé", value: d.cumCollected, color: COLORS.collected },
          ]
        : [
            { label: "Facturé", value: d.billed, color: COLORS.billed },
            { label: "Encaissé", value: d.collected, color: COLORS.collected },
          ]
    const gap = mode === "cumul" ? d.cumBilled - d.cumCollected : null
    return <TipBox title={d.longLabel} rows={rows} footer={gap !== null ? <>Écart facturé − encaissé : <span className="num font-medium text-foreground">{fmtFCFA(gap)}</span></> : undefined} />
  }

  return (
    <div role="img" aria-label={summary} className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        {mode === "cumul" ? (
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...axisProps} width={48} tickFormatter={fmtCompact} />
            <Tooltip content={tip} cursor={{ stroke: "#b9bcb4", strokeWidth: 1 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="cumBilled" stroke={COLORS.billed} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="cumCollected" stroke={COLORS.collected} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} interval={0} />
            <YAxis {...axisProps} width={48} tickFormatter={fmtCompact} />
            <Tooltip content={tip} cursor={{ fill: "rgba(30,35,33,0.04)" }} isAnimationActive={false} />
            <Bar dataKey="billed" fill={COLORS.billed} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Bar dataKey="collected" fill={COLORS.collected} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false}>
              {data.length > 1 && data[bestIdx].collected > 0 && (
                <LabelList
                  dataKey="collected"
                  content={(p) => {
                    const { x, y, width, index, value } = p as unknown as { x: number; y: number; width: number; index: number; value: number }
                    if (index !== bestIdx) return null
                    return (
                      <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={11} fontWeight={500} fill="#1e2321" className="num">
                        {fmtCompact(value)}
                      </text>
                    )
                  }}
                />
              )}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}

export interface CompareSeries {
  id: string
  name: string
  color: string
}

export function CompareChart({ buckets, series }: { buckets: Bucket[]; series: CompareSeries[] }) {
  const data = buckets.map((b) => ({ label: b.label, longLabel: b.longLabel, ...Object.fromEntries(series.map((s) => [s.id, b.byProperty[s.id] ?? 0])) }))
  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: Record<string, number | string> }[] }) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    return <TipBox title={String(d.longLabel)} rows={series.map((s) => ({ label: s.name, value: Number(d[s.id] ?? 0), color: s.color }))} />
  }
  return (
    <div role="img" aria-label={`Encaissements par période pour ${series.map((s) => s.name).join(", ")}`} className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
          <YAxis {...axisProps} width={48} tickFormatter={fmtCompact} />
          <Tooltip content={tip} cursor={{ stroke: "#b9bcb4", strokeWidth: 1 }} isAnimationActive={false} />
          {series.map((s) => (
            <Line key={s.id} type="monotone" dataKey={s.id} stroke={s.color} strokeWidth={2} dot={{ r: 3, fill: s.color, stroke: "#fff", strokeWidth: 1.5 }} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SingleSeriesBars({ buckets, name, color = COLORS.collected }: { buckets: Bucket[]; name: string; color?: string }) {
  const data = buckets.map((b) => ({ label: b.label, longLabel: b.longLabel, value: b.collected }))
  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: { longLabel: string; value: number } }[] }) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    return <TipBox title={d.longLabel} rows={[{ label: name, value: d.value, color }]} />
  }
  return (
    <div role="img" aria-label={`${name} par période`} className="h-[180px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="25%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={12} />
          <YAxis {...axisProps} width={44} tickFormatter={fmtCompact} />
          <Tooltip content={tip} cursor={{ fill: "rgba(30,35,33,0.04)" }} isAnimationActive={false} />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

interface FlowDatum {
  label: string
  longLabel: string
  in: number
  out: number
  net: number
  cum: number
}

function toFlow(buckets: { label: string; longLabel: string; collected: number; spent: number }[]): FlowDatum[] {
  let cum = 0
  return buckets.map((b) => {
    cum += b.collected - b.spent
    return { label: b.label, longLabel: b.longLabel, in: b.collected, out: b.spent, net: b.collected - b.spent, cum }
  })
}

/** Entrées (encaissements) et sorties (dépenses payées), aux dates réelles des paiements. */
export function FlowChart({
  buckets,
  mode,
  height = 340,
}: {
  buckets: { label: string; longLabel: string; collected: number; spent: number }[]
  mode: "flux" | "solde"
  height?: number
}) {
  const data = toFlow(buckets)
  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: FlowDatum }[] }) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    const rows =
      mode === "solde"
        ? [{ label: "Solde cumulé", value: d.cum, color: COLORS.net }]
        : [
            { label: "Encaissé", value: d.in, color: COLORS.collected },
            { label: "Dépenses payées", value: d.out, color: COLORS.out },
          ]
    return (
      <TipBox
        title={d.longLabel}
        rows={rows}
        footer={
          mode === "solde" ? (
            <>
              Solde de la période : <span className="num font-medium text-foreground">{fmtFCFA(d.net)}</span>
            </>
          ) : (
            <>
              Solde : <span className="num font-medium text-foreground">{fmtFCFA(d.net)}</span>
            </>
          )
        }
      />
    )
  }
  return (
    <div role="img" aria-label={mode === "solde" ? "Évolution du solde cumulé des flux encaissés et décaissés" : "Encaissements et dépenses payées par période"} className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {mode === "solde" ? (
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...axisProps} width={52} tickFormatter={fmtCompact} />
            <ReferenceLine y={0} stroke="#b9bcb4" />
            <Tooltip content={tip} cursor={{ stroke: "#b9bcb4", strokeWidth: 1 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="cum" stroke={COLORS.net} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} interval={data.length > 14 ? "preserveStartEnd" : 0} minTickGap={12} />
            <YAxis {...axisProps} width={52} tickFormatter={fmtCompact} />
            <Tooltip content={tip} cursor={{ fill: "rgba(30,35,33,0.04)" }} isAnimationActive={false} />
            <Bar dataKey="in" fill={COLORS.collected} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            <Bar dataKey="out" fill={COLORS.out} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}

interface ExpDatum {
  label: string
  longLabel: string
  engaged: number
  spent: number
}

/** Dépenses enregistrées (date de la dépense) face aux dépenses payées (date du règlement). */
export function ExpenseChart({ buckets }: { buckets: { label: string; longLabel: string; engaged: number; spent: number }[] }) {
  const data: ExpDatum[] = buckets
  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: ExpDatum }[] }) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    return (
      <TipBox
        title={d.longLabel}
        rows={[
          { label: "Enregistrées", value: d.engaged, color: COLORS.billed },
          { label: "Payées", value: d.spent, color: COLORS.out },
        ]}
      />
    )
  }
  return (
    <div role="img" aria-label="Dépenses enregistrées et dépenses payées par période" className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...axisProps} interval={data.length > 14 ? "preserveStartEnd" : 0} minTickGap={12} />
          <YAxis {...axisProps} width={52} tickFormatter={fmtCompact} />
          <Tooltip content={tip} cursor={{ fill: "rgba(30,35,33,0.04)" }} isAnimationActive={false} />
          <Bar dataKey="engaged" fill={COLORS.billed} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          <Bar dataKey="spent" fill={COLORS.out} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
