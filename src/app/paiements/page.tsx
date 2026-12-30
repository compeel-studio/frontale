"use client"

import Link from "next/link"
import { RevenueTabs } from "@/components/section-tabs"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Banknote, Plus } from "lucide-react"
import { useApp } from "@/components/app-context"
import { PaymentDialog } from "@/components/payment-dialog"
import { EmptyState, MobileRow, NativeSelect, PageHeader } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fmtDate } from "@/lib/dates"
import { fmtFCFA } from "@/lib/format"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { METHOD_LABEL, type PaymentMethod } from "@/lib/types"

export default function PaiementsPage() {
  const { state, today } = useApp()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState<PaymentMethod | "">("")
  const invById = useMemo(() => new Map(state.invoices.map((i) => [i.id, i])), [state.invoices])

  const rows = [...state.payments]
    .filter((p) => !method || p.method === method)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))

  const pg = usePagination(rows, method)

  return (
    <>
      <RevenueTabs />
      <PageHeader
        title="Paiements"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus aria-hidden /> Enregistrer un paiement
          </Button>
        }
      />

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
        <EmptyState icon={<Banknote />} title="Aucun paiement enregistré" action={<Button onClick={() => setOpen(true)}>Enregistrer un paiement</Button>} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {pg.items.map((p) => {
              const inv = invById.get(p.invoiceId)
              return (
                <MobileRow
                  key={p.id}
                  title={inv?.snapshot.client ?? "—"}
                  sub={<>{fmtDate(p.date)} · {METHOD_LABEL[p.method]}{inv ? ` · ${inv.number}` : ""}</>}
                  amount={fmtFCFA(p.amount)}
                  onClick={inv ? () => router.push(`/factures/${inv.id}`) : undefined}
                />
              )
            })}
          </ul>
          <Table className="max-md:hidden">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="hidden sm:table-cell">Facture</TableHead>
                <TableHead className="hidden md:table-cell">Mode</TableHead>
                <TableHead className="text-right">Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map((p) => {
                const inv = invById.get(p.invoiceId)
                return (
                  <TableRow key={p.id}>
                    <TableCell className="num">{fmtDate(p.date)}</TableCell>
                    <TableCell className="whitespace-normal">
                      {inv?.snapshot.client ?? "—"}
                      {inv && (
                        <Link href={`/factures/${inv.id}`} className="num mt-0.5 block text-[14px] text-muted-foreground hover:underline sm:hidden">
                          {inv.number}
                        </Link>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {inv ? (
                        <Link href={`/factures/${inv.id}`} className="num font-medium hover:underline">
                          {inv.number}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{METHOD_LABEL[p.method]}</TableCell>
                    <TableCell className="num text-right text-[16px] sm:text-[17px] font-medium">{fmtFCFA(p.amount)}</TableCell>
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
