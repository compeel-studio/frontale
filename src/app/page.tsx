"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, CircleCheck, FilePlus2, Info, TrendingUp, TriangleAlert } from "lucide-react"
import { useApp } from "@/components/app-context"
import { CategoryBreakdown } from "@/components/cockpit/categories"
import { COLORS, EvolutionChart, ExpenseChart, FlowChart, Legend } from "@/components/cockpit/charts"
import { Compare, togglePick, type Pick } from "@/components/cockpit/compare"
import { Delta, KpiTile } from "@/components/cockpit/kpi"
import { PeriodFilter } from "@/components/cockpit/period-filter"
import { PropertySheet } from "@/components/cockpit/property-sheet"
import { Ranking } from "@/components/cockpit/ranking"
import { CockpitTabs } from "@/components/cockpit/tabs"
import { Pagination } from "@/components/pagination"
import { usePagination } from "@/lib/use-pagination"
import { ExpenseStatusBadge, PageHeader, Panel, Segmented, StatusBadge } from "@/components/ui-kit"
import { buttonVariants } from "@/components/ui/button"
import { computeAnalytics, presetPeriod, type Insight, type Period, type PresetKey } from "@/lib/analytics"
import { addDays, diffDays, fmtDate, fmtDateLong, fmtDayMonth, isValidISO, isoDay } from "@/lib/dates"
import { expenseFiguresIndex, figuresIndex, propertyAvailability, rentalPhase } from "@/lib/finance"
import { fmtFCFA, fmtPct } from "@/lib/format"
import { ROLE_LABEL } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "apercu" | "revenus" | "depenses" | "logements"

