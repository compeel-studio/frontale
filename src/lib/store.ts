"use client"

import { useSyncExternalStore } from "react"
import { addDays, todayISO } from "./dates"
import { computeRental, findConflict, nextInvoiceNumber } from "./finance"
import { buildSeed } from "./seed"
import { keepReceipt } from "./receipts"
import type { AppState, Expense, ExpenseCategory, ExpensePayment, Invoice, Payment, PaymentMethod, Property, Rental, Role, Supplement, Unit } from "./types"

const KEY = "frontale-demo"
const VERSION = 3

let state: AppState | null = null
let initialized = false
const listeners = new Set<() => void>()

function fresh(role: Role = "demarcheur"): AppState {
  return { ...buildSeed(todayISO()), role, version: VERSION }
}

function load(): AppState {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed.version === VERSION && parsed.properties && parsed.rentals && parsed.invoices && parsed.payments && parsed.expenses && parsed.expensePayments) return parsed
    }
  } catch {
    /* données illisibles : on repart des données de démonstration */
  }
  return fresh()
}

function getSnapshot(): AppState | null {
  if (!initialized && typeof window !== "undefined") {
    state = load()
    initialized = true
  }
  return state
}

function getServerSnapshot(): AppState | null {
  return null
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function commit(next: AppState) {
  state = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* stockage plein ou indisponible : la démo continue en mémoire */
  }
  listeners.forEach((l) => l())
}

function current(): AppState {
  return getSnapshot() ?? fresh()
}

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

// ---- Actions -------------------------------------------------------------

export function setRole(role: Role) {
  commit({ ...current(), role })
}

export function resetDemo() {
  commit(fresh(current().role))
}

export interface PropertyInput {
  name: string
  ref: string
  type: Property["type"]
  rate: number
  unit: Unit
  description?: string
}

export function saveProperty(input: PropertyInput, id?: string): Property {
  const s = current()
  if (id) {
    const updated: Property = { ...input, id }
    commit({ ...s, properties: s.properties.map((p) => (p.id === id ? updated : p)) })
    return updated
  }
  const created: Property = { ...input, id: uid("p") }
  commit({ ...s, properties: [...s.properties, created] })
  return created
}

export interface RentalInput {
  propertyId: string
  client: string
  start: string
  end: string
  unit: Unit
  rate: number
  supplements: Supplement[]
}

export type ActionResult<T> = { ok: true; value: T } | { ok: false; error: string }

export function createRental(input: RentalInput): ActionResult<Rental> {
  const s = current()
  if (!s.properties.some((p) => p.id === input.propertyId)) return { ok: false, error: "Logement introuvable." }
  if (input.end <= input.start) return { ok: false, error: "La date de départ doit être après la date d'arrivée." }
  const clash = findConflict(s.rentals, input.propertyId, input.start, input.end)
  if (clash) return { ok: false, error: "Ce logement est déjà réservé sur ces dates." }
  const calc = computeRental(input.start, input.end, input.unit, input.rate, input.supplements)
  const rental: Rental = {
    id: uid("r"),
    propertyId: input.propertyId,
    client: input.client.trim(),
    start: input.start,
    end: input.end,
    unit: input.unit,
    rate: input.rate,
    quantity: calc.quantity,
    baseAmount: calc.baseAmount,
    supplements: input.supplements.filter((x) => x.label.trim() && x.amount > 0),
    total: calc.total,
    createdBy: s.role,
    createdAt: new Date().toISOString(),
  }
  rental.total = computeRental(rental.start, rental.end, rental.unit, rental.rate, rental.supplements).total
  commit({ ...s, rentals: [...s.rentals, rental] })
  return { ok: true, value: rental }
}

export function createInvoice(rentalId: string): ActionResult<Invoice> {
  const s = current()
  const rental = s.rentals.find((r) => r.id === rentalId)
  if (!rental) return { ok: false, error: "Location introuvable." }
  if (s.invoices.some((i) => i.rentalId === rentalId)) return { ok: false, error: "Une facture existe déjà pour cette location." }
  const property = s.properties.find((p) => p.id === rental.propertyId)
  const today = todayISO()
  const invoice: Invoice = {
    id: uid("i"),
    number: nextInvoiceNumber(s.invoices, today),
    rentalId,
    propertyId: rental.propertyId,
    issuedAt: today,
    dueAt: addDays(today, 7),
    snapshot: {
      propertyName: property?.name ?? "Logement",
      propertyRef: property?.ref ?? "",
      client: rental.client,
      start: rental.start,
      end: rental.end,
      unit: rental.unit,
      rate: rental.rate,
      quantity: rental.quantity,
      baseAmount: rental.baseAmount,
      supplements: rental.supplements.map((x) => ({ ...x })),
      total: rental.total,
    },
    createdBy: s.role,
    createdAt: new Date().toISOString(),
  }
  commit({ ...s, invoices: [...s.invoices, invoice] })
  return { ok: true, value: invoice }
}

