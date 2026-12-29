"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, CircleCheck, FilePlus2, Info, TriangleAlert } from "lucide-react"
import { useApp } from "@/components/app-context"
import { CategoryBreakdown } from "@/components/cockpit/categories"
import { COLORS, EvolutionChart, FlowChart, Legend } from "@/components/cockpit/charts"
import { Delta } from "@/components/cockpit/kpi"
import { PeriodFilter } from "@/components/cockpit/period-filter"
import { Ranking } from "@/components/cockpit/ranking"
import { CockpitTabs } from "@/components/cockpit/tabs"
import { PageHeader, Panel } from "@/components/ui-kit"
import { buttonVariants } from "@/components/ui/button"
import { computeAnalytics, presetPeriod, type Period, type PresetKey } from "@/lib/analytics"
import { diffDays, fmtDateLong, isValidISO } from "@/lib/dates"
import { fmtFCFA } from "@/lib/format"
import { cn } from "@/lib/utils"

type Tab = "apercu" | "revenus" | "depenses" | "logements"

export default function DashboardPage() {
  const { state, today } = useApp()
  const [preset, setPreset] = useState<PresetKey>("12m")
  const [lastPreset, setLastPreset] = useState<Exclude<PresetKey, "custom">>("12m")
  const [custom, setCustom] = useState<Period>(() => presetPeriod("12m", today))
  const [propertyId, setPropertyId] = useState("")
  const [tab, setTab] = useState<Tab>("apercu")

  // Période effective : un intervalle personnalisé invalide ne remplace jamais le dernier choix valide.
  let customError: string | null = null
  if (preset === "custom") {
    if (!isValidISO(custom.from) || !isValidISO(custom.to)) customError = "Renseignez les deux dates."
    else if (custom.from > custom.to) customError = "La date de début doit précéder la date de fin."
    else if (custom.to > today) customError = "La fin de période ne peut pas être dans le futur."
    else if (diffDays(custom.from, custom.to) > 1100) customError = "Période limitée à 3 ans."
  }
  const period: Period = preset === "custom" ? (customError ? presetPeriod(lastPreset, today) : custom) : presetPeriod(preset, today)

  const scope = propertyId ? [propertyId] : null
  const a = useMemo(() => computeAnalytics(state, period, scope, today), [state, period.from, period.to, propertyId, today]) // eslint-disable-line react-hooks/exhaustive-deps

  function choosePreset(p: PresetKey) {
    if (p === "custom") setCustom(period)
    else setLastPreset(p)
    setPreset(p)
  }

  // Locations commencées sans facture : une action concrète pour le propriétaire
  const toInvoice = useMemo(() => {
    const invoiced = new Set(state.invoices.map((i) => i.rentalId))
    return state.rentals.filter((r) => (!propertyId || r.propertyId === propertyId) && r.start <= today && !invoiced.has(r.id)).length
  }, [state, propertyId, today])

  const periodLabel = `${fmtDateLong(a.period.from)} – ${fmtDateLong(a.period.to)} · ${a.days} jours`
  const noData = a.invoicesCount === 0 && a.paymentsCount === 0 && a.expensesCount === 0
  const money = (n: number) => (n < 0 ? `− ${fmtFCFA(-n)}` : fmtFCFA(n))

  // Alertes nécessitant une action : uniquement déduites des données courantes
  const alerts: { label: string; detail: string; href?: string }[] = []
  if (a.overdueCount > 0) alerts.push({ label: `${a.overdueCount} facture${a.overdueCount > 1 ? "s" : ""} en retard`, detail: `${fmtFCFA(a.overdueAmount)} à relancer`, href: "/factures" })
  if (a.payablesCount > 0) alerts.push({ label: `${a.payablesCount} dépense${a.payablesCount > 1 ? "s" : ""} à régler`, detail: `${fmtFCFA(a.payablesTotal)} dus aux prestataires`, href: "/depenses" })
  if (toInvoice > 0) alerts.push({ label: `${toInvoice} location${toInvoice > 1 ? "s" : ""} à facturer`, detail: "Séjours commencés sans facture", href: "/locations" })
  if (a.net < 0) alerts.push({ label: "Solde des flux négatif", detail: `Les dépenses payées dépassent les encaissements de ${fmtFCFA(-a.net)}` })

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        actions={
          <Link href="/locations/nouvelle" className={cn(buttonVariants())}>
            <FilePlus2 aria-hidden /> Nouvelle location
          </Link>
        }
      />

      <PeriodFilter
        preset={preset}
        onPreset={choosePreset}
        from={custom.from}
        to={custom.to}
        today={today}
        onFrom={(v) => setCustom((c) => ({ ...c, from: v }))}
        onTo={(v) => setCustom((c) => ({ ...c, to: v }))}
        error={customError}
        properties={state.properties}
        propertyId={propertyId}
        onProperty={setPropertyId}
      />
      <p className="-mt-2 mb-4 text-xs text-muted-foreground">
        {periodLabel}
        {propertyId && <> · {state.properties.find((p) => p.id === propertyId)?.name}</>}
        {customError && <span className="text-destructive"> · dernière période valide affichée</span>}
      </p>

      <CockpitTabs<Tab>
        idPrefix="cockpit"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "apercu", label: "Vue d'ensemble", short: "Ensemble" },
          { value: "revenus", label: "Revenus" },
          { value: "depenses", label: "Dépenses" },
          { value: "logements", label: "Performance des logements", short: "Logements" },
        ]}
      />

      {noData && (
        <div role="status" className="mb-5 flex items-start gap-2 rounded-lg bg-secondary px-3 py-2.5 text-[14px] text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> Aucune opération sur cette période. Choisissez une période plus large ou un autre logement.
        </div>
      )}

      <div role="tabpanel" id={`cockpit-panel-${tab}`} aria-labelledby={`cockpit-tab-${tab}`} tabIndex={0} className="outline-none">
        {tab === "apercu" && (
          <div className="space-y-5">
            <Figures>
              <Figure label="Encaissé" color={COLORS.collected} value={fmtFCFA(a.collected)} note={<Delta value={a.collectedDelta} label="vs période précédente" />} />
              <Figure label="Dépenses payées" color={COLORS.out} value={fmtFCFA(a.expensesPaid)} note={<Delta value={a.spentDelta} label="vs période précédente" neutral />} />
              <Figure label="Solde des flux" color={COLORS.net} value={money(a.net)} negative={a.net < 0} note="Encaissé − dépenses payées" />
              <Figure label="Reste à encaisser" color={COLORS.due} value={fmtFCFA(a.outstanding)} note={a.overdueCount > 0 ? `dont ${fmtFCFA(a.overdueAmount)} en retard` : "Factures de la période"} warn={a.overdueCount > 0} />
            </Figures>
            <p className="-mt-2 flex items-start gap-1.5 text-[14px] text-muted-foreground">
              <Info className="mt-1 size-3.5 shrink-0" aria-hidden />
              Calculé à partir des opérations enregistrées : ni solde bancaire, ni bénéfice comptable.
            </p>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
              <Panel title="Entrées et sorties">
                <div className="mb-3">
                  <Legend
                    items={[
                      { label: "Encaissé", color: COLORS.collected },
                      { label: "Dépenses payées", color: COLORS.out },
                    ]}
                  />
                </div>
                <FlowChart buckets={a.buckets} />
              </Panel>

              <Panel title="À surveiller">
                {alerts.length === 0 ? (
                  <p className="flex items-start gap-2 text-[15px] text-muted-foreground">
                    <CircleCheck className="mt-1 size-4 shrink-0 text-primary" aria-hidden /> Rien d&apos;urgent.
                  </p>
                ) : (
                  <ul className="-mx-2 space-y-0.5">
                    {alerts.map((x) => {
                      const inner = (
                        <>
                          <TriangleAlert className="mt-1 size-4 shrink-0 text-[#96600c]" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-medium">{x.label}</span>
                            <span className="block text-[14px] text-muted-foreground">{x.detail}</span>
                          </span>
                        </>
                      )
                      return (
                        <li key={x.label}>
                          {x.href ? (
                            <Link href={x.href} className="group flex items-start gap-2.5 rounded-lg px-2 py-2.5 leading-snug hover:bg-secondary/60">
                              {inner}
                              <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                            </Link>
                          ) : (
                            <div className="flex items-start gap-2.5 px-2 py-2.5 leading-snug">{inner}</div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        )}

        {tab === "revenus" && (
          <div className="space-y-5">
            <Figures cols={3}>
              <Figure label="Facturé" color={COLORS.billed} value={fmtFCFA(a.billed)} note={`${a.invoicesCount} facture${a.invoicesCount > 1 ? "s" : ""} émise${a.invoicesCount > 1 ? "s" : ""}`} />
              <Figure label="Encaissé" color={COLORS.collected} value={fmtFCFA(a.collected)} note="Paiements reçus sur la période" />
              <Figure label="Reste à encaisser" color={COLORS.due} value={fmtFCFA(a.outstanding)} note={a.overdueCount > 0 ? `dont ${fmtFCFA(a.overdueAmount)} en retard` : "Aucun retard"} warn={a.overdueCount > 0} />
            </Figures>
            <Panel title="Facturé et encaissé">
              <div className="mb-3">
                <Legend
                  items={[
                    { label: "Facturé", color: COLORS.billed },
                    { label: "Encaissé", color: COLORS.collected },
                  ]}
                />
              </div>
              <EvolutionChart buckets={a.buckets} />
            </Panel>
          </div>
        )}

        {tab === "depenses" && (
          <div className="space-y-5">
            <Figures cols={3}>
              <Figure label="Dépenses enregistrées" color={COLORS.billed} value={fmtFCFA(a.expensesEngaged)} note={`${a.expensesCount} dépense${a.expensesCount > 1 ? "s" : ""}`} />
              <Figure label="Dépenses payées" color={COLORS.out} value={fmtFCFA(a.expensesPaid)} note="Règlements effectués sur la période" />
              <Figure label="Reste à payer" color="#bccde7" value={fmtFCFA(a.expensesOutstanding)} note="Dépenses de la période non soldées" />
            </Figures>
            <Panel title="Répartition par catégorie">
              <CategoryBreakdown rows={a.categories} />
            </Panel>
          </div>
        )}

        {tab === "logements" && (
          <Panel title="Classement des logements" description="Classés par encaissements. Solde des flux = encaissé − dépenses payées.">
            <Ranking rows={a.rows} />
          </Panel>
        )}
      </div>
    </>
  )
}

function Figures({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 }) {
  return (
    <section aria-label="Chiffres essentiels" className={cn("grid grid-cols-2 divide-x divide-y rounded-xl border bg-card lg:divide-y-0", cols === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3 [&>*:first-child]:col-span-2 lg:[&>*:first-child]:col-span-1")}>
      {children}
    </section>
  )
}

function Figure({ label, color, value, note, hint, negative, warn }: { label: string; color: string; value: string; note: React.ReactNode; hint?: string; negative?: boolean; warn?: boolean }) {
  return (
    <div className="p-4 sm:p-5" title={hint}>
      <p className="flex items-center gap-2 text-[14px] text-muted-foreground">
        <span className="size-2 rounded-sm" style={{ background: color }} aria-hidden /> {label}
      </p>
      <p className={cn("num mt-2 text-[20px] font-medium leading-tight tracking-tight min-[430px]:text-[24px] xl:text-[26px]", negative && "text-[#8f2a22]")}>{value}</p>
      <div className={cn("mt-1 text-[14px]", warn ? "text-[#8f2a22]" : "text-muted-foreground")}>{note}</div>
    </div>
  )
}
