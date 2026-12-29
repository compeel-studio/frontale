import { addDays, addMonths, diffDays, endOfMonth, fmtDayMonth, monthLong, monthShort, startOfMonth } from "./dates"
import { expenseFiguresIndex, figuresIndex, isOverdue } from "./finance"
import { CATEGORY_LABEL, type AppData, type ExpenseCategory, type Property } from "./types"

/** Tous les chiffres du cockpit sont dérivés de AppData : propriétés, locations, factures, paiements. */

export interface Period {
  from: string // inclus
  to: string // inclus
}

export type PresetKey = "mois" | "30j" | "3m" | "6m" | "12m" | "annee" | "custom"

export const PRESETS: { key: Exclude<PresetKey, "custom">; label: string }[] = [
  { key: "mois", label: "Ce mois" },
  { key: "30j", label: "30 derniers jours" },
  { key: "3m", label: "3 derniers mois" },
  { key: "6m", label: "6 derniers mois" },
  { key: "12m", label: "12 derniers mois" },
  { key: "annee", label: "Année en cours" },
]

export function presetPeriod(key: Exclude<PresetKey, "custom">, today: string): Period {
  switch (key) {
    case "mois":
      return { from: startOfMonth(today), to: today }
    case "30j":
      return { from: addDays(today, -29), to: today }
    case "3m":
      return { from: startOfMonth(addMonths(today, -2)), to: today }
    case "6m":
      return { from: startOfMonth(addMonths(today, -5)), to: today }
    case "12m":
      return { from: startOfMonth(addMonths(today, -11)), to: today }
    case "annee":
      return { from: `${today.slice(0, 4)}-01-01`, to: today }
  }
}

export function periodDays(p: Period): number {
  return diffDays(p.from, p.to) + 1
}

const inPeriod = (d: string, p: Period) => d >= p.from && d <= p.to

export interface PropertyRow {
  property: Property
  billed: number
  collected: number
  outstanding: number
  recovery: number // encaissé à ce jour / facturé, sur les factures émises dans la période
  share: number // part des encaissements de la période
  occupiedNights: number
  occupancy: number
  perNight: number // encaissé par nuit occupée
  expenses: number // dépenses enregistrées (date de la dépense)
  expensesPaid: number // dépenses réglées (date du règlement)
  expensesOutstanding: number
  net: number // encaissé - dépenses payées
  stays: number
  invoices: number
  rank: number
}

export interface Bucket {
  key: string
  label: string
  longLabel: string
  from: string
  to: string
  billed: number
  collected: number
  engaged: number // dépenses enregistrées
  spent: number // dépenses payées (décaissé)
  byProperty: Record<string, number> // encaissé par logement
  byPropertySpent: Record<string, number> // décaissé par logement
}

export interface CategoryRow {
  category: ExpenseCategory
  label: string
  engaged: number
  paid: number
  outstanding: number
  share: number
}


export interface Analytics {
  period: Period
  days: number
  granularity: "semaine" | "mois"
  billed: number
  collected: number
  outstanding: number // solde actuel des factures émises dans la période
  invoicesCount: number
  paymentsCount: number
  overdueAmount: number
  overdueCount: number
  expensesEngaged: number
  expensesPaid: number
  expensesOutstanding: number // solde actuel des dépenses enregistrées dans la période
  expensesCount: number
  net: number // solde de trésorerie observé : encaissé - dépenses payées
  payablesTotal: number // reste à payer, toutes périodes
  payablesCount: number
  categories: CategoryRow[]
  prev: { collected: number; billed: number; spent: number; period: Period }
  spentDelta: number | null
  collectedDelta: number | null
  billedDelta: number | null
  rows: PropertyRow[]
  buckets: Bucket[]
}

function overlapNights(rStart: string, rEnd: string, p: Period): number {
  const s = rStart > p.from ? rStart : p.from
  const endExcl = addDays(p.to, 1)
  const e = rEnd < endExcl ? rEnd : endExcl
  return Math.max(0, diffDays(s, e))
}