export interface PaymentInput {
  invoiceId: string
  date: string
  amount: number
  method: PaymentMethod
  note?: string
}

export function createPayment(input: PaymentInput): ActionResult<Payment> {
  const s = current()
  const invoice = s.invoices.find((i) => i.id === input.invoiceId)
  if (!invoice) return { ok: false, error: "Facture introuvable." }
  const paid = s.payments.filter((p) => p.invoiceId === invoice.id).reduce((sum, p) => sum + p.amount, 0)
  const balance = invoice.snapshot.total - paid
  if (!(input.amount > 0)) return { ok: false, error: "Le montant doit être supérieur à zéro." }
  if (input.amount > balance) return { ok: false, error: "Le montant dépasse le reste à payer." }
  const payment: Payment = {
    id: uid("pay"),
    invoiceId: invoice.id,
    date: input.date,
    amount: Math.round(input.amount),
    method: input.method,
    note: input.note?.trim() || undefined,
    createdBy: s.role,
    createdAt: new Date().toISOString(),
  }
  commit({ ...s, payments: [...s.payments, payment] })
  return { ok: true, value: payment }
}

// ---- Dépenses ------------------------------------------------------------

export interface ExpenseInput {
  propertyId: string
  label: string
  category: ExpenseCategory
  description?: string
  amount: number
  date: string
  file?: File | null
  /** Règlement saisi en même temps que la dépense (facultatif). */
  initialPayment?: { amount: number; method: PaymentMethod } | null
}

export function createExpense(input: ExpenseInput): ActionResult<Expense> {
  const s = current()
  if (!s.properties.some((p) => p.id === input.propertyId)) return { ok: false, error: "Logement introuvable." }
  if (!(input.amount > 0)) return { ok: false, error: "Le montant doit être supérieur à zéro." }
  const id = uid("e")
  const expense: Expense = {
    id,
    propertyId: input.propertyId,
    label: input.label.trim(),
    category: input.category,
    description: input.description?.trim() || undefined,
    amount: Math.round(input.amount),
    date: input.date,
    receipt: input.file ? { name: input.file.name, type: input.file.type, size: input.file.size } : undefined,
    createdBy: s.role,
    createdAt: new Date().toISOString(),
  }
  if (input.file) keepReceipt(id, input.file)
  const pays: ExpensePayment[] = []
  const ip = input.initialPayment
  if (ip && ip.amount > 0) {
    if (ip.amount > expense.amount) return { ok: false, error: "Le règlement dépasse le montant de la dépense." }
    pays.push({ id: uid("ep"), expenseId: id, date: input.date, amount: Math.round(ip.amount), method: ip.method, createdBy: s.role, createdAt: new Date().toISOString() })
  }
  commit({ ...s, expenses: [...s.expenses, expense], expensePayments: [...s.expensePayments, ...pays] })
  return { ok: true, value: expense }
}

export interface ExpensePaymentInput {
  expenseId: string
  date: string
  amount: number
  method: PaymentMethod
  note?: string
}

export function createExpensePayment(input: ExpensePaymentInput): ActionResult<ExpensePayment> {
  const s = current()
  const expense = s.expenses.find((e) => e.id === input.expenseId)
  if (!expense) return { ok: false, error: "Dépense introuvable." }
  const paid = s.expensePayments.filter((p) => p.expenseId === expense.id).reduce((sum, p) => sum + p.amount, 0)
  if (!(input.amount > 0)) return { ok: false, error: "Le montant doit être supérieur à zéro." }
  if (input.amount > expense.amount - paid) return { ok: false, error: "Le règlement dépasse le reste à payer." }
  const payment: ExpensePayment = {
    id: uid("ep"),
    expenseId: expense.id,
    date: input.date,
    amount: Math.round(input.amount),
    method: input.method,
    note: input.note?.trim() || undefined,
    createdBy: s.role,
    createdAt: new Date().toISOString(),
  }
  commit({ ...s, expensePayments: [...s.expensePayments, payment] })
  return { ok: true, value: payment }
}
