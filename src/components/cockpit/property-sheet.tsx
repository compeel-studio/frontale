"use client"

import Link from "next/link"
import { useMemo } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ExpenseStatusBadge, StatusBadge } from "@/components/ui-kit"
import type { Analytics } from "@/lib/analytics"
import { fmtDate, fmtDayMonth } from "@/lib/dates"
import { figuresIndex } from "@/lib/finance"
import { fmtFCFA, fmtPct } from "@/lib/format"
import { TYPE_LABEL, UNIT_LABEL, type AppState } from "@/lib/types"
import { expenseFiguresIndex } from "@/lib/finance"
import { COLORS, FlowChart, Legend } from "./charts"

export function PropertySheet({ id, onClose, analytics, state }: { id: string | null; onClose: () => void; analytics: Analytics; state: AppState }) {
  const row = analytics.rows.find((r) => r.property.id === id)
  const figs = useMemo(() => figuresIndex(state), [state])
  const { from, to } = analytics.period

  const invoices = useMemo(
    () =>
      state.invoices
        .filter((i) => i.propertyId === id && i.issuedAt >= from && i.issuedAt <= to)
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    [state.invoices, id, from, to],
  )
  const buckets = useMemo(() => analytics.buckets.map((b) => ({ label: b.label, longLabel: b.longLabel, collected: b.byProperty[id ?? ""] ?? 0, spent: b.byPropertySpent[id ?? ""] ?? 0 })), [analytics.buckets, id])
  const efigs = useMemo(() => expenseFiguresIndex(state), [state])
  const expenses = useMemo(
    () => state.expenses.filter((e) => e.propertyId === id && e.date >= from && e.date <= to).sort((a, b) => b.date.localeCompare(a.date)),
    [state.expenses, id, from, to],
  )

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        {row && (
          <div className="space-y-6 p-5">
            <SheetHeader className="p-0">
              <SheetTitle className="text-base font-medium">{row.property.name}</SheetTitle>
              <SheetDescription>
                {row.property.ref} · {TYPE_LABEL[row.property.type]} · {fmtFCFA(row.property.rate)} / {UNIT_LABEL[row.property.unit]}
                <br />
                Du {fmtDate(from)} au {fmtDate(to)} · {row.rank}
                {row.rank === 1 ? "er" : "e"} sur {analytics.rows.length} en encaissements
              </SheetDescription>
            </SheetHeader>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border bg-background p-4 text-sm">
              <Stat label="Solde des flux" value={row.net < 0 ? `− ${fmtFCFA(-row.net)}` : fmtFCFA(row.net)} strong />
              <Stat label="Part des encaissements" value={fmtPct(row.share, 1)} />
              <Stat label="Encaissé" value={fmtFCFA(row.collected)} />
              <Stat label="Dépenses payées" value={fmtFCFA(row.expensesPaid)} />
              <Stat label="Facturé" value={fmtFCFA(row.billed)} />
              <Stat label="Dépenses enregistrées" value={fmtFCFA(row.expenses)} />
              <Stat label="Reste à encaisser" value={fmtFCFA(row.outstanding)} />
              <Stat label="Reste à payer" value={fmtFCFA(row.expensesOutstanding)} />
              <Stat label="Taux d'occupation" value={`${fmtPct(row.occupancy)} · ${row.occupiedNights} nuits`} />
              <Stat label="Encaissé par nuit occupée" value={row.perNight > 0 ? fmtFCFA(row.perNight) : "—"} />
            </dl>

            <section>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-medium">Entrées et sorties par {analytics.granularity === "mois" ? "mois" : "semaine"}</h3>
                <Legend items={[{ label: "Encaissé", color: COLORS.collected }, { label: "Dépenses payées", color: COLORS.out }]} />
              </div>
              <FlowChart buckets={buckets} mode="flux" height={200} />
            </section>

            <section>
              <h3 className="mb-2 text-[13px] font-medium">Factures émises sur la période ({invoices.length})</h3>
              {invoices.length === 0 ? (
                <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">Aucune facture sur cette période.</p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {invoices.slice(0, 8).map((i) => {
                    const f = figs.get(i.id)!
                    return (
                      <li key={i.id}>
                        <Link href={`/factures/${i.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-secondary/50">
                          <span className="min-w-0">
                            <span className="num block text-[13px] font-medium">{i.number}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {i.snapshot.client} · {fmtDayMonth(i.issuedAt)}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span className="num text-[13px]">{fmtFCFA(f.total)}</span>
                            <StatusBadge status={f.status} />
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
              {invoices.length > 8 && <p className="mt-2 text-xs text-muted-foreground">Les 8 plus récentes sur {invoices.length}.</p>}
            </section>

            <section>
              <h3 className="mb-2 text-[13px] font-medium">Dépenses de la période ({expenses.length})</h3>
              {expenses.length === 0 ? (
                <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">Aucune dépense sur cette période.</p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {expenses.slice(0, 8).map((e) => {
                    const f = efigs.get(e.id)!
                    return (
                      <li key={e.id}>
                        <Link href={`/depenses/${e.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-secondary/50">
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-medium">{e.label}</span>
                            <span className="block text-xs text-muted-foreground">{fmtDayMonth(e.date)}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span className="num text-[13px]">{fmtFCFA(f.total)}</span>
                            <ExpenseStatusBadge status={f.status} />
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
              {expenses.length > 8 && <p className="mt-2 text-xs text-muted-foreground">Les 8 plus récentes sur {expenses.length}.</p>}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`num mt-0.5 ${strong ? "text-lg font-medium" : "font-medium"}`}>{value}</dd>
    </div>
  )
}
