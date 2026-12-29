"use client"

import type { ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { Bucket } from "@/lib/analytics"
import { fmtCompact, fmtFCFA } from "@/lib/format"

/** Séries validées (écarts de couleur, contraste, daltonisme). Le gris est un contexte (facturé), pas un état. */
export const COLORS = { billed: "#8c938d", collected: "#0e7c57", due: "#c47f17", out: "#3d6db5", net: "#1e2321" }

const GRID = "#e8e6dd"
const AXIS = "#565d58"

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} aria-hidden />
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
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-[13px] ring-1 ring-foreground/5">
      <p className="mb-1.5 font-medium text-foreground">{title}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-[3px] w-3 rounded-full" style={{ background: r.color }} aria-hidden />
              {r.label}
            </span>
            <span className="num text-[14px] font-medium text-foreground">{fmtFCFA(r.value)}</span>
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

interface Datum {
  label: string
  longLabel: string
  billed: number
  collected: number
}

// Recharts passe un objet de props au contenu du tooltip.
interface TipProps<T> {
  active?: boolean
  payload?: readonly { payload?: T }[]
}

/** Facturé et encaissé par période. */
export function EvolutionChart({ buckets }: { buckets: Bucket[] }) {
  const data: Datum[] = buckets
  const bestIdx = data.reduce((best, d, i) => (d.collected > (data[best]?.collected ?? 0) ? i : best), 0)
  const summary = `Facturé et encaissé sur ${data.length} ${data.length > 1 ? "périodes" : "période"}.`

  const tip = ({ active, payload }: TipProps<Datum>) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    return (
      <TipBox
        title={d.longLabel}
        rows={[
          { label: "Facturé", value: d.billed, color: COLORS.billed },
          { label: "Encaissé", value: d.collected, color: COLORS.collected },
        ]}
      />
    )
  }

  return (
    <div role="img" aria-label={summary} className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...axisProps} interval={data.length > 14 ? "preserveStartEnd" : 0} minTickGap={12} />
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
                    <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={12} fontWeight={500} fill="#1e2321" className="num">
                      {fmtCompact(value)}
                    </text>
                  )
                }}
              />
            )}
          </Bar>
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
}

/** Entrées (encaissements) et sorties (dépenses payées), aux dates réelles des paiements. */
export function FlowChart({ buckets }: { buckets: { label: string; longLabel: string; collected: number; spent: number }[] }) {
  const data: FlowDatum[] = buckets.map((b) => ({ label: b.label, longLabel: b.longLabel, in: b.collected, out: b.spent, net: b.collected - b.spent }))
  const tip = ({ active, payload }: TipProps<FlowDatum>) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    if (!d) return null
    return (
      <TipBox
        title={d.longLabel}
        rows={[
          { label: "Encaissé", value: d.in, color: COLORS.collected },
          { label: "Dépenses payées", value: d.out, color: COLORS.out },
        ]}
        footer={
          <>
            Solde : <span className="num font-medium text-foreground">{fmtFCFA(d.net)}</span>
          </>
        }
      />
    )
  }
  return (
    <div role="img" aria-label="Encaissements et dépenses payées par période" className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" {...axisProps} interval={data.length > 14 ? "preserveStartEnd" : 0} minTickGap={12} />
          <YAxis {...axisProps} width={52} tickFormatter={fmtCompact} />
          <Tooltip content={tip} cursor={{ fill: "rgba(30,35,33,0.04)" }} isAnimationActive={false} />
          <Bar dataKey="in" fill={COLORS.collected} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          <Bar dataKey="out" fill={COLORS.out} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
