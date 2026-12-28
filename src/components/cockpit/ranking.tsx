"use client"

import { useState } from "react"
import { ChevronRight, Trophy } from "lucide-react"
import { NativeSelect } from "@/components/ui-kit"
import type { PropertyRow } from "@/lib/analytics"
import { fmtFCFA } from "@/lib/format"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { TYPE_LABEL } from "@/lib/types"
import { cn } from "@/lib/utils"
import { COLORS } from "./charts"

type SortKey = "net" | "collected" | "billed" | "expensesPaid" | "expenses" | "occupancy"

const SORTS: { key: SortKey; label: string }[] = [
  { key: "net", label: "Solde des flux" },
  { key: "collected", label: "Encaissé" },
  { key: "billed", label: "Facturé" },
  { key: "expensesPaid", label: "Dépenses payées" },
  { key: "expenses", label: "Dépenses enregistrées" },
  { key: "occupancy", label: "Occupation" },
]

const GRID = "md:grid-cols-[28px_minmax(220px,2fr)_repeat(5,minmax(92px,1fr))_16px]"

export function Ranking({ rows, onSelect }: { rows: PropertyRow[]; onSelect: (id: string) => void }) {
  const [sort, setSort] = useState<SortKey>("net")
  const sorted = [...rows].sort((a, b) => b[sort] - a[sort] || b.collected - a.collected)
  const pg = usePagination(sorted, `${sort}|${rows.map((r) => r.property.id).join(",")}`)
  const scale = Math.max(1, ...rows.map((r) => Math.max(r.collected, r.expensesPaid)))
  const colHead = "text-right text-xs font-medium text-muted-foreground"
  const signed = (n: number) => (n < 0 ? `− ${fmtFCFA(-n)}` : fmtFCFA(n))

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: COLORS.collected }} aria-hidden /> Encaissé
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: COLORS.out }} aria-hidden /> Dépenses payées
          </li>
        </ul>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Classer par
          <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-8 w-52 text-[13px]">
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>

      <div className={cn("hidden items-end gap-3 border-b pb-2 md:grid", GRID)}>
        <span />
        <span className="text-xs font-medium text-muted-foreground">Logement</span>
        <span className={colHead}>Facturé</span>
        <span className={colHead}>Encaissé</span>
        <span className={colHead}>Dép. enregistrées</span>
        <span className={colHead}>Dép. payées</span>
        <span className={colHead}>Solde des flux</span>
        <span />
      </div>

      <ol>
        {pg.items.map((r, idx) => (
          <li key={r.property.id} className="border-b last:border-0">
            <button
              type="button"
              onClick={() => onSelect(r.property.id)}
              className={cn("group grid w-full grid-cols-[28px_1fr_auto] items-center gap-x-3 gap-y-1 rounded-md py-3 text-left transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-ring", GRID)}
              aria-label={`Explorer ${r.property.name}`}
            >
              <span className={cn("num grid size-6 place-items-center rounded-full text-xs font-medium", pg.from + idx === 1 && sort === "net" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>
                {pg.from + idx === 1 && sort === "net" ? <Trophy className="size-3" aria-hidden /> : pg.from + idx}
              </span>

              <span className="min-w-0">
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-[13.5px] font-medium">{r.property.name}</span>
                  <span className="hidden shrink-0 text-xs text-muted-foreground 2xl:inline">
                    {r.property.ref} · {TYPE_LABEL[r.property.type]}
                  </span>
                </span>
                <span className="mt-1.5 block space-y-[2px]" aria-hidden>
                  <span className="block h-[5px] overflow-hidden rounded-[3px] bg-secondary/70">
                    <span className="block h-full rounded-[3px]" style={{ width: `${(r.collected / scale) * 100}%`, background: COLORS.collected }} />
                  </span>
                  <span className="block h-[5px] overflow-hidden rounded-[3px] bg-secondary/70">
                    <span className="block h-full rounded-[3px]" style={{ width: `${(r.expensesPaid / scale) * 100}%`, background: COLORS.out }} />
                  </span>
                </span>
              </span>

              <span className={cn("num text-right text-[13.5px] font-medium md:hidden", r.net < 0 && "text-[#8f2a22]")}>{signed(r.net)}</span>

              <span className="col-start-2 col-end-4 -mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground md:hidden">
                <span>Encaissé {fmtFCFA(r.collected)}</span>
                <span>Dép. payées {fmtFCFA(r.expensesPaid)}</span>
              </span>

              <span className="num hidden text-right text-[13px] text-muted-foreground md:block">{fmtFCFA(r.billed)}</span>
              <span className="num hidden text-right text-[13px] md:block">{fmtFCFA(r.collected)}</span>
              <span className="num hidden text-right text-[13px] text-muted-foreground md:block">{fmtFCFA(r.expenses)}</span>
              <span className="num hidden text-right text-[13px] md:block">{fmtFCFA(r.expensesPaid)}</span>
              <span className={cn("num hidden text-right text-[13.5px] font-medium md:block", r.net < 0 && "text-[#8f2a22]")}>{signed(r.net)}</span>
              <ChevronRight className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 md:block" aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <Pagination p={pg} noun="logements" className="border-t" />
    </div>
  )
}
