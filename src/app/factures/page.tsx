"use client"

import Link from "next/link"
import { RevenueTabs } from "@/components/section-tabs"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { FileText, Search } from "lucide-react"
import { useApp } from "@/components/app-context"
import { TotalsStrip } from "@/components/totals-strip"
import { EmptyState, MobileRow, NativeSelect, OverdueTag, PageHeader, Segmented, StatusBadge } from "@/components/ui-kit"
import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { figuresIndex, isOverdue } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { cn } from "@/lib/utils"

type Filter = "toutes" | "impayee" | "partielle" | "payee" | "retard"

export default function FacturesPage() {
  const { state, today } = useApp()
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>("toutes")
  const [propertyId, setPropertyId] = useState("")
  const [q, setQ] = useState("")
  const figs = useMemo(() => figuresIndex(state), [state])

  const rows = useMemo(
    () =>
      state.invoices
        .map((i) => ({ i, f: figs.get(i.id)!, late: isOverdue(i, figs.get(i.id)!, today) }))
        .sort((a, b) => b.i.issuedAt.localeCompare(a.i.issuedAt) || b.i.number.localeCompare(a.i.number)),
    [state.invoices, figs, today],
  )
  const count = (f: Filter) => (f === "toutes" ? rows.length : f === "retard" ? rows.filter((r) => r.late).length : rows.filter((r) => r.f.status === f).length)

  const shown = rows.filter(({ i, f, late }) => {
    if (filter === "retard" ? !late : filter !== "toutes" && f.status !== filter) return false
    if (propertyId && i.propertyId !== propertyId) return false
    const t = q.trim().toLowerCase()
    return !t || i.number.toLowerCase().includes(t) || i.snapshot.client.toLowerCase().includes(t)
  })

  const totals = shown.reduce((a, { f }) => ({ billed: a.billed + f.total, paid: a.paid + f.paid, rest: a.rest + f.balance }), { billed: 0, paid: 0, rest: 0 })

  const pg = usePagination(shown, `${filter}|${propertyId}|${q}`)

  return (
    <>
      <RevenueTabs />
      <PageHeader title="Factures" />

      <TotalsStrip items={[{ label: filter === "toutes" && !q && !propertyId ? "Facturé" : "Facturé (sélection)", value: totals.billed, dot: "bg-billed" }, { label: "Reste à payer", value: totals.rest, dot: "bg-due" }]} />

      <div className="mb-4 space-y-3">
        <div className="relative overflow-x-auto pb-1">
          <Segmented<Filter>
            label="Filtrer par statut"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "toutes", label: `Toutes (${count("toutes")})` },
              { value: "impayee", label: `Impayées (${count("impayee")})` },
              { value: "partielle", label: `Partielles (${count("partielle")})` },
              { value: "payee", label: `Payées (${count("payee")})` },
              { value: "retard", label: `En retard (${count("retard")})` },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Client ou numéro" aria-label="Rechercher une facture" className="pl-9" />
          </div>
          <NativeSelect value={propertyId} onChange={(e) => setPropertyId(e.target.value)} aria-label="Filtrer par logement" className="sm:w-64">
            <option value="">Tous les logements</option>
            {state.properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={rows.length === 0 ? "Aucune facture émise" : "Aucune facture ne correspond"}
          action={rows.length === 0 ? <Link href="/locations" className={cn(buttonVariants())}>Voir les locations</Link> : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {pg.items.map(({ i, f, late }) => (
              <MobileRow
                key={i.id}
                onClick={() => router.push(`/factures/${i.id}`)}
                title={<span className="num">{i.number}</span>}
                sub={i.snapshot.client}
                amount={fmtFCFA(f.total)}
                aside={
                  <span className="flex flex-col items-end gap-1">
                    <StatusBadge status={f.status} />
                    {late && <OverdueTag />}
                  </span>
                }
              />
            ))}
          </ul>
          <Table className="max-md:hidden">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Facture</TableHead>
                <TableHead className="hidden sm:table-cell">Client</TableHead>
                <TableHead className="hidden lg:table-cell">Logement</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="hidden text-right md:table-cell">Reste</TableHead>
                <TableHead className="text-right">Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map(({ i, f, late }) => (
                <TableRow key={i.id} className="cursor-pointer" onClick={() => router.push(`/factures/${i.id}`)}>
                  <TableCell className="whitespace-normal">
                    <Link href={`/factures/${i.id}`} className="num whitespace-nowrap font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {i.number}
                    </Link>
                    <p className="mt-0.5 text-[14px] text-muted-foreground sm:hidden">{i.snapshot.client}</p>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{i.snapshot.client}</TableCell>
                  <TableCell className="hidden lg:table-cell">{i.snapshot.propertyName}</TableCell>
                  <TableCell className="num text-right text-[16px] sm:text-[17px] font-medium">{fmtFCFA(f.total)}</TableCell>
                  <TableCell className={cn("num hidden text-right text-[16px] sm:text-[17px] md:table-cell", f.balance === 0 && "text-muted-foreground")}>{fmtFCFA(f.balance)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={f.status} className="max-sm:max-w-[88px] max-sm:whitespace-normal max-sm:text-left max-sm:leading-tight" />
                      {late && <OverdueTag />}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination p={pg} noun="factures" className="border-t px-4" />
        </div>
      )}
    </>
  )
}
