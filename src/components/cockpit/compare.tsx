"use client"

import { Check } from "lucide-react"
import type { Analytics, PropertyRow } from "@/lib/analytics"
import { fmtFCFA, fmtPct } from "@/lib/format"
import { cn } from "@/lib/utils"
import { COMPARE_COLORS, CompareChart, Legend } from "./charts"

export interface Pick {
  id: string
  slot: number
}

/** Chaque logement garde sa couleur tant qu'il est sélectionné : retirer l'un ne repeint pas les autres. */
export function togglePick(current: Pick[], id: string): Pick[] {
  if (current.some((p) => p.id === id)) return current.filter((p) => p.id !== id)
  if (current.length >= COMPARE_COLORS.length) return current
  const used = new Set(current.map((p) => p.slot))
  const slot = COMPARE_COLORS.findIndex((_, i) => !used.has(i))
  return [...current, { id, slot }]
}

interface Metric {
  label: string
  get: (r: PropertyRow) => number
  fmt: (n: number) => string
  best: "max" | "min"
}

const METRICS: Metric[] = [
  { label: "Encaissé", get: (r) => r.collected, fmt: fmtFCFA, best: "max" },
  { label: "Part des encaissements", get: (r) => r.share, fmt: (n) => fmtPct(n, 1), best: "max" },
  { label: "Facturé", get: (r) => r.billed, fmt: fmtFCFA, best: "max" },
  { label: "Reste à encaisser", get: (r) => r.outstanding, fmt: fmtFCFA, best: "min" },
  { label: "Dépenses enregistrées", get: (r) => r.expenses, fmt: fmtFCFA, best: "min" },
  { label: "Dépenses payées", get: (r) => r.expensesPaid, fmt: fmtFCFA, best: "min" },
  { label: "Solde des flux", get: (r) => r.net, fmt: (n) => (n < 0 ? `− ${fmtFCFA(-n)}` : fmtFCFA(n)), best: "max" },
  { label: "Taux de recouvrement", get: (r) => (Number.isNaN(r.recovery) ? -1 : r.recovery), fmt: (n) => (n < 0 ? "—" : fmtPct(n)), best: "max" },
  { label: "Taux d'occupation", get: (r) => r.occupancy, fmt: (n) => fmtPct(n), best: "max" },
  { label: "Encaissé par nuit occupée", get: (r) => r.perNight, fmt: (n) => (n > 0 ? fmtFCFA(n) : "—"), best: "max" },
  { label: "Séjours", get: (r) => r.stays, fmt: (n) => String(n), best: "max" },
]

export function Compare({ analytics, picks, onToggle }: { analytics: Analytics; picks: Pick[]; onToggle: (id: string) => void }) {
  const chosen = picks
    .map((p) => ({ pick: p, row: analytics.rows.find((r) => r.property.id === p.id) }))
    .filter((x): x is { pick: Pick; row: PropertyRow } => !!x.row)
  const full = picks.length >= COMPARE_COLORS.length

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Logements à comparer">
        {analytics.rows.map((r) => {
          const p = picks.find((x) => x.id === r.property.id)
          const disabled = !p && full
          return (
            <button
              key={r.property.id}
              type="button"
              aria-pressed={!!p}
              disabled={disabled}
              onClick={() => onToggle(r.property.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40",
                p ? "border-foreground/25 bg-card font-medium" : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {p ? <span className="grid size-4 place-items-center rounded-full text-white" style={{ background: COMPARE_COLORS[p.slot] }}><Check className="size-3" aria-hidden /></span> : <span className="size-4 rounded-full border border-dashed" aria-hidden />}
              {r.property.name}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Sélectionnez jusqu&apos;à {COMPARE_COLORS.length} logements{full ? " (maximum atteint)" : ""}.</p>

      {chosen.length < 2 ? (
        <p className="mt-6 rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">Choisissez au moins deux logements pour les comparer.</p>
      ) : (
        <div className="mt-5 space-y-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium">Encaissements par {analytics.granularity === "mois" ? "mois" : "semaine"}</p>
              <Legend items={chosen.map((c) => ({ label: c.row.property.name, color: COMPARE_COLORS[c.pick.slot], kind: "line" }))} />
            </div>
            <CompareChart buckets={analytics.buckets} series={chosen.map((c) => ({ id: c.row.property.id, name: c.row.property.name, color: COMPARE_COLORS[c.pick.slot] }))} />
          </div>

          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[420px] text-[13px]">
              <thead>
                <tr className="border-b text-left">
                  <th className="pb-2 pr-3 text-xs font-medium text-muted-foreground">Indicateur</th>
                  {chosen.map((c) => (
                    <th key={c.row.property.id} className="pb-2 pl-3 text-right text-xs font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-[3px] w-3 rounded-full" style={{ background: COMPARE_COLORS[c.pick.slot] }} aria-hidden />
                        <span className="max-w-32 truncate">{c.row.property.name}</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRICS.map((m) => {
                  const values = chosen.map((c) => m.get(c.row))
                  const target = m.best === "max" ? Math.max(...values) : Math.min(...values)
                  const unique = values.filter((v) => v === target).length === 1
                  return (
                    <tr key={m.label} className="border-b last:border-0">
                      <td className="py-2 pr-3 text-muted-foreground">{m.label}</td>
                      {values.map((v, i) => (
                        <td key={chosen[i].row.property.id} className={cn("num py-2 pl-3 text-right", unique && v === target && "font-medium text-primary")}>
                          {m.fmt(v)}
                          {unique && v === target && <span className="sr-only"> (meilleur)</span>}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">La meilleure valeur de chaque indicateur est en vert.</p>
          </div>
        </div>
      )}
    </div>
  )
}
