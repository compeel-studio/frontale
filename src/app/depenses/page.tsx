"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { Plus, ReceiptText, Search } from "lucide-react"
import { useApp } from "@/components/app-context"
import { ExpenseFormDialog } from "@/components/expense-form"
import { TotalsStrip } from "@/components/totals-strip"
import { EmptyState, ExpenseStatusBadge, MobileRow, NativeSelect, PageHeader, Segmented } from "@/components/ui-kit"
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
  // Arrivée depuis la fiche d'un logement : ?logement=…
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("logement")
    if (id) setPropertyId(id) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])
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
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus aria-hidden /> Enregistrer une dépense
          </Button>
        }
      />
      <TotalsStrip items={[{ label: "Engagé", value: totals.engaged, dot: "bg-billed" }, { label: "Reste à payer", value: totals.rest, dot: "bg-due" }]} />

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
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un libellé" aria-label="Rechercher une dépense" className="pl-9" />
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
          action={rows.length === 0 ? <Button onClick={() => setOpen(true)}>Enregistrer une dépense</Button> : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {pg.items.map(({ e, f }) => (
              <MobileRow
                key={e.id}
                onClick={() => router.push(`/depenses/${e.id}`)}
                title={e.label}
                sub={<>{prop.get(e.propertyId)?.name} · {fmtDate(e.date)}</>}
                amount={fmtFCFA(f.total)}
                aside={<ExpenseStatusBadge status={f.status} />}
              />
            ))}
          </ul>
          <Table className="max-md:hidden">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Dépense</TableHead>
                <TableHead className="hidden lg:table-cell">Logement</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Reste</TableHead>
                <TableHead className="text-right">Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map(({ e, f }) => (
                <TableRow key={e.id} className="cursor-pointer" onClick={() => router.push(`/depenses/${e.id}`)}>
                  <TableCell className="whitespace-normal">
                    <Link href={`/depenses/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="font-medium hover:underline">
                      {e.label}
                    </Link>
                    <p className="mt-0.5 text-[14px] text-muted-foreground lg:hidden">{prop.get(e.propertyId)?.name}</p>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{prop.get(e.propertyId)?.name}</TableCell>
                  <TableCell className="num hidden md:table-cell">{fmtDate(e.date)}</TableCell>
                  <TableCell className="num text-right text-[16px] sm:text-[17px] font-medium">{fmtFCFA(f.total)}</TableCell>
                  <TableCell className={cn("num hidden text-right text-[16px] sm:text-[17px] sm:table-cell", f.balance === 0 && "text-muted-foreground")}>{fmtFCFA(f.balance)}</TableCell>
                  <TableCell className="text-right">
                    <ExpenseStatusBadge status={f.status} className="max-sm:max-w-[88px] max-sm:whitespace-normal max-sm:text-left max-sm:leading-tight" />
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
