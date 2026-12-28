"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Paperclip, Plus, ReceiptText, Search } from "lucide-react"
import { useApp } from "@/components/app-context"
import { ExpenseFormDialog } from "@/components/expense-form"
import { TotalsStrip } from "@/components/totals-strip"
import { EmptyState, ExpenseStatusBadge, NativeSelect, PageHeader, Segmented } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fmtDate } from "@/lib/dates"
import { expenseFiguresIndex } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { CATEGORY_LABEL, type ExpenseCategory, type PaymentStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

type Filter = "toutes" | PaymentStatus

export default function DepensesPage() {
  const { state, today } = useApp()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>("toutes")
  const [propertyId, setPropertyId] = useState("")
  const [category, setCategory] = useState<ExpenseCategory | "">("")
  const [q, setQ] = useState("")
  const figs = useMemo(() => expenseFiguresIndex(state), [state])
  const prop = useMemo(() => new Map(state.properties.map((p) => [p.id, p])), [state.properties])

  const rows = useMemo(
    () => state.expenses.map((e) => ({ e, f: figs.get(e.id)! })).sort((a, b) => b.e.date.localeCompare(a.e.date) || b.e.createdAt.localeCompare(a.e.createdAt)),
    [state.expenses, figs],
  )
  const count = (f: Filter) => (f === "toutes" ? rows.length : rows.filter((r) => r.f.status === f).length)
  const shown = rows.filter(({ e, f }) => {
    if (filter !== "toutes" && f.status !== filter) return false
    if (propertyId && e.propertyId !== propertyId) return false
    if (category && e.category !== category) return false
    const t = q.trim().toLowerCase()
    return !t || e.label.toLowerCase().includes(t)
  })
  const totals = shown.reduce((a, { f }) => ({ engaged: a.engaged + f.total, paid: a.paid + f.paid, rest: a.rest + f.balance }), { engaged: 0, paid: 0, rest: 0 })

  const pg = usePagination(shown, `${filter}|${propertyId}|${category}|${q}`)

  return (
    <>
      <PageHeader
        title="Dépenses"
        description="Ce que coûtent vos logements : charges, entretien, équipements. Une dépense peut être enregistrée avant d'être réglée, puis payée en plusieurs fois."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus aria-hidden /> Enregistrer une dépense
          </Button>
        }
      />
      <TotalsStrip
        billed={totals.engaged}
        collected={totals.paid}
        remaining={totals.rest}
        billedLabel="Montant engagé"
        collectedLabel="Montant payé"
        remainingLabel="Reste à payer"
        dots={["bg-billed", "bg-[#3d6db5]", "bg-due"]}
      />

      <div className="mb-4 space-y-3">
        <div className="relative overflow-x-auto pb-1">
          <Segmented<Filter>
            label="Filtrer par statut"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "toutes", label: `Toutes (${count("toutes")})` },
              { value: "impayee", label: `Non payées (${count("impayee")})` },
              { value: "partielle", label: `Partielles (${count("partielle")})` },
              { value: "payee", label: `Payées (${count("payee")})` },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un libellé" aria-label="Rechercher une dépense" className="h-9 pl-8" />
          </div>
          <NativeSelect value={propertyId} onChange={(e) => setPropertyId(e.target.value)} aria-label="Filtrer par logement" className="sm:w-64">
            <option value="">Tous les logements</option>
            {state.properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </NativeSelect>
          <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory | "")} aria-label="Filtrer par catégorie" className="sm:w-64">
            <option value="">Toutes les catégories</option>
            {(Object.keys(CATEGORY_LABEL) as ExpenseCategory[]).map((c) => (
              <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={<ReceiptText />}
          title={rows.length === 0 ? "Aucune dépense enregistrée" : "Aucune dépense ne correspond"}
          description={rows.length === 0 ? "Enregistrez une première dépense pour suivre ce que coûtent vos logements." : "Modifiez les filtres pour élargir la recherche."}
          action={rows.length === 0 ? <Button onClick={() => setOpen(true)}>Enregistrer une dépense</Button> : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Dépense</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Payé</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Reste</TableHead>
                <TableHead className="pr-4 text-right">Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map(({ e, f }) => (
                <TableRow key={e.id} className="cursor-pointer" onClick={() => router.push(`/depenses/${e.id}`)}>
                  <TableCell className="whitespace-normal pl-4">
                    <Link href={`/depenses/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="font-medium hover:underline">
                      {e.label}
                    </Link>
                    {e.receipt && <Paperclip className="ml-1.5 inline size-3 text-muted-foreground" aria-label="Justificatif joint" />}
                    <p className="text-xs text-muted-foreground">
                      {prop.get(e.propertyId)?.name} · {CATEGORY_LABEL[e.category]}
                    </p>
                    <p className="num text-xs text-muted-foreground md:hidden">{fmtDate(e.date)}</p>
                  </TableCell>
                  <TableCell className="num hidden md:table-cell">{fmtDate(e.date)}</TableCell>
                  <TableCell className="num text-right">{fmtFCFA(f.total)}</TableCell>
                  <TableCell className="num hidden text-right lg:table-cell">{fmtFCFA(f.paid)}</TableCell>
                  <TableCell className={cn("num hidden text-right sm:table-cell", f.balance > 0 && "font-medium")}>{fmtFCFA(f.balance)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <ExpenseStatusBadge status={f.status} className="max-sm:max-w-[92px] max-sm:whitespace-normal max-sm:text-left" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination p={pg} noun="dépenses" className="border-t px-4" />
        </div>
      )}

      <ExpenseFormDialog open={open} onOpenChange={setOpen} properties={state.properties} today={today} onCreated={(id) => router.push(`/depenses/${id}`)} />
    </>
  )
}
