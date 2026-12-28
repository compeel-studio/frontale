"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { Building2, CalendarPlus, Pencil, Plus, Search } from "lucide-react"
import { useApp } from "@/components/app-context"
import { PropertyFormDialog } from "@/components/property-form"
import { EmptyState, PageHeader, Pill, Segmented } from "@/components/ui-kit"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { fmtDateLong } from "@/lib/dates"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { propertyAvailability } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { TYPE_LABEL, UNIT_LABEL, type Property } from "@/lib/types"
import { cn } from "@/lib/utils"

type Filter = "tous" | "occupes" | "disponibles"

export default function LogementsPage() {
  const { state, today } = useApp()
  const [filter, setFilter] = useState<Filter>("tous")
  const [q, setQ] = useState("")
  const [dialog, setDialog] = useState<{ open: boolean; property: Property | null }>({ open: false, property: null })

  const items = useMemo(
    () =>
      state.properties.map((p) => ({ p, a: propertyAvailability(p.id, state.rentals, today) })).sort((x, y) => x.p.ref.localeCompare(y.p.ref)),
    [state.properties, state.rentals, today],
  )
  const occupied = items.filter((i) => i.a.occupied).length

  const shown = items.filter(({ p, a }) => {
    if (filter === "occupes" && !a.occupied) return false
    if (filter === "disponibles" && a.occupied) return false
    const t = q.trim().toLowerCase()
    return !t || p.name.toLowerCase().includes(t) || p.ref.toLowerCase().includes(t)
  })

  const pg = usePagination(shown, `${filter}|${q}`)

  return (
    <>
      <PageHeader
        title="Logements"
        description={`${items.length} logements · ${occupied} occupés · ${items.length - occupied} disponibles aujourd'hui. La disponibilité est calculée à partir des locations.`}
        actions={
          <Button onClick={() => setDialog({ open: true, property: null })}>
            <Plus aria-hidden /> Ajouter un logement
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented<Filter>
          label="Filtrer par disponibilité"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "tous", label: `Tous (${items.length})` },
            { value: "occupes", label: `Occupés (${occupied})` },
            { value: "disponibles", label: `Disponibles (${items.length - occupied})` },
          ]}
        />
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un logement" aria-label="Rechercher un logement" className="h-9 pl-8" />
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={<Building2 />}
          title={items.length === 0 ? "Aucun logement enregistré" : "Aucun logement ne correspond"}
          description={items.length === 0 ? "Ajoutez votre premier logement pour pouvoir enregistrer des locations." : "Modifiez le filtre ou la recherche."}
          action={items.length === 0 ? <Button onClick={() => setDialog({ open: true, property: null })}>Ajouter un logement</Button> : undefined}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {pg.items.map(({ p, a }) => (
            <li key={p.id} className="flex flex-col rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-medium">{p.name}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {p.ref} · {TYPE_LABEL[p.type]}
                  </p>
                </div>
                {a.occupied ? <Pill tone="amber">Occupé</Pill> : <Pill tone="green">Disponible</Pill>}
              </div>

              <p className="num mt-4 text-lg font-medium">
                {fmtFCFA(p.rate)} <span className="text-sm font-normal text-muted-foreground">/ {UNIT_LABEL[p.unit]}</span>
              </p>

              <p className="mt-2 min-h-10 text-[13px] leading-snug text-muted-foreground">
                {a.occupied ? (
                  <>
                    Occupé par <span className="text-foreground">{a.current!.client}</span> jusqu&apos;au {fmtDateLong(a.current!.end)}.
                  </>
                ) : a.next ? (
                  <>Prochaine arrivée le {fmtDateLong(a.next.start)}.</>
                ) : (
                  "Aucune location à venir."
                )}
              </p>
              {p.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>}

              <div className="mt-4 flex items-center gap-2 border-t pt-3">
                <Link href={`/locations/nouvelle?logement=${p.id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                  <CalendarPlus aria-hidden /> Nouvelle location
                </Link>
                <Button variant="ghost" size="sm" onClick={() => setDialog({ open: true, property: p })}>
                  <Pencil aria-hidden /> Modifier
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {shown.length > 0 && <Pagination p={pg} noun="logements" />}

      <PropertyFormDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} property={dialog.property} all={state.properties} />
    </>
  )
}
