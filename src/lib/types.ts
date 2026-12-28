export type Role = "proprietaire" | "demarcheur"
export type PropertyType = "chambre" | "studio" | "appartement" | "maison"
export type Unit = "nuit" | "semaine" | "mois"
export type PaymentMethod = "especes" | "mobile_money" | "virement"
export type PaymentStatus = "impayee" | "partielle" | "payee"

export interface Property {
  id: string
  name: string
  ref: string
  type: PropertyType
  rate: number
  unit: Unit
  description?: string
}

export interface Supplement {
  id: string
  label: string
  amount: number
}

export interface Rental {
  id: string
  propertyId: string
  client: string
  start: string // YYYY-MM-DD, jour d'arrivée
  end: string // YYYY-MM-DD, jour de départ (exclu)
  unit: Unit
  rate: number // tarif appliqué à cette location
  quantity: number // quantité facturée
  baseAmount: number // rate * quantity
  supplements: Supplement[]
  total: number
  createdBy: Role
  createdAt: string // ISO datetime
}

/** Copie figée de la location au moment de l'émission : ne change jamais ensuite. */
export interface InvoiceSnapshot {
  propertyName: string
  propertyRef: string
  client: string
  start: string
  end: string
  unit: Unit
  rate: number
  quantity: number
  baseAmount: number
  supplements: Supplement[]
  total: number
}

export interface Invoice {
  id: string
  number: string
  rentalId: string
  propertyId: string
  issuedAt: string // YYYY-MM-DD
  dueAt: string // YYYY-MM-DD
  snapshot: InvoiceSnapshot
  createdBy: Role
  createdAt: string
}

export interface Payment {
  id: string
  invoiceId: string
  date: string // YYYY-MM-DD
  amount: number
  method: PaymentMethod
  note?: string
  createdBy: Role
  createdAt: string
}

export type ExpenseCategory = "maintenance" | "eau" | "electricite" | "nettoyage" | "equipements" | "autres"

/** Métadonnées seulement : le fichier n'est jamais persisté (démo), voir lib/receipts. */
export interface ReceiptMeta {
  name: string
  type: string
  size: number
}

export interface Expense {
  id: string
  propertyId: string
  label: string
  category: ExpenseCategory
  description?: string
  amount: number
  date: string // date de la dépense (YYYY-MM-DD)
  receipt?: ReceiptMeta
  createdBy: Role
  createdAt: string
}

export interface ExpensePayment {
  id: string
  expenseId: string
  date: string
  amount: number
  method: PaymentMethod
  note?: string
  createdBy: Role
  createdAt: string
}

export interface AppData {
  properties: Property[]
  rentals: Rental[]
  invoices: Invoice[]
  payments: Payment[]
  expenses: Expense[]
  expensePayments: ExpensePayment[]
}

export interface AppState extends AppData {
  role: Role
  version: number
}

export const TYPE_LABEL: Record<PropertyType, string> = {
  chambre: "Chambre",
  studio: "Studio",
  appartement: "Appartement",
  maison: "Maison",
}
export const UNIT_LABEL: Record<Unit, string> = {
  nuit: "nuit",
  semaine: "semaine",
  mois: "mois",
}
export const UNIT_PLURAL: Record<Unit, string> = {
  nuit: "nuits",
  semaine: "semaines",
  mois: "mois",
}
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  especes: "Espèces",
  mobile_money: "Mobile Money",
  virement: "Virement",
}
export const STATUS_LABEL: Record<PaymentStatus, string> = {
  impayee: "Impayée",
  partielle: "Partiellement payée",
  payee: "Payée",
}
export const ROLE_LABEL: Record<Role, string> = {
  proprietaire: "Propriétaire",
  demarcheur: "Démarcheur",
}

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  maintenance: "Maintenance et réparations",
  eau: "Eau",
  electricite: "Électricité",
  nettoyage: "Nettoyage",
  equipements: "Équipements",
  autres: "Autres",
}
export const EXPENSE_STATUS_LABEL: Record<PaymentStatus, string> = {
  impayee: "Non payée",
  partielle: "Partiellement payée",
  payee: "Payée",
}
