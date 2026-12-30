import type { CategoryRow } from "@/lib/analytics"
import { fmtFCFA, fmtPct } from "@/lib/format"
import { COLORS } from "./charts"

/** Répartition des dépenses enregistrées par catégorie. */
export function CategoryBreakdown({ rows }: { rows: CategoryRow[] }) {
  if (rows.length === 0) return <p className="py-8 text-center text-[16px] text-muted-foreground">Aucune dépense sur cette période.</p>
  const max = Math.max(1, ...rows.map((r) => r.engaged))
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.category}>
          <div className="flex items-baseline justify-between gap-3 text-[16px]">
            <span className="font-medium">
              {r.label} <span className="text-[14px] font-normal text-muted-foreground">{fmtPct(r.share)}</span>
            </span>
            <span className="num">{fmtFCFA(r.engaged)}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-[3px] bg-secondary/70" role="img" aria-label={`${r.label} : ${fmtFCFA(r.engaged)}`}>
            <span className="block h-full rounded-[3px]" style={{ width: `${(r.engaged / max) * 100}%`, background: COLORS.out }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
