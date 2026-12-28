"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { Banknote, Plus } from "lucide-react"
import { useApp } from "@/components/app-context"
import { PaymentDialog } from "@/components/payment-dialog"
import { TotalsStrip } from "@/components/totals-strip"
import { EmptyState, NativeSelect, PageHeader, Pill } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fmtDate } from "@/lib/dates"
import { figuresIndex } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { METHOD_LABEL, ROLE_LABEL, type PaymentMethod } from "@/lib/types"

export default function PaiementsPage() {
  const { state, today } = useApp()
  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState<PaymentMethod | "">("")
  const figs = useMemo(() => figuresIndex(state), [state])
  const invById = useMemo(() => new Map(state.invoices.map((i) => [i.id, i])), [state.invoices])

  const billed = state.invoices.reduce((s, i) => s + i.snapshot.total, 0)
  const collected = state.payments.reduce((s, p) => s + p.amount, 0)
  const remaining = [...figs.values()].reduce((s, f) => s + f.balance, 0)

  const rows = [...state.payments]
    .filter((p) => !method || p.method === method)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))

  const pg = usePagination(rows, method)

  return (
    <>
      <PageHeader
        title="Paiements"
        description="Les paiements déclarés par le démarcheur ou le propriétaire. Seuls ces paiements comptent comme des encaissements : une facture émise n'est jamais un encaissement."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus aria-hidden /> Enregistrer un paiement
          </Button>
        }
      />
      <TotalsStrip billed={billed} collected={collected} remaining={remaining} />

      <div className="mb-4 sm:w-64">
        <NativeSelect value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | "")} aria-label="Filtrer par mode de paiement">
          <option value="">Tous les modes de paiement</option>
          {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
            <option key={m} value={m}>
              {METHOD_LABEL[m]}
            </option>
          ))}
        </NativeSelect>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Banknote />} title="Aucun paiement enregistré" description="Enregistrez un paiement depuis une facture ouverte." action={<Button onClick={() => setOpen(true)}>Enregistrer un paiement</Button>} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Date</TableHead>
                <TableHead>Facture</TableHead>
                <TableHead className="hidden md:table-cell">Mode</TableHead>
                <TableHead className="hidden lg:table-cell">Saisi par</TableHead>
                <TableHead className="pr-4 text-right">Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map((p) => {
                const inv = invById.get(p.invoiceId)
                return (
                  <TableRow key={p.id}>
                    <TableCell className="num pl-4">{fmtDate(p.date)}</TableCell>
                    <TableCell className="whitespace-normal">
                      {inv ? (
                        <Link href={`/factures/${inv.id}`} className="num font-medium hover:underline">
                          {inv.number}
                        </Link>
                      ) : (
                        "—"
                      )}
                      <p className="text-xs text-muted-foreground">{inv?.snapshot.client}{p.note ? ` · ${p.note}` : ""}</p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{METHOD_LABEL[p.method]}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Pill tone={p.createdBy === "demarcheur" ? "neutral" : "green"}>{ROLE_LABEL[p.createdBy]}</Pill>
                    </TableCell>
                    <TableCell className="num pr-4 text-right font-medium">{fmtFCFA(p.amount)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <Pagination p={pg} noun="paiements" className="border-t px-4" />
        </div>
      )}

      <PaymentDialog open={open} onOpenChange={setOpen} state={state} today={today} />
    </>
  )
}
