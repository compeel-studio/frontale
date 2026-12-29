"use client"

import { Trophy } from "lucide-react"
import { Pagination } from "@/components/pagination"
import type { PropertyRow } from "@/lib/analytics"
import { fmtFCFA } from "@/lib/format"
import { usePagination } from "@/lib/use-pagination"
import { cn } from "@/lib/utils"
import { COLORS } from "./charts"

const GRID = "md:grid-cols-[32px_minmax(0,1fr)_repeat(3,minmax(110px,150px))]"

/** Logements classés par encaissements : encaissé, dépenses payées et solde des flux. */
export function Ranking({ rows }: { rows: PropertyRow[] }) {
  const sorted = [...rows].sort((a, b) => b.collected - a.collected || b.net - a.net)
  const pg = usePagination(sorted, rows.map((r) => r.property.id).join(","))
  const colHead = "text-right text-[14px] font-medium text-muted-foreground"
  const signed = (n: number) => (n < 0 ? `− ${fmtFCFA(-n)}` : fmtFCFA(n))

  return (
    <div>
      <div className={cn("hidden items-end gap-3 border-b pb-2 md:grid", GRID)}>
        <span />
        <span className="text-[14px] font-medium text-muted-foreground">Logement</span>
        <span className={colHead}>
          <span className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: COLORS.collected }} aria-hidden />
          Encaissé
        </span>
        <span className={colHead}>
          <span className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: COLORS.out }} aria-hidden />
          Dép. payées
        </span>
        <span className={colHead}>Solde des flux</span>
      </div>
      <ol>
        {pg.items.map((r, idx) => (
          <li key={r.property.id} className={cn("grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b py-3 last:border-0", GRID)}>
            <span className={cn("num grid size-6 place-items-center rounded-full text-[13px] font-medium", pg.from + idx === 1 ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>
              {pg.from + idx === 1 ? <Trophy className="size-3" aria-hidden /> : pg.from + idx}
            </span>
            <span className="min-w-0 truncate text-[15px] font-medium">{r.property.name}</span>
            <span className={cn("num text-right text-[15px] font-medium md:hidden", r.net < 0 && "text-[#8f2a22]")}>{signed(r.net)}</span>
            <span className="col-start-2 col-end-4 flex flex-wrap gap-x-3 text-[14px] text-muted-foreground md:hidden">
              <span>Encaissé {fmtFCFA(r.collected)}</span>
              <span>Dép. payées {fmtFCFA(r.expensesPaid)}</span>
            </span>
            <span className="num hidden text-right text-[15px] md:block">{fmtFCFA(r.collected)}</span>
            <span className="num hidden text-right text-[15px] text-muted-foreground md:block">{fmtFCFA(r.expensesPaid)}</span>
            <span className={cn("num hidden text-right text-[15px] font-medium md:block", r.net < 0 && "text-[#8f2a22]")}>{signed(r.net)}</span>
          </li>
        ))}
      </ol>
      <Pagination p={pg} noun="logements" className="border-t" />
    </div>
  )
}
