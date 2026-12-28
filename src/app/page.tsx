"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, BedDouble, CalendarCheck2, FilePlus2, Info, TrendingUp, TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import { useApp } from "@/components/app-context"
import { CategoryBreakdown } from "@/components/cockpit/categories"
import { COLORS, EvolutionChart, FlowChart, Legend } from "@/components/cockpit/charts"
import { Compare, togglePick, type Pick } from "@/components/cockpit/compare"
import { Delta, KpiTile } from "@/components/cockpit/kpi"
import { PeriodFilter } from "@/components/cockpit/period-filter"
import { PropertySheet } from "@/components/cockpit/property-sheet"
import { Ranking } from "@/components/cockpit/ranking"
import { PageHeader, Panel, Segmented, StatusBadge } from "@/components/ui-kit"
import { buttonVariants } from "@/components/ui/button"
import { computeAnalytics, presetPeriod, type Period, type PresetKey } from "@/lib/analytics"
import { addDays, diffDays, fmtDate, fmtDateLong, fmtDayMonth, isValidISO, isoDay } from "@/lib/dates"
import { figuresIndex, propertyAvailability, rentalPhase } from "@/lib/finance"
import { fmtFCFA, fmtPct } from "@/lib/format"
import { ROLE_LABEL } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function DashboardPage() {
  const { state, today } = useApp()
  const [preset, setPreset] = useState<PresetKey>("12m")
  const [lastPreset, setLastPreset] = useState<Exclude<PresetKey, "custom">>("12m")
  const [custom, setCustom] = useState<Period>(() => presetPeriod("12m", today))
  const [propertyId, setPropertyId] = useState("")
  const [evoMode, setEvoMode] = useState<"flux" | "solde" | "facturation" | "tableau">("flux")
  const [cmp, setCmp] = useState<Pick[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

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
  const figs = useMemo(() => figuresIndex(state), [state])

  const picks: Pick[] = cmp ?? a.rows.slice(0, 2).map((r, i) => ({ id: r.property.id, slot: i }))

  function choosePreset(p: PresetKey) {
    if (p === "custom") setCustom(period)
    else setLastPreset(p)
    setPreset(p)
  }

  // Parc et opérations du jour : calculés avec les mêmes données
  const parc = useMemo(() => {
    const props = propertyId ? state.properties.filter((p) => p.id === propertyId) : state.properties
    const occupied = props.filter((p) => propertyAvailability(p.id, state.rentals, today).occupied).length
    const rentals = state.rentals.filter((r) => !propertyId || r.propertyId === propertyId)
    const inProgress = rentals.filter((r) => rentalPhase(r, today) === "en_cours").length
    const invoiced = new Set(state.invoices.map((i) => i.rentalId))
    const toInvoice = rentals.filter((r) => r.start <= today && !invoiced.has(r.id)).length
    return { total: props.length, occupied, available: props.length - occupied, inProgress, toInvoice }
  }, [state, propertyId, today])

  const recent = useMemo(
    () =>
      state.invoices
        .filter((i) => !propertyId || i.propertyId === propertyId)
        .sort((x, y) => y.issuedAt.localeCompare(x.issuedAt) || y.createdAt.localeCompare(x.createdAt))
        .slice(0, 6),
    [state.invoices, propertyId],
  )

  const activity = useMemo(() => {
    const byProp = new Map(state.properties.map((p) => [p.id, p.name]))
    const invById = new Map(state.invoices.map((i) => [i.id, i]))
    const expById = new Map(state.expenses.map((e) => [e.id, e]))
    const items = [
      ...state.rentals.map((r) => ({ at: r.createdAt, by: r.createdBy, href: `/locations/${r.id}`, text: `Location enregistrée · ${r.client}, ${byProp.get(r.propertyId) ?? ""}`, amount: r.total })),
      ...state.invoices.map((i) => ({ at: i.createdAt, by: i.createdBy, href: `/factures/${i.id}`, text: `Facture ${i.number} émise · ${i.snapshot.client}`, amount: i.snapshot.total })),
      ...state.payments.map((p) => ({ at: p.createdAt, by: p.createdBy, href: `/factures/${p.invoiceId}`, text: `Paiement reçu · ${invById.get(p.invoiceId)?.snapshot.client ?? ""}`, amount: p.amount })),
      ...state.expenses.map((e) => ({ at: e.createdAt, by: e.createdBy, href: `/depenses/${e.id}`, text: `Dépense enregistrée · ${e.label}`, amount: e.amount })),
      ...state.expensePayments.map((p) => ({ at: p.createdAt, by: p.createdBy, href: `/depenses/${p.expenseId}`, text: `Règlement de dépense · ${expById.get(p.expenseId)?.label ?? ""}`, amount: p.amount })),
    ]
    return items.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 7)
  }, [state])

  const periodLabel = `${fmtDateLong(a.period.from)} – ${fmtDateLong(a.period.to)} · ${a.days} jours`
  const owner = state.role === "proprietaire"
  const noData = a.invoicesCount === 0 && a.paymentsCount === 0

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={owner ? "Cockpit financier de Joël Amouzou : ce qui entre, ce qui sort, et ce qui reste à encaisser ou à payer." : "Vue d'ensemble de l'activité. Le propriétaire voit immédiatement chaque facture et chaque paiement que vous saisissez."}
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
        onProperty={(id) => {
          setPropertyId(id)
          setCmp(null)
        }}
      />
      <p className="-mt-2 mb-4 text-xs text-muted-foreground">
        {periodLabel}
        {propertyId && <> · {state.properties.find((p) => p.id === propertyId)?.name}</>}
        {customError && <span className="text-destructive"> · dernière période valide affichée</span>}
      </p>

      {/* Parc */}
      <ul className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-5">
        {[
          { label: "Logements", value: parc.total, icon: BedDouble },
          { label: "Occupés aujourd'hui", value: parc.occupied },
          { label: "Disponibles", value: parc.available },
          { label: "Locations en cours", value: parc.inProgress, icon: CalendarCheck2 },
          { label: "Locations à facturer", value: parc.toInvoice, href: "/locations", warn: parc.toInvoice > 0 },
        ].map((x) => {
          const body = (
            <>
              <p className="text-xs text-muted-foreground">{x.label}</p>
              <p className={cn("num mt-0.5 text-xl font-medium", x.warn && "text-[#7a4d06]")}>{x.value}</p>
            </>
          )
          return (
            <li key={x.label} className="bg-card last:col-span-2 sm:last:col-span-1">
              {x.href ? (
                <Link href={x.href} className="block px-4 py-3 hover:bg-secondary/50">
                  {body}
                </Link>
              ) : (
                <div className="px-4 py-3">{body}</div>
              )}
            </li>
          )
        })}
      </ul>

      {noData && (
        <div role="status" className="mb-5 flex items-start gap-2 rounded-lg bg-secondary px-3 py-2.5 text-[13px] text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> Aucune facture ni aucun paiement sur cette période. Choisissez une période plus large ou un autre logement.
        </div>
      )}

      {/* 1. Situation globale : entrées, sorties, solde */}
      <section aria-label="Situation financière" className="rounded-xl border bg-card">
        <div className="grid divide-y lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <Block title="Entrées d'argent" color={COLORS.collected} mainLabel="Encaissé" main={fmtFCFA(a.collected)} hint="Paiements clients enregistrés, à la date de chaque paiement." extra={<Delta value={a.collectedDelta} label="vs période précédente" />}>
            <Line label="Facturé" value={fmtFCFA(a.billed)} note={`${a.invoicesCount} facture${a.invoicesCount > 1 ? "s" : ""} émise${a.invoicesCount > 1 ? "s" : ""}`} dot={COLORS.billed} />
            <Line label="Reste à encaisser" value={fmtFCFA(a.outstanding)} note={a.overdueCount > 0 ? `${fmtFCFA(a.overdueAmount)} en retard` : "Factures de la période"} dot={COLORS.due} warn={a.overdueCount > 0} />
          </Block>
          <Block title="Sorties d'argent" color={COLORS.out} mainLabel="Dépenses payées" main={fmtFCFA(a.expensesPaid)} hint="Règlements de dépenses enregistrés, à la date de chaque règlement." extra={<Delta value={a.spentDelta} label="vs période précédente" neutral />}>
            <Line label="Dépenses enregistrées" value={fmtFCFA(a.expensesEngaged)} note={`${a.expensesCount} dépense${a.expensesCount > 1 ? "s" : ""}`} dot={COLORS.billed} />
            <Line label="Reste à payer" value={fmtFCFA(a.expensesOutstanding)} note="Dépenses de la période" dot={COLORS.due} />
          </Block>
          <div className="flex flex-col p-4 sm:p-5">
            <p className="flex items-center gap-2 text-[13px] font-medium">
              <span className="size-2 rounded-sm" style={{ background: COLORS.net }} aria-hidden /> Solde
            </p>
            <p className="mt-3 text-[13px] text-muted-foreground">Solde de trésorerie observé</p>
            <p className={cn("num mt-1 text-[26px] font-medium leading-tight tracking-tight", a.net < 0 && "text-[#8f2a22]")}>{a.net < 0 ? `− ${fmtFCFA(-a.net)}` : fmtFCFA(a.net)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Encaissé − dépenses payées</p>
            <div className="mt-4 border-t pt-3">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-muted-foreground">Résultat simplifié (indicatif)</span>
                <span className={cn("num font-medium", a.result < 0 && "text-[#8f2a22]")}>{a.result < 0 ? `− ${fmtFCFA(-a.result)}` : fmtFCFA(a.result)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Facturé − dépenses enregistrées</p>
            </div>
            <p className="mt-auto flex items-start gap-1.5 pt-4 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              Calculés à partir des opérations enregistrées dans Frontale. Ce n&apos;est ni le solde d&apos;un compte bancaire, ni un bénéfice comptable ou fiscal.
            </p>
          </div>
        </div>
      </section>

      <details className="group mt-3 text-xs text-muted-foreground">
        <summary className="inline-flex cursor-pointer items-center gap-1 rounded py-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <Info className="size-3.5" aria-hidden /> Comment lire ces chiffres
        </summary>
        <ul className="mt-2 space-y-1.5 rounded-lg border bg-card p-3 leading-relaxed">
          <li><strong className="font-medium text-foreground">Facturé</strong> et <strong className="font-medium text-foreground">dépenses enregistrées</strong> suivent la date de la facture ou de la dépense. Une facture émise n&apos;est jamais un encaissement.</li>
          <li><strong className="font-medium text-foreground">Encaissé</strong> et <strong className="font-medium text-foreground">dépenses payées</strong> suivent la date réelle de chaque paiement ou règlement, quelle que soit la date de la facture ou de la dépense.</li>
          <li><strong className="font-medium text-foreground">Reste à encaisser / à payer</strong> : solde actuel des factures ou dépenses datées dans la période.</li>
          <li>Aucun montant n&apos;est compté deux fois : les entrées et sorties ne s&apos;additionnent jamais avec le facturé ou les dépenses enregistrées.</li>
          <li>Les variations comparent la période à la précédente de même durée, uniquement quand l&apos;historique la couvre entièrement.</li>
        </ul>
      </details>

      {/* 2. Évolution + points d'attention */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <Panel
          title="Entrées et sorties dans le temps"
          description={
            evoMode === "solde"
              ? "Cumul de (encaissé − dépenses payées) depuis le début de la période."
              : evoMode === "facturation"
                ? "Ce qui est facturé face à ce qui est réellement encaissé."
                : `Encaissements et dépenses payées, par ${a.granularity === "mois" ? "mois" : "semaine"}.`
          }
          actions={
            <Segmented
              label="Mode d'affichage"
              size="sm"
              value={evoMode}
              onChange={setEvoMode}
              options={[
                { value: "flux", label: "Flux" },
                { value: "solde", label: "Solde cumulé" },
                { value: "facturation", label: "Facturation" },
                { value: "tableau", label: "Tableau" },
              ]}
            />
          }
        >
          {evoMode === "tableau" ? (
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="pb-2 text-left font-medium">Période</th>
                    <th className="pb-2 text-right font-medium">Encaissé</th>
                    <th className="pb-2 text-right font-medium">Dép. payées</th>
                    <th className="pb-2 text-right font-medium">Solde</th>
                    <th className="pb-2 text-right font-medium">Facturé</th>
                    <th className="pb-2 text-right font-medium">Dép. enreg.</th>
                  </tr>
                </thead>
                <tbody>
                  {a.buckets.map((b) => (
                    <tr key={b.key} className="border-b last:border-0">
                      <td className="py-2 capitalize">{b.longLabel}</td>
                      <td className="num py-2 text-right">{fmtFCFA(b.collected)}</td>
                      <td className="num py-2 text-right">{fmtFCFA(b.spent)}</td>
                      <td className={cn("num py-2 text-right font-medium", b.collected - b.spent < 0 && "text-[#8f2a22]")}>{fmtFCFA(b.collected - b.spent)}</td>
                      <td className="num py-2 text-right text-muted-foreground">{fmtFCFA(b.billed)}</td>
                      <td className="num py-2 text-right text-muted-foreground">{fmtFCFA(b.engaged)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t font-medium">
                    <td className="pt-2">Total</td>
                    <td className="num pt-2 text-right">{fmtFCFA(a.collected)}</td>
                    <td className="num pt-2 text-right">{fmtFCFA(a.expensesPaid)}</td>
                    <td className="num pt-2 text-right">{fmtFCFA(a.net)}</td>
                    <td className="num pt-2 text-right">{fmtFCFA(a.billed)}</td>
                    <td className="num pt-2 text-right">{fmtFCFA(a.expensesEngaged)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <>
              <div className="mb-3">
                <Legend
                  items={
                    evoMode === "solde"
                      ? [{ label: "Solde cumulé", color: COLORS.net, kind: "line" }]
                      : evoMode === "facturation"
                        ? [
                            { label: "Facturé", color: COLORS.billed },
                            { label: "Encaissé", color: COLORS.collected },
                          ]
                        : [
                            { label: "Encaissé", color: COLORS.collected },
                            { label: "Dépenses payées", color: COLORS.out },
                          ]
                  }
                />
              </div>
              {evoMode === "facturation" ? <EvolutionChart buckets={a.buckets} mode="periode" /> : <FlowChart buckets={a.buckets} mode={evoMode === "solde" ? "solde" : "flux"} />}
            </>
          )}
        </Panel>

        <Panel title="Points d'attention" description="Déduits des chiffres de la période">
          {a.insights.length === 0 ? (
            <p className="text-sm text-muted-foreground">Pas assez de données pour dégager des enseignements.</p>
          ) : (
            <ul className="space-y-3.5">
              {a.insights.map((i, idx) => {
                const Icon = i.tone === "warn" ? TriangleAlert : i.tone === "good" ? TrendingUp : Info
                return (
                  <li key={idx} className="flex gap-2.5 text-[13px] leading-snug">
                    <Icon className={cn("mt-0.5 size-4 shrink-0", i.tone === "warn" ? "text-[#96600c]" : i.tone === "good" ? "text-primary" : "text-muted-foreground")} aria-hidden />
                    <span>{i.text}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>

      {/* Classement */}
      <Panel
        className="mt-5"
        title="Performance par logement"
        description="Facturé, encaissé, dépenses et solde des flux (encaissé − dépenses payées). Cliquez sur un logement pour l'explorer."
      >
        <Ranking rows={a.rows} onSelect={setOpenId} />
      </Panel>

      {/* 4. Dépenses par catégorie, créances et dettes */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Répartition des dépenses" description={`${fmtFCFA(a.expensesEngaged)} engagés sur la période, par catégorie`}>
          <CategoryBreakdown rows={a.categories} />
        </Panel>
        <Panel title="Ce qui reste à encaisser et à payer" description="À ce jour, toutes périodes confondues">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-medium">
                <span className="size-2 rounded-sm" style={{ background: COLORS.collected }} aria-hidden /> À encaisser des clients
              </p>
              <p className="num mt-1 text-lg font-medium">{fmtFCFA(a.receivablesTotal)}</p>
              <ul className="mt-3 space-y-2.5">
                {a.aging.map((g) => {
                  const max = Math.max(1, ...a.aging.map((x) => x.amount))
                  return (
                    <li key={g.key} className="text-[13px]">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-muted-foreground">
                          {g.label} <span className="text-xs">({g.count})</span>
                        </span>
                        <span className="num font-medium">{fmtFCFA(g.amount)}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-secondary" aria-hidden>
                        <div className={cn("h-full rounded-full", g.key === "avenir" ? "bg-billed" : "bg-due")} style={{ width: `${(g.amount / max) * 100}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">Retard calculé depuis l&apos;échéance de chaque facture.</p>
            </div>
            <div className="sm:border-l sm:pl-5">
              <p className="flex items-center gap-1.5 text-[13px] font-medium">
                <span className="size-2 rounded-sm" style={{ background: COLORS.out }} aria-hidden /> À payer aux prestataires
              </p>
              <p className="num mt-1 text-lg font-medium">{fmtFCFA(a.payablesTotal)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {a.payablesCount} dépense{a.payablesCount > 1 ? "s" : ""} non soldée{a.payablesCount > 1 ? "s" : ""}
              </p>
              <Link href="/depenses" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                Voir les dépenses <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        </Panel>
      </div>

      {/* Indicateurs complémentaires */}
      <section aria-label="Indicateurs complémentaires" className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <KpiTile label="Taux de recouvrement" value={fmtPct(a.recovery)} sub="Part du facturé déjà encaissée" hint="Paiements reçus à ce jour sur les factures émises dans la période, divisés par leur total." />
        <KpiTile label="Taux d'occupation" value={fmtPct(a.occupancy)} sub={`${a.occupiedNights} nuits sur ${a.availableNights}`} hint="Nuits occupées sur nuits disponibles, tous logements analysés." />
        <KpiTile label="Facture moyenne" value={a.invoicesCount ? fmtFCFA(a.avgInvoice) : "—"} sub="Sur les factures de la période" />
        <KpiTile label="Délai moyen d'encaissement" value={a.avgPaymentDelay === null ? "—" : `${a.avgPaymentDelay.toFixed(1).replace(".", ",")} jours`} sub="Émission jusqu'au dernier paiement" />
        <KpiTile label="Encaissé par nuit occupée" value={a.occupiedNights > 0 ? fmtFCFA(a.collected / a.occupiedNights) : "—"} sub="Encaissé / nuits occupées" />
        <KpiTile label="Factures en retard" value={`${a.overdueCount}`} sub={a.overdueCount ? `${fmtFCFA(a.overdueAmount)} après échéance` : "Aucune facture échue"} />
      </section>

      {/* Comparaison */}
      <Panel className="mt-5" title="Comparer des logements" description="Mettez côte à côte les performances de deux ou trois logements sur la même période.">
        <Compare analytics={a} picks={picks} onToggle={(id) => setCmp(togglePick(picks, id))} />
      </Panel>

      {/* Dernières factures + activité / à traiter */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel
          title="Dernières factures"
          actions={
            <Link href="/factures" className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
              Tout voir <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
          bodyClassName="p-0 sm:p-0"
        >
          {recent.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">Aucune facture émise.</p>
          ) : (
            <ul className="divide-y">
              {recent.map((i) => {
                const f = figs.get(i.id)!
                return (
                  <li key={i.id}>
                    <Link href={`/factures/${i.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-secondary/50 sm:px-5">
                      <span className="min-w-0">
                        <span className="num block text-[13px] font-medium">{i.number}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {i.snapshot.client} · {i.snapshot.propertyName}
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
        </Panel>

        {owner ? (
          <Panel title="Activité du démarcheur" description="Les opérations saisies, de la plus récente à la plus ancienne" bodyClassName="p-0 sm:p-0">
            <ul className="divide-y">
              {activity.map((x, idx) => (
                <li key={idx}>
                  <Link href={x.href} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-secondary/50 sm:px-5">
                    <span className="min-w-0">
                      <span className="block truncate text-[13px]">{x.text}</span>
                      <span className="block text-xs text-muted-foreground">
                        {fmtDayMonth(isoDay(x.at))} · par le {ROLE_LABEL[x.by].toLowerCase()}
                      </span>
                    </span>
                    <span className="num shrink-0 text-[13px] text-muted-foreground">{fmtFCFA(x.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <Panel title="À traiter" description="Vos prochaines actions" bodyClassName="p-0 sm:p-0">
            <ul className="divide-y text-[13px]">
              <Todo href="/locations" label="Locations à facturer" value={parc.toInvoice} hint="Séjours commencés sans facture" />
              <Todo href="/depenses" label="Dépenses à payer" value={a.payablesCount} hint={a.payablesCount ? `${fmtFCFA(a.payablesTotal)} à régler` : "Tout est réglé"} />
              <Todo href="/factures" label="Factures en retard" value={a.overdueCount} hint={a.overdueCount ? `${fmtFCFA(a.overdueAmount)} à relancer` : "Aucune échéance dépassée"} />
              <Todo
                href="/locations"
                label="Arrivées aujourd'hui"
                value={state.rentals.filter((r) => r.start === today && (!propertyId || r.propertyId === propertyId)).length}
                hint={fmtDate(today)}
              />
              <Todo
                href="/locations"
                label="Départs dans les 3 jours"
                value={state.rentals.filter((r) => r.end > today && r.end <= addDays(today, 3) && (!propertyId || r.propertyId === propertyId)).length}
                hint="Prévoir le nettoyage"
              />
            </ul>
          </Panel>
        )}
      </div>

      <PropertySheet id={openId} onClose={() => setOpenId(null)} analytics={a} state={state} />
    </>
  )
}

function Todo({ href, label, value, hint }: { href: string; label: string; value: number; hint: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-secondary/50 sm:px-5">
        <span>
          <span className="block font-medium">{label}</span>
          <span className="block text-xs text-muted-foreground">{hint}</span>
        </span>
        <span className={cn("num text-lg font-medium", value > 0 ? "text-foreground" : "text-muted-foreground")}>{value}</span>
      </Link>
    </li>
  )
}

function Block({ title, color, mainLabel, main, hint, extra, children }: { title: string; color: string; mainLabel: string; main: string; hint: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[13px] font-medium">
        <span className="size-2 rounded-sm" style={{ background: color }} aria-hidden /> {title}
      </p>
      <p className="mt-3 text-[13px] text-muted-foreground" title={hint}>
        {mainLabel}
      </p>
      <p className="num mt-1 text-[26px] font-medium leading-tight tracking-tight">{main}</p>
      <div className="mt-1 min-h-4">{extra}</div>
      <div className="mt-4 space-y-3 border-t pt-3">{children}</div>
    </div>
  )
}

function Line({ label, value, note, dot, warn }: { label: string; value: string; note: string; dot: string; warn?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[13px]">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2 shrink-0 rounded-sm" style={{ background: dot }} aria-hidden /> {label}
        </p>
        <p className={cn("ml-3.5 text-xs", warn ? "text-[#8f2a22]" : "text-muted-foreground")}>{note}</p>
      </div>
      <span className="num shrink-0 font-medium">{value}</span>
    </div>
  )
}
