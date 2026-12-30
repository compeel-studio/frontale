"use client"

import Link from "next/link"
import { RevenueTabs } from "@/components/section-tabs"
import { useEffect, useMemo, useState } from "react"
import { CalendarRange, FilePlus2, Plus, Search } from "lucide-react"
import { toast } from "sonner"
import { useApp } from "@/components/app-context"
import { EmptyState, MobileRow, NativeSelect, PageHeader, Segmented, StatusBadge } from "@/components/ui-kit"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fmtDate } from "@/lib/dates"
import { figuresIndex, rentalPhase } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { createInvoice } from "@/lib/store"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"

import { cn } from "@/lib/utils"

type Phase = "toutes" | "en_cours" | "a_venir" | "terminee" | "a_facturer"

export default function LocationsPage() {
  const { state, today } = useApp()
  const [phase, setPhase] = useState<Phase>("toutes")
  const [propertyId, setPropertyId] = useState("")
  // Arrivée depuis la fiche d'un logement : ?logement=…
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("logement")
    if (id) setPropertyId(id) // eslint-disable-line react-hooks/set-state-in-effect
  }, [])
  const [q, setQ] = useState("")

  const figs = useMemo(() => figuresIndex(state), [state])
  const invoiceByRental = useMemo(() => new Map(state.invoices.map((i) => [i.rentalId, i])), [state.invoices])
  const propName = useMemo(() => new Map(state.properties.map((p) => [p.id, p])), [state.properties])

  const all = useMemo(
    () =>
      state.rentals
        .map((r) => ({ r, phase: rentalPhase(r, today), invoice: invoiceByRental.get(r.id) }))
        .sort((a, b) => b.r.start.localeCompare(a.r.start)),
    [state.rentals, today, invoiceByRental],
  )
  const count = (p: Phase) => (p === "toutes" ? all.length : p === "a_facturer" ? all.filter((x) => !x.invoice).length : all.filter((x) => x.phase === p).length)

  const shown = all.filter((x) => {
    if (phase === "a_facturer" ? !!x.invoice : phase !== "toutes" && x.phase !== phase) return false
    if (propertyId && x.r.propertyId !== propertyId) return false
    const t = q.trim().toLowerCase()
    return !t || x.r.client.toLowerCase().includes(t)
  })

  const pg = usePagination(shown, `${phase}|${propertyId}|${q}`)

  return (
    <>
      <RevenueTabs />
      <PageHeader
        title="Locations"
        actions={
          <>
          <Link href="/locations/nouvelle" className={cn(buttonVariants())}>
            <Plus aria-hidden /> Nouvelle location
          </Link>
          </>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="relative overflow-x-auto pb-1">
          <Segmented<Phase>
            label="Filtrer par état"
            value={phase}
            onChange={setPhase}
            options={[
              { value: "toutes", label: `Toutes (${count("toutes")})` },
              { value: "en_cours", label: `En cours (${count("en_cours")})` },
              { value: "a_venir", label: `À venir (${count("a_venir")})` },
              { value: "terminee", label: `Terminées (${count("terminee")})` },
              { value: "a_facturer", label: `À facturer (${count("a_facturer")})` },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client" aria-label="Rechercher un client" className="pl-9" />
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
          icon={<CalendarRange />}
          title={all.length === 0 ? "Aucune location enregistrée" : "Aucune location ne correspond"}
          action={all.length === 0 ? <Link href="/locations/nouvelle" className={cn(buttonVariants())}>Nouvelle location</Link> : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {pg.items.map(({ r, invoice }) => (
              <MobileRow
                key={r.id}
                title={<Link href={`/locations/${r.id}`}>{r.client}</Link>}
                sub={<>{propName.get(r.propertyId)?.name}<br />{fmtDate(r.start)} → {fmtDate(r.end)}</>}
                amount={fmtFCFA(r.total)}
                aside={
                  invoice ? (
                    <Link href={`/factures/${invoice.id}`} aria-label={`Facture ${invoice.number}`} className="inline-flex min-h-[32px] items-center">
                      <StatusBadge status={figs.get(invoice.id)!.status} />
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const res = createInvoice(r.id)
                        if (res.ok) toast.success(`Facture ${res.value.number} générée`, { description: `${r.client} · ${fmtFCFA(r.total)}` })
                        else toast.error(res.error)
                      }}
                    >
                      <FilePlus2 aria-hidden /> Facturer
                    </Button>
                  )
                }
              />
            ))}
          </ul>
          <Table className="max-md:hidden">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Client</TableHead>
                <TableHead className="hidden md:table-cell">Logement</TableHead>
                <TableHead className="hidden lg:table-cell">Séjour</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Facture</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.items.map(({ r, invoice }) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-normal">
                    <Link href={`/locations/${r.id}`} className="font-medium hover:underline">
                      {r.client}
                    </Link>
                    <p className="num mt-0.5 text-[14px] text-muted-foreground lg:hidden">
                      <span className="md:hidden">{propName.get(r.propertyId)?.name} · </span>
                      {fmtDate(r.start)} → {fmtDate(r.end)}
                    </p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{propName.get(r.propertyId)?.name}</TableCell>
                  <TableCell className="num hidden lg:table-cell">
                    {fmtDate(r.start)} → {fmtDate(r.end)}
                  </TableCell>
                  <TableCell className="num text-right text-[16px] sm:text-[17px] font-medium">{fmtFCFA(r.total)}</TableCell>
                  <TableCell className="text-right">
                    {invoice ? (
                      <Link href={`/factures/${invoice.id}`} className="inline-flex" aria-label={`Facture ${invoice.number}`}>
                        <StatusBadge status={figs.get(invoice.id)!.status} className="max-sm:max-w-[88px] max-sm:whitespace-normal max-sm:text-left max-sm:leading-tight" />
                      </Link>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const res = createInvoice(r.id)
                          if (res.ok) toast.success(`Facture ${res.value.number} générée`, { description: `${r.client} · ${fmtFCFA(r.total)}` })
                          else toast.error(res.error)
                        }}
                      >
                        <FilePlus2 aria-hidden /> Facturer
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination p={pg} noun="locations" className="border-t px-4" />
        </div>
      )}
    </>
  )
}