export default function DashboardPage() {
  const { state, today } = useApp()
  const [preset, setPreset] = useState<PresetKey>("12m")
  const [lastPreset, setLastPreset] = useState<Exclude<PresetKey, "custom">>("12m")
  const [custom, setCustom] = useState<Period>(() => presetPeriod("12m", today))
  const [propertyId, setPropertyId] = useState("")
  const [tab, setTab] = useState<Tab>("apercu")
  const [flowMode, setFlowMode] = useState<"flux" | "solde">("flux")
  const [revMode, setRevMode] = useState<"periode" | "cumul" | "tableau">("periode")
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
  const efigs = useMemo(() => expenseFiguresIndex(state), [state])
  const toPay = useMemo(
    () =>
      state.expenses
        .filter((e) => (!propertyId || e.propertyId === propertyId) && efigs.get(e.id)!.balance > 0)
        .sort((x, y) => x.date.localeCompare(y.date))
        .slice(0, 6),
    [state.expenses, efigs, propertyId],
  )

  const bucketPg = usePagination(a.buckets, `${a.period.from}|${a.period.to}|${propertyId}`)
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
  const noData = a.invoicesCount === 0 && a.paymentsCount === 0 && a.expensesCount === 0
  const insightsOf = (t: Insight["topic"]) => a.insights.filter((i) => i.topic === t)
  const paidOnInvoices = Number.isNaN(a.recovery) ? 0 : Math.round(a.recovery * a.billed)
  const paidOnExpenses = a.expensesEngaged - a.expensesOutstanding
  const money = (n: number) => (n < 0 ? `− ${fmtFCFA(-n)}` : fmtFCFA(n))


  // Alertes nécessitant une action : uniquement déduites des données courantes
  const alerts: { label: string; detail: string; href?: string }[] = []
  if (a.overdueCount > 0) alerts.push({ label: `${a.overdueCount} facture${a.overdueCount > 1 ? "s" : ""} en retard`, detail: `${fmtFCFA(a.overdueAmount)} à relancer`, href: "/factures" })
  if (a.payablesCount > 0) alerts.push({ label: `${a.payablesCount} dépense${a.payablesCount > 1 ? "s" : ""} à régler`, detail: `${fmtFCFA(a.payablesTotal)} dus aux prestataires`, href: "/depenses" })
  if (parc.toInvoice > 0) alerts.push({ label: `${parc.toInvoice} location${parc.toInvoice > 1 ? "s" : ""} à facturer`, detail: "Séjours commencés sans facture", href: "/locations" })
  if (a.net < 0) alerts.push({ label: "Solde des flux négatif", detail: `Les dépenses payées dépassent les encaissements de ${fmtFCFA(-a.net)}` })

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
        <div role="status" className="mb-5 flex items-start gap-2 rounded-lg bg-secondary px-3 py-2.5 text-[13px] text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> Aucune opération sur cette période. Choisissez une période plus large ou un autre logement.
        </div>
      )}

      <div role="tabpanel" id={`cockpit-panel-${tab}`} aria-labelledby={`cockpit-tab-${tab}`} tabIndex={0} className="outline-none">
        {tab === "apercu" && (
          <div className="space-y-5">
            {/* Les quatre chiffres essentiels */}
            <section aria-label="Chiffres essentiels" className="grid grid-cols-2 divide-x divide-y rounded-xl border bg-card lg:grid-cols-4 lg:divide-y-0">
              <Figure label="Encaissé" color={COLORS.collected} value={fmtFCFA(a.collected)} note={<Delta value={a.collectedDelta} label="vs période précédente" />} hint="Paiements clients, à la date de chaque paiement." />
              <Figure label="Dépenses payées" color={COLORS.out} value={fmtFCFA(a.expensesPaid)} note={<Delta value={a.spentDelta} label="vs période précédente" neutral />} hint="Règlements de dépenses, à la date de chaque règlement." />
              <Figure label="Solde des flux" color={COLORS.net} value={money(a.net)} negative={a.net < 0} note="Encaissé − dépenses payées" hint="Solde calculé à partir des opérations enregistrées dans Frontale, pas un solde bancaire." />
              <Figure label="Reste à encaisser" color={COLORS.due} value={fmtFCFA(a.outstanding)} note={a.overdueCount > 0 ? `dont ${fmtFCFA(a.overdueAmount)} en retard` : "Factures de la période"} warn={a.overdueCount > 0} hint="Solde actuel des factures émises dans la période." />
            </section>
            <p className="-mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              Chiffres calculés à partir des opérations enregistrées dans Frontale : ni solde bancaire, ni bénéfice comptable ou fiscal. Un montant facturé n&apos;est jamais compté comme un encaissement.
            </p>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
              <Panel
                title="Entrées et sorties dans le temps"
                description={flowMode === "solde" ? "Cumul de (encaissé − dépenses payées) depuis le début de la période." : `Encaissements et dépenses payées, par ${a.granularity === "mois" ? "mois" : "semaine"}.`}
                actions={
                  <Segmented
                    label="Mode d'affichage"
                    size="sm"
                    value={flowMode}
                    onChange={setFlowMode}
                    options={[
                      { value: "flux", label: "Flux" },
                      { value: "solde", label: "Solde cumulé" },
                    ]}
                  />
                }
              >
                <div className="mb-3">
                  <Legend
                    items={
                      flowMode === "solde"
                        ? [{ label: "Solde cumulé", color: COLORS.net, kind: "line" }]
                        : [
                            { label: "Encaissé", color: COLORS.collected },
                            { label: "Dépenses payées", color: COLORS.out },
                          ]
                    }
                  />
                </div>
                <FlowChart buckets={a.buckets} mode={flowMode} />
              </Panel>

              <Panel title="À surveiller" description="Ce qui demande une action">
                {alerts.length === 0 ? (
                  <p className="flex items-start gap-2 text-[13px] text-muted-foreground">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> Rien d&apos;urgent : aucune facture en retard, aucune dépense à régler.
                  </p>
                ) : (
                  <ul className="-mx-2 space-y-0.5">
                    {alerts.map((x) => (
                      <li key={x.label}>
                        {x.href ? (
                          <Link href={x.href} className="group flex items-start gap-2.5 rounded-lg px-2 py-2.5 text-[13px] leading-snug hover:bg-secondary/60">
                            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#96600c]" aria-hidden />
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">{x.label}</span>
                              <span className="block text-xs text-muted-foreground">{x.detail}</span>
                            </span>
                            <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                          </Link>
                        ) : (
                          <div className="flex items-start gap-2.5 px-2 py-2.5 text-[13px] leading-snug">
                            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#96600c]" aria-hidden />
                            <span className="min-w-0">
                              <span className="block font-medium">{x.label}</span>
                              <span className="block text-xs text-muted-foreground">{x.detail}</span>
                            </span>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            {owner ? (
              <Panel title="Activité du démarcheur" description="Les dernières opérations saisies" bodyClassName="p-0 sm:p-0">
                <ul className="divide-y">
                  {activity.slice(0, 5).map((x, idx) => (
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
              <Panel title="Au programme" description="Mouvements à préparer" bodyClassName="p-0 sm:p-0">
                <ul className="divide-y text-[13px]">
                  <Todo href="/locations" label="Arrivées aujourd'hui" value={state.rentals.filter((r) => r.start === today && (!propertyId || r.propertyId === propertyId)).length} hint={fmtDate(today)} />
                  <Todo href="/locations" label="Départs dans les 3 jours" value={state.rentals.filter((r) => r.end > today && r.end <= addDays(today, 3) && (!propertyId || r.propertyId === propertyId)).length} hint="Prévoir le nettoyage" />
                </ul>
              </Panel>
            )}
          </div>
        )}

        {tab === "revenus" && (
          <div className="space-y-5">
            <Panel title="Du facturé à l'encaissé" description="Ce que vous avez facturé sur la période, et où en est le recouvrement">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
                <div>
                  <p className="text-[13px] text-muted-foreground">Facturé</p>
                  <p className="num mt-1 text-[26px] font-medium leading-tight tracking-tight">{fmtFCFA(a.billed)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.invoicesCount} facture{a.invoicesCount > 1 ? "s" : ""} émise{a.invoicesCount > 1 ? "s" : ""} · <Delta value={a.billedDelta} label="vs période précédente" />
                  </p>
                </div>
                <div>
                  <div className="flex h-3 overflow-hidden rounded-[4px] bg-secondary" role="img" aria-label={`Sur ${fmtFCFA(a.billed)} facturés, ${fmtFCFA(paidOnInvoices)} déjà encaissés et ${fmtFCFA(a.outstanding)} restant à encaisser`}>
                    <span className="h-full rounded-l-[4px]" style={{ width: `${a.billed > 0 ? (paidOnInvoices / a.billed) * 100 : 0}%`, background: COLORS.collected }} />
                    <span className="ml-[2px] h-full rounded-r-[4px]" style={{ width: `${a.billed > 0 ? (a.outstanding / a.billed) * 100 : 0}%`, background: COLORS.due }} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-4 text-[13px]">
                    <div>
                      <dt className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-sm" style={{ background: COLORS.collected }} aria-hidden /> Déjà encaissé</dt>
                      <dd className="num mt-0.5 font-medium">{fmtFCFA(paidOnInvoices)} <span className="font-normal text-muted-foreground">· {fmtPct(a.recovery)}</span></dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-sm" style={{ background: COLORS.due }} aria-hidden /> Reste à encaisser</dt>
                      <dd className="num mt-0.5 font-medium">{fmtFCFA(a.outstanding)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </Panel>

            <section aria-label="Indicateurs de recouvrement" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <KpiTile label="Taux de recouvrement" value={fmtPct(a.recovery)} sub="Part du facturé déjà encaissée" hint="Paiements reçus à ce jour sur les factures émises dans la période, divisés par leur total." />
              <KpiTile label="Délai moyen d'encaissement" value={a.avgPaymentDelay === null ? "—" : `${a.avgPaymentDelay.toFixed(1).replace(".", ",")} jours`} sub="Émission jusqu'au dernier paiement" />
              <KpiTile label="Facture moyenne" value={a.invoicesCount ? fmtFCFA(a.avgInvoice) : "—"} sub="Sur les factures de la période" />
            </section>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
              <Panel
                title="Facturé et encaissé"
                description={revMode === "cumul" ? "Cumul sur la période : l'écart entre les deux courbes est ce qui reste à percevoir." : `Par ${a.granularity === "mois" ? "mois" : "semaine"}.`}
                actions={
                  <Segmented
                    label="Mode d'affichage"
                    size="sm"
                    value={revMode}
                    onChange={setRevMode}
                    options={[
                      { value: "periode", label: a.granularity === "mois" ? "Mensuel" : "Hebdo" },
                      { value: "cumul", label: "Cumulé" },
                      { value: "tableau", label: "Tableau" },
                    ]}
                  />
                }
              >
                {revMode === "tableau" ? (
                  <div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[13px]">
                      <thead className="sticky top-0 bg-card">
                        <tr className="border-b text-xs text-muted-foreground">
                          <th className="pb-2 text-left font-medium">Période</th>
                          <th className="pb-2 text-right font-medium">Facturé</th>
                          <th className="pb-2 text-right font-medium">Encaissé</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bucketPg.items.map((b) => (
                          <tr key={b.key} className="border-b last:border-0">
                            <td className="py-2 capitalize">{b.longLabel}</td>
                            <td className="num py-2 text-right">{fmtFCFA(b.billed)}</td>
                            <td className="num py-2 text-right font-medium">{fmtFCFA(b.collected)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t font-medium">
                          <td className="pt-2">Total</td>
                          <td className="num pt-2 text-right">{fmtFCFA(a.billed)}</td>
                          <td className="num pt-2 text-right">{fmtFCFA(a.collected)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  <Pagination p={bucketPg} noun="périodes" className="border-t" />
                  </div>
                ) : (
                  <>
                    <div className="mb-3">
                      <Legend
                        items={
                          revMode === "cumul"
                            ? [
                                { label: "Facturé cumulé", color: COLORS.billed, kind: "line" },
                                { label: "Encaissé cumulé", color: COLORS.collected, kind: "line" },
                              ]
                            : [
                                { label: "Facturé", color: COLORS.billed },
                                { label: "Encaissé", color: COLORS.collected },
                              ]
                        }
                      />
                    </div>
                    <EvolutionChart buckets={a.buckets} mode={revMode} />
                  </>
                )}
              </Panel>

              <Panel title="Créances clients" description={`${fmtFCFA(a.receivablesTotal)} à encaisser à ce jour, toutes périodes`}>
                <ul className="space-y-3">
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
                <div className="mt-4 flex items-baseline justify-between gap-3 border-t pt-3 text-[13px]">
                  <span className="text-muted-foreground">Factures en retard</span>
                  <span className="num font-medium">{a.overdueCount > 0 ? `${a.overdueCount} · ${fmtFCFA(a.overdueAmount)}` : "Aucune"}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Retard calculé depuis l&apos;échéance de chaque facture.</p>
              </Panel>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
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
              <Insights items={insightsOf("revenus")} />
            </div>
          </div>
        )}

        {tab === "depenses" && (
          <div className="space-y-5">
            <Panel title="Des dépenses engagées aux règlements" description="Ce que coûtent vos logements sur la période, et ce qui est déjà réglé">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
                <div>
                  <p className="text-[13px] text-muted-foreground">Dépenses enregistrées</p>
                  <p className="num mt-1 text-[26px] font-medium leading-tight tracking-tight">{fmtFCFA(a.expensesEngaged)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.expensesCount} dépense{a.expensesCount > 1 ? "s" : ""} · <Delta value={a.spentDelta} label="de dépenses payées vs période précédente" neutral />
                  </p>
                </div>
                <div>
                  <div className="flex h-3 overflow-hidden rounded-[4px] bg-secondary" role="img" aria-label={`Sur ${fmtFCFA(a.expensesEngaged)} de dépenses, ${fmtFCFA(paidOnExpenses)} déjà payés et ${fmtFCFA(a.expensesOutstanding)} restant à payer`}>
                    <span className="h-full rounded-l-[4px]" style={{ width: `${a.expensesEngaged > 0 ? (paidOnExpenses / a.expensesEngaged) * 100 : 0}%`, background: COLORS.out }} />
                    <span className="ml-[2px] h-full rounded-r-[4px] bg-[#bccde7]" style={{ width: `${a.expensesEngaged > 0 ? (a.expensesOutstanding / a.expensesEngaged) * 100 : 0}%` }} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-4 text-[13px]">
                    <div>
                      <dt className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-sm" style={{ background: COLORS.out }} aria-hidden /> Déjà payé</dt>
                      <dd className="num mt-0.5 font-medium">{fmtFCFA(paidOnExpenses)}</dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-sm bg-[#bccde7]" aria-hidden /> Reste à payer</dt>
                      <dd className="num mt-0.5 font-medium">{fmtFCFA(a.expensesOutstanding)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </Panel>

            <section aria-label="Indicateurs de dépenses" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <KpiTile label="À payer aux prestataires" value={fmtFCFA(a.payablesTotal)} sub={`${a.payablesCount} dépense${a.payablesCount > 1 ? "s" : ""} non soldée${a.payablesCount > 1 ? "s" : ""}, toutes périodes`} />
              <KpiTile label="Dépense moyenne" value={a.expensesCount ? fmtFCFA(a.expensesEngaged / a.expensesCount) : "—"} sub="Sur les dépenses de la période" />
              <KpiTile label="Dépenses payées / encaissé" value={a.collected > 0 ? fmtPct(a.expensesPaid / a.collected) : "—"} sub="Part des encaissements absorbée" hint="Dépenses payées dans la période, rapportées aux encaissements de la période." />
            </section>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
              <Panel title="Dépenses enregistrées et payées" description={`Par ${a.granularity === "mois" ? "mois" : "semaine"}. Les dépenses suivent leur date, les règlements la date du paiement.`}>
                <div className="mb-3">
                  <Legend
                    items={[
                      { label: "Enregistrées", color: COLORS.billed },
                      { label: "Payées", color: COLORS.out },
                    ]}
                  />
                </div>
                <ExpenseChart buckets={a.buckets} />
              </Panel>
              <Panel title="Répartition par catégorie" description={`${fmtFCFA(a.expensesEngaged)} engagés sur la période`}>
                <CategoryBreakdown rows={a.categories} />
              </Panel>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel
                title="Dépenses à régler"
                description="Les plus anciennes d'abord"
                actions={
                  <Link href="/depenses" className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                    Tout voir <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                }
                bodyClassName="p-0 sm:p-0"
              >
                {toPay.length === 0 ? (
                  <p className="p-5 text-sm text-muted-foreground">Toutes les dépenses sont réglées.</p>
                ) : (
                  <ul className="divide-y">
                    {toPay.map((e) => {
                      const f = efigs.get(e.id)!
                      return (
                        <li key={e.id}>
                          <Link href={`/depenses/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-secondary/50 sm:px-5">
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium">{e.label}</span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {state.properties.find((p) => p.id === e.propertyId)?.name} · {fmtDayMonth(e.date)}
                              </span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <span className="num text-[13px]">Reste {fmtFCFA(f.balance)}</span>
                              <ExpenseStatusBadge status={f.status} />
                            </span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Panel>
              <Insights items={insightsOf("depenses")} />
            </div>
          </div>
        )}

        {tab === "logements" && (
          <div className="space-y-5">
            <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3 xl:grid-cols-6">
              {[
                { label: "Logements", value: String(parc.total) },
                { label: "Occupés aujourd'hui", value: String(parc.occupied) },
                { label: "Disponibles", value: String(parc.available) },
                { label: "Locations en cours", value: String(parc.inProgress) },
                { label: "Taux d'occupation", value: fmtPct(a.occupancy), sub: `${a.occupiedNights} nuits sur ${a.availableNights}` },
                { label: "Encaissé par nuit occupée", value: a.occupiedNights > 0 ? fmtFCFA(a.collected / a.occupiedNights) : "—" },
              ].map((x) => (
                <li key={x.label} className="bg-card px-4 py-3">
                  <p className="text-xs text-muted-foreground">{x.label}</p>
                  <p className="num mt-0.5 text-xl font-medium">{x.value}</p>
                  {x.sub && <p className="text-xs text-muted-foreground">{x.sub}</p>}
                </li>
              ))}
            </ul>

            <Panel title="Classement des logements" description="Facturé, encaissé, dépenses et solde des flux (encaissé − dépenses payées). Cliquez sur un logement pour l'explorer.">
              <Ranking rows={a.rows} onSelect={setOpenId} />
            </Panel>

            <Panel title="Comparer des logements" description="Mettez côte à côte les performances de deux ou trois logements sur la même période.">
              <Compare analytics={a} picks={picks} onToggle={(id) => setCmp(togglePick(picks, id))} />
            </Panel>

            {insightsOf("logements").length > 0 && <Insights items={insightsOf("logements")} />}
          </div>
        )}
      </div>

      <PropertySheet id={openId} onClose={() => setOpenId(null)} analytics={a} state={state} />
    </>
  )
}

function Insights({ items }: { items: Insight[] }) {
  return (
    <Panel title="Points d'attention" description="Déduits des chiffres de la période">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Rien de particulier à signaler sur cette période.</p>
      ) : (
        <ul className="space-y-3.5">
          {items.map((i, idx) => {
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
  )
}

function Figure({ label, color, value, note, hint, negative, warn }: { label: string; color: string; value: string; note: React.ReactNode; hint: string; negative?: boolean; warn?: boolean }) {
  return (
    <div className="p-4 sm:p-5" title={hint}>
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <span className="size-2 rounded-sm" style={{ background: color }} aria-hidden /> {label}
      </p>
      <p className={cn("num mt-2 text-[18px] font-medium leading-tight tracking-tight min-[430px]:text-[22px] sm:text-[24px]", negative && "text-[#8f2a22]")}>{value}</p>
      <div className={cn("mt-1 text-xs", warn ? "text-[#8f2a22]" : "text-muted-foreground")}>{note}</div>
    </div>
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