function makeBuckets(p: Period, granularity: "semaine" | "mois"): Bucket[] {
  const out: Bucket[] = []
  if (granularity === "mois") {
    let m = startOfMonth(p.from)
    while (m <= p.to) {
      const from = m < p.from ? p.from : m
      const mEnd = endOfMonth(m)
      const to = mEnd > p.to ? p.to : mEnd
      out.push({ key: m.slice(0, 7), label: monthShort(m), longLabel: monthLong(m), from, to, billed: 0, collected: 0, engaged: 0, spent: 0, byProperty: {}, byPropertySpent: {} })
      m = addMonths(m, 1)
    }
  } else {
    let s = p.from
    while (s <= p.to) {
      const e = addDays(s, 6) > p.to ? p.to : addDays(s, 6)
      out.push({ key: s, label: fmtDayMonth(s), longLabel: `${fmtDayMonth(s)} – ${fmtDayMonth(e)}`, from: s, to: e, billed: 0, collected: 0, engaged: 0, spent: 0, byProperty: {}, byPropertySpent: {} })
      s = addDays(s, 7)
    }
  }
  return out
}

export function computeAnalytics(data: AppData, period: Period, propertyIds: string[] | null, today: string): Analytics {
  const props = propertyIds ? data.properties.filter((p) => propertyIds.includes(p.id)) : data.properties
  const propSet = new Set(props.map((p) => p.id))
  const invoices = data.invoices.filter((i) => propSet.has(i.propertyId))
  const invById = new Map(invoices.map((i) => [i.id, i]))
  const payments = data.payments.filter((p) => invById.has(p.invoiceId))
  const figs = figuresIndex({ invoices, payments })

  const days = periodDays(period)
  const granularity = days <= 45 ? "semaine" : "mois"
  const buckets = makeBuckets(period, granularity)
  const bucketFor = (d: string) => buckets.find((b) => d >= b.from && d <= b.to)

  // Facturé : factures émises dans la période. Encaissé : paiements datés dans la période.
  const periodInvoices = invoices.filter((i) => inPeriod(i.issuedAt, period))
  const periodPayments = payments.filter((p) => inPeriod(p.date, period))

  const billed = periodInvoices.reduce((s, i) => s + i.snapshot.total, 0)
  const collected = periodPayments.reduce((s, p) => s + p.amount, 0)
  const outstanding = periodInvoices.reduce((s, i) => s + figs.get(i.id)!.balance, 0)

  for (const i of periodInvoices) {
    const b = bucketFor(i.issuedAt)
    if (b) b.billed += i.snapshot.total
  }
  for (const p of periodPayments) {
    const b = bucketFor(p.date)
    if (b) {
      b.collected += p.amount
      const pid = invById.get(p.invoiceId)!.propertyId
      b.byProperty[pid] = (b.byProperty[pid] ?? 0) + p.amount
    }
  }

  // Dépenses : engagées à la date de la dépense, décaissées à la date du règlement
  const expenses = data.expenses.filter((e) => propSet.has(e.propertyId))
  const expById = new Map(expenses.map((e) => [e.id, e]))
  const expPays = data.expensePayments.filter((p) => expById.has(p.expenseId))
  const efigs = expenseFiguresIndex({ expenses, expensePayments: expPays })
  const periodExpenses = expenses.filter((e) => inPeriod(e.date, period))
  const periodExpPays = expPays.filter((p) => inPeriod(p.date, period))
  const expensesEngaged = periodExpenses.reduce((t, e) => t + e.amount, 0)
  const expensesPaid = periodExpPays.reduce((t, p) => t + p.amount, 0)
  const expensesOutstanding = periodExpenses.reduce((t, e) => t + efigs.get(e.id)!.balance, 0)
  for (const e of periodExpenses) {
    const b = bucketFor(e.date)
    if (b) b.engaged += e.amount
  }
  for (const p of periodExpPays) {
    const b = bucketFor(p.date)
    if (b) {
      b.spent += p.amount
      const pid = expById.get(p.expenseId)!.propertyId
      b.byPropertySpent[pid] = (b.byPropertySpent[pid] ?? 0) + p.amount
    }
  }
  const catMap = new Map<ExpenseCategory, CategoryRow>()
  for (const e of periodExpenses) {
    const f = efigs.get(e.id)!
    const c = catMap.get(e.category) ?? { category: e.category, label: CATEGORY_LABEL[e.category], engaged: 0, paid: 0, outstanding: 0, share: 0 }
    c.engaged += e.amount
    c.paid += f.paid
    c.outstanding += f.balance
    catMap.set(e.category, c)
  }
  const categories = [...catMap.values()].sort((x, y) => y.engaged - x.engaged)
  categories.forEach((c) => (c.share = expensesEngaged > 0 ? c.engaged / expensesEngaged : 0))
  let payablesTotal = 0
  let payablesCount = 0
  for (const f of efigs.values()) {
    if (f.balance > 0) {
      payablesTotal += f.balance
      payablesCount++
    }
  }

  // Occupation
  const rentals = data.rentals.filter((r) => propSet.has(r.propertyId))
  const nightsBy = new Map<string, number>()
  const staysBy = new Map<string, number>()
  for (const r of rentals) {
    const n = overlapNights(r.start, r.end, period)
    if (n > 0) {
      nightsBy.set(r.propertyId, (nightsBy.get(r.propertyId) ?? 0) + n)
      staysBy.set(r.propertyId, (staysBy.get(r.propertyId) ?? 0) + 1)
    }
  }

  // Lignes par logement
  const rows: PropertyRow[] = props.map((property) => {
    const pInv = periodInvoices.filter((i) => i.propertyId === property.id)
    const pBilled = pInv.reduce((s, i) => s + i.snapshot.total, 0)
    const pPaidOn = pInv.reduce((s, i) => s + figs.get(i.id)!.paid, 0)
    const pOut = pInv.reduce((s, i) => s + figs.get(i.id)!.balance, 0)
    const pCollected = periodPayments.filter((p) => invById.get(p.invoiceId)!.propertyId === property.id).reduce((s, p) => s + p.amount, 0)
    const nights = nightsBy.get(property.id) ?? 0
    const pExp = periodExpenses.filter((e) => e.propertyId === property.id)
    const pExpPaid = periodExpPays.filter((p) => expById.get(p.expenseId)!.propertyId === property.id).reduce((t, p) => t + p.amount, 0)
    return {
      expenses: pExp.reduce((t, e) => t + e.amount, 0),
      expensesPaid: pExpPaid,
      expensesOutstanding: pExp.reduce((t, e) => t + efigs.get(e.id)!.balance, 0),
      net: pCollected - pExpPaid,
      property,
      billed: pBilled,
      collected: pCollected,
      outstanding: pOut,
      recovery: pBilled > 0 ? pPaidOn / pBilled : NaN,
      share: collected > 0 ? pCollected / collected : 0,
      occupiedNights: nights,
      occupancy: Math.min(1, nights / days),
      perNight: nights > 0 ? pCollected / nights : 0,
      stays: staysBy.get(property.id) ?? 0,
      invoices: pInv.length,
      rank: 0,
    }
  })
  rows.sort((a, b) => b.collected - a.collected || b.billed - a.billed || a.property.name.localeCompare(b.property.name))
  rows.forEach((r, i) => (r.rank = i + 1))

  // Précédent : même durée, juste avant
  const prevTo = addDays(period.from, -1)
  const prevPeriod: Period = { from: addDays(prevTo, -(days - 1)), to: prevTo }
  const prevCollected = payments.filter((p) => inPeriod(p.date, prevPeriod)).reduce((s, p) => s + p.amount, 0)
  const prevSpent = expPays.filter((p) => inPeriod(p.date, prevPeriod)).reduce((t, p) => t + p.amount, 0)
  const prevBilled = invoices.filter((i) => inPeriod(i.issuedAt, prevPeriod)).reduce((s, i) => s + i.snapshot.total, 0)
  // Comparaison honnête : seulement si les données couvrent entièrement la période précédente
  const dataStart = data.invoices.reduce((m, i) => (i.issuedAt < m ? i.issuedAt : m), today)
  const comparable = prevPeriod.from >= dataStart
  const collectedDelta = comparable && prevCollected > 0 ? (collected - prevCollected) / prevCollected : null
  const spentDelta = comparable && prevSpent > 0 ? (expensesPaid - prevSpent) / prevSpent : null
  const billedDelta = comparable && prevBilled > 0 ? (billed - prevBilled) / prevBilled : null

  // Factures en retard : toutes les factures non soldées à ce jour
  let overdueAmount = 0
  let overdueCount = 0
  for (const i of invoices) {
    const f = figs.get(i.id)!
    if (f.balance <= 0) continue
    if (isOverdue(i, f, today)) {
      overdueAmount += f.balance
      overdueCount++
    }
  }

  const net = collected - expensesPaid

  return {
    period,
    days,
    granularity,
    billed,
    collected,
    outstanding,
    invoicesCount: periodInvoices.length,
    paymentsCount: periodPayments.length,
    overdueAmount,
    overdueCount,
    expensesEngaged,
    expensesPaid,
    expensesOutstanding,
    expensesCount: periodExpenses.length,
    net,
    payablesTotal,
    payablesCount,
    categories,
    spentDelta,
    prev: { collected: prevCollected, billed: prevBilled, spent: prevSpent, period: prevPeriod },
    collectedDelta,
    billedDelta,
    rows,
    buckets,
  }
}
