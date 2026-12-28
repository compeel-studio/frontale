"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { FileText, Search } from "lucide-react"
import { useApp } from "@/components/app-context"
import { TotalsStrip } from "@/components/totals-strip"
import { EmptyState, NativeSelect, OverdueTag, PageHeader, Segmented, StatusBadge } from "@/components/ui-kit"
import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fmtDate } from "@/lib/dates"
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
      <PageHeader title="Factures" description="Chaque facture conserve les montants du jour de son émission, même si le tarif du logement change ensuite." />

      <TotalsStrip billed={totals.billed} collected={totals.paid} remaining={totals.rest} billedLabel={filter === "toutes" && !q && !propertyId ? "Total facturé" : "Facturé (sélection)"} collectedLabel="Encaissé déclaré" remainingLabel="Reste à payer" />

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
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Client ou numéro" aria-label="Rechercher une facture" className="h-9 pl-8" />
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
          description={rows.length === 0 ? "Les factures se génèrent à partir d'une location." : "Modifiez les filtres pour élargir la recherche."}
          action={rows.length === 0 ? <Link href="/locations" className={cn(buttonVariants())}>Voir les locations</Link> : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Facture</TableHead>
                <TableHead className="hidden md:table-cell">Émise le</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Encaissé</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Reste</TableHead>
                <TableHead className="pr-4 text-right">Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map(({ i, f, late }) => (
                <TableRow key={i.id} className="cursor-pointer" onClick={() => router.push(`/factures/${i.id}`)}>
                  <TableCell className="whitespace-normal pl-4">
                    <Link href={`/factures/${i.id}`} className="num font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {i.number}
                    </Link>
                    <p className="text-[13px]">{i.snapshot.client}</p>
                    <p className="text-xs text-muted-foreground">{i.snapshot.propertyName}</p>
                  </TableCell>
                  <TableCell className="num hidden md:table-cell">{fmtDate(i.issuedAt)}</TableCell>
                  <TableCell className="num text-right">{fmtFCFA(f.total)}</TableCell>
                  <TableCell className="num hidden text-right lg:table-cell">{fmtFCFA(f.paid)}</TableCell>
                  <TableCell className={cn("num hidden text-right sm:table-cell", f.balance > 0 && "font-medium")}>{fmtFCFA(f.balance)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={f.status} className="max-sm:max-w-[92px] max-sm:whitespace-normal max-sm:text-left" />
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
