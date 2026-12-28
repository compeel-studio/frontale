import type { CategoryRow } from "@/lib/analytics"
import { fmtFCFA, fmtPct } from "@/lib/format"
import { COLORS } from "./charts"

/** Répartition des dépenses engagées par catégorie : part payée (plein) et reste à payer (clair). */
export function CategoryBreakdown({ rows }: { rows: CategoryRow[] }) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">Aucune dépense enregistrée sur cette période.</p>
  const max = Math.max(1, ...rows.map((r) => r.engaged))
  return (
    <div>
      <ul className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: COLORS.out }} aria-hidden /> Payé
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-[#bccde7]" aria-hidden /> Reste à payer
        </li>
      </ul>
      <ul className="space-y-3.5">
        {rows.map((r) => (
          <li key={r.category} className="text-[13px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">
                {r.label} <span className="text-xs font-normal text-muted-foreground">{fmtPct(r.share)}</span>
              </span>
              <span className="num">{fmtFCFA(r.engaged)}</span>
            </div>
            <div className="mt-1.5 flex h-2 overflow-hidden rounded-[3px] bg-secondary/70" role="img" aria-label={`${r.label} : ${fmtFCFA(r.paid)} payés, ${fmtFCFA(r.outstanding)} restant à payer`}>
              <span className="h-full rounded-l-[3px]" style={{ width: `${(r.paid / max) * 100}%`, background: COLORS.out }} />
              <span className="ml-[2px] h-full rounded-r-[3px] bg-[#bccde7]" style={{ width: `${(r.outstanding / max) * 100}%` }} />
            </div>
            {r.outstanding > 0 && <p className="mt-1 text-xs text-muted-foreground">dont {fmtFCFA(r.outstanding)} restant à payer</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}
