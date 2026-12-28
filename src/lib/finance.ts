import { addDays, addMonths, diffDays } from "./dates"
import type { AppData, Expense, ExpensePayment, Invoice, Payment, PaymentStatus, Property, Rental, Supplement, Unit } from "./types"

/**
 * CONVENTIONS DE FACTURATION (affichées dans l'interface)
 * - Nuit     : nombre de nuits = départ − arrivée. Le jour de départ n'est pas compté.
 * - Semaine  : périodes de 7 jours à partir de l'arrivée ; toute semaine entamée est facturée.
 * - Mois     : mois de date à date (du 5 au 5) ; tout mois entamé est facturé.
 */
export const CONVENTIONS: Record<Unit, string> = {
  nuit: "Nuits facturées = date de départ − date d'arrivée (le jour de départ n'est pas compté).",
  semaine: "Semaines de 7 jours à partir de l'arrivée. Toute semaine entamée est facturée en entier.",
  mois: "Mois de date à date (du 5 au 5). Tout mois entamé est facturé en entier.",
}

export function nightsBetween(start: string, end: string): number {
  return diffDays(start, end)
}

/** Quantité facturée selon l'unité tarifaire. Retourne 0 si les dates sont invalides. */
export function billedQuantity(start: string, end: string, unit: Unit): number {
  const nights = diffDays(start, end)
  if (!Number.isFinite(nights) || nights <= 0) return 0
  if (unit === "nuit") return nights
  if (unit === "semaine") return Math.ceil(nights / 7)
  let k = Math.max(1, Math.floor(nights / 31))
  while (addMonths(start, k) < end) k++
  while (k > 1 && addMonths(start, k - 1) >= end) k--
  return k
}

/** Fin de la dernière période facturée (utile pour expliquer le calcul). */
export function billedUntil(start: string, quantity: number, unit: Unit, end: string): string {
  if (unit === "nuit") return end
  if (unit === "semaine") return addDays(start, quantity * 7)
  return addMonths(start, quantity)
}

export function sumSupplements(supps: Supplement[]): number {
  return supps.reduce((s, x) => s + (Number.isFinite(x.amount) ? x.amount : 0), 0)
}

export function computeRental(start: string, end: string, unit: Unit, rate: number, supps: Supplement[]) {
  const quantity = billedQuantity(start, end, unit)
  const baseAmount = quantity * (Number.isFinite(rate) ? rate : 0)
  const supplementsTotal = sumSupplements(supps)
  return { quantity, baseAmount, supplementsTotal, total: baseAmount + supplementsTotal }
}

/** Tarif indicatif converti entre unités (1 semaine = 7 nuits, 1 mois = 30 nuits), arrondi à 500 FCFA. */
export function convertRate(rate: number, from: Unit, to: Unit): number {
  if (from === to) return rate
  const nights = { nuit: 1, semaine: 7, mois: 30 }
  const perNight = rate / nights[from]
  return Math.round((perNight * nights[to]) / 500) * 500
}

/** Deux séjours se chevauchent si l'un commence avant la fin de l'autre. Départ = arrivée suivante est autorisé. */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd
}

export function findConflict(rentals: Rental[], propertyId: string, start: string, end: string, ignoreId?: string): Rental | undefined {
  return rentals.find((r) => r.propertyId === propertyId && r.id !== ignoreId && overlaps(start, end, r.start, r.end))
}

/** Prochaine date d'arrivée libre pour un logement, à partir de `from`. */
export function nextFreeDate(rentals: Rental[], propertyId: string, from: string): string {
  let d = from
  for (let i = 0; i < 400; i++) {
    const hit = rentals.find((r) => r.propertyId === propertyId && r.start <= d && d < r.end)
    if (!hit) return d
    d = hit.end
  }
  return d
}

export interface Availability {
  occupied: boolean
  current?: Rental
  next?: Rental
}

export function propertyAvailability(propertyId: string, rentals: Rental[], today: string): Availability {
  const mine = rentals.filter((r) => r.propertyId === propertyId)
  const current = mine.find((r) => r.start <= today && today < r.end)
  const next = mine.filter((r) => r.start > today).sort((a, b) => a.start.localeCompare(b.start))[0]
  return { occupied: !!current, current, next }
}

export function rentalPhase(r: Rental, today: string): "en_cours" | "a_venir" | "terminee" {
  if (r.end <= today) return "terminee"
  if (r.start > today) return "a_venir"
  return "en_cours"
}

export interface InvoiceFigures {
  total: number
  paid: number
  balance: number
  status: PaymentStatus
}

export function invoiceFigures(invoice: Invoice, payments: Payment[]): InvoiceFigures {
  const total = invoice.snapshot.total
  const paid = payments.filter((p) => p.invoiceId === invoice.id).reduce((s, p) => s + p.amount, 0)
  const balance = Math.max(0, total - paid)
  const status: PaymentStatus = paid <= 0 ? "impayee" : balance <= 0 ? "payee" : "partielle"
  return { total, paid, balance, status }
}

/** Index des soldes de toutes les factures : un seul passage sur les paiements. */
export function figuresIndex(data: Pick<AppData, "invoices" | "payments">): Map<string, InvoiceFigures> {
  const paidBy = new Map<string, number>()
  for (const p of data.payments) paidBy.set(p.invoiceId, (paidBy.get(p.invoiceId) ?? 0) + p.amount)
  const out = new Map<string, InvoiceFigures>()
  for (const inv of data.invoices) {
    const total = inv.snapshot.total
    const paid = paidBy.get(inv.id) ?? 0
    const balance = Math.max(0, total - paid)
    out.set(inv.id, { total, paid, balance, status: paid <= 0 ? "impayee" : balance <= 0 ? "payee" : "partielle" })
  }
  return out
}

export function isOverdue(invoice: Invoice, figures: InvoiceFigures, today: string): boolean {
  return figures.balance > 0 && invoice.dueAt < today
}

export function nextInvoiceNumber(invoices: Invoice[], issuedAt: string): string {
  const year = issuedAt.slice(0, 4)
  const prefix = `FAC-${year}-`
  const max = invoices.reduce((m, i) => (i.number.startsWith(prefix) ? Math.max(m, Number(i.number.slice(prefix.length)) || 0) : m), 0)
  return `${prefix}${String(max + 1).padStart(4, "0")}`
}

export function propertyById(properties: Property[], id: string): Property | undefined {
  return properties.find((p) => p.id === id)
}

/** Statut calculé uniquement à partir des règlements : jamais saisi à la main. */
export function expenseFigures(expense: Expense, payments: ExpensePayment[]): InvoiceFigures {
  const paid = payments.filter((p) => p.expenseId === expense.id).reduce((s, p) => s + p.amount, 0)
  return figuresFrom(expense.amount, paid)
}

function figuresFrom(total: number, paid: number): InvoiceFigures {
  const balance = Math.max(0, total - paid)
  return { total, paid, balance, status: paid <= 0 ? "impayee" : balance <= 0 ? "payee" : "partielle" }
}

export function expenseFiguresIndex(data: Pick<AppData, "expenses" | "expensePayments">): Map<string, InvoiceFigures> {
  const paidBy = new Map<string, number>()
  for (const p of data.expensePayments) paidBy.set(p.expenseId, (paidBy.get(p.expenseId) ?? 0) + p.amount)
  return new Map(data.expenses.map((e) => [e.id, figuresFrom(e.amount, paidBy.get(e.id) ?? 0)]))
}
