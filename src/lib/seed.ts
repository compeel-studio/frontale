import { addDays, addMonths, diffDays, monthLong, startOfMonth } from "./dates"
import { computeRental, nextInvoiceNumber } from "./finance"
import type { AppData, Expense, ExpenseCategory, ExpensePayment, Invoice, Payment, PaymentMethod, Property, Rental, Supplement, Unit } from "./types"

/**
 * Données de démonstration, générées de façon déterministe et RELATIVES à la date du jour :
 * des séjours passés, en cours et à venir, factures et paiements cohérents entre eux.
 * Aucun chiffre agrégé n'est écrit en dur : tout le reste est calculé à partir de ces enregistrements.
 */

function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CLIENTS = [
  "Kodjo Mensah", "Afi Agbessi", "Yao Amegavie", "Akossiwa Lawson", "Komlan Dzogbenuku", "Ama Gbedemah",
  "Kossi Adjovi", "Mawuli Tchalla", "Ayélé Sodji", "Edem Kpodar", "Séna Atayi", "Afiwa Koffi",
  "Kokou Anani", "Essi Tsolenyanu", "Yawovi Agbodjan", "Elom Dosseh", "Dzifa Noumonvi", "Kafui Folly",
  "Mensah Ayivi", "Abla Adom", "Selom Kpogo", "Koffi Amegan", "Ewoé Hounkpati", "Délali Agbenyega",
  "Prosper Lamboni", "Rita Akakpo", "Franck Houngbo", "Nadège Tété", "Jérôme Bossou", "Carine Ablavi",
]

interface Profile {
  prop: Omit<Property, "id">
  anchor: "busy" | "free"
  /** Fraction d'espaces libres entre séjours. */
  gap: [number, number]
  stay: [number, number]
  utilities: number // probabilité de supplément électricité/eau
  cleaning: number
  oldRateFactor?: number
}

const PROFILES: Profile[] = [
  { prop: { name: "Studio Bè Plage", ref: "STU-001", type: "studio", rate: 18000, unit: "nuit", description: "Studio climatisé, à 5 minutes de la plage. Wi-Fi inclus." }, anchor: "busy", gap: [0, 3], stay: [2, 9], utilities: 0.2, cleaning: 0.8, oldRateFactor: 0.85 },
  { prop: { name: "Appartement Kodjoviakopé", ref: "APT-001", type: "appartement", rate: 35000, unit: "nuit", description: "Deux chambres, salon, cuisine équipée, groupe électrogène." }, anchor: "busy", gap: [0, 4], stay: [3, 12], utilities: 0.35, cleaning: 0.9 },
  { prop: { name: "Villa Agoè Les Palmiers", ref: "MAI-001", type: "maison", rate: 450000, unit: "mois", description: "Villa de 4 chambres avec jardin clôturé et gardien." }, anchor: "busy", gap: [3, 15], stay: [1, 4], utilities: 0.9, cleaning: 0.3 },
  { prop: { name: "Chambre Tokoin Hôpital", ref: "CHB-001", type: "chambre", rate: 70000, unit: "mois", description: "Chambre meublée avec salle d'eau privative." }, anchor: "busy", gap: [2, 12], stay: [1, 5], utilities: 0.8, cleaning: 0.1 },
  { prop: { name: "Appartement Nyékonakpoè", ref: "APT-002", type: "appartement", rate: 160000, unit: "semaine", description: "Trois pièces au premier étage, proche des commerces." }, anchor: "free", gap: [0, 5], stay: [1, 4], utilities: 0.5, cleaning: 0.7 },
  { prop: { name: "Studio Adidogomé", ref: "STU-002", type: "studio", rate: 15000, unit: "nuit", description: "Studio simple et calme pour séjours courts." }, anchor: "free", gap: [1, 9], stay: [2, 7], utilities: 0.15, cleaning: 0.6 },
  { prop: { name: "Maison Baguida", ref: "MAI-002", type: "maison", rate: 600000, unit: "mois", description: "Maison de 5 pièces à 10 minutes de la côte, parking couvert." }, anchor: "busy", gap: [5, 30], stay: [1, 3], utilities: 0.9, cleaning: 0.25 },
  { prop: { name: "Chambre Hédzranawoé", ref: "CHB-002", type: "chambre", rate: 8000, unit: "nuit" }, anchor: "free", gap: [2, 14], stay: [2, 6], utilities: 0.05, cleaning: 0.3 },
]

function roundRate(n: number) {
  return Math.round(n / 500) * 500
}

export function buildSeed(today: string): AppData {
  const rand = rng(20261228)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]
  const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1))

  const properties: Property[] = PROFILES.map((p, i) => ({ ...p.prop, id: `p${i + 1}` }))
  const rentals: Rental[] = []
  const invoices: Invoice[] = []
  const payments: Payment[] = []
  let rSeq = 0
  let pSeq = 0

  function supplementsFor(profile: Profile, unit: Unit): Supplement[] {
    const out: Supplement[] = []
    let s = 0
    const id = () => `s${++s}`
    if (rand() < profile.utilities) out.push({ id: id(), label: "Électricité", amount: unit === "mois" ? int(2, 6) * 5000 : int(1, 4) * 5000 })
    if (rand() < profile.utilities * 0.6) out.push({ id: id(), label: "Eau", amount: int(1, 3) * 3000 })
    if (rand() < profile.cleaning) out.push({ id: id(), label: "Nettoyage", amount: unit === "mois" ? 25000 : int(2, 3) * 5000 })
    return out
  }

  function stayEnd(start: string, unit: Unit, profile: Profile): string {
    const n = int(profile.stay[0], profile.stay[1])
    if (unit === "nuit") return addDays(start, n)
    if (unit === "semaine") return addDays(start, n * 7)
    return addMonths(start, n)
  }

  function addRental(profile: Profile, propertyId: string, start: string, end: string) {
    const property = properties.find((p) => p.id === propertyId)!
    const old = profile.oldRateFactor && start < addDays(today, -150)
    const rate = old ? roundRate(property.rate * profile.oldRateFactor!) : property.rate
    const supplements = supplementsFor(profile, property.unit)
    const calc = computeRental(start, end, property.unit, rate, supplements)
    const created = addDays(start, -int(1, 6))
    rentals.push({
      id: `r${++rSeq}`,
      propertyId,
      client: pick(CLIENTS),
      start,
      end,
      unit: property.unit,
      rate,
      quantity: calc.quantity,
      baseAmount: calc.baseAmount,
      supplements,
      total: calc.total,
      createdBy: rand() < 0.9 ? "demarcheur" : "proprietaire",
      createdAt: `${created > today ? today : created}T09:${String(int(10, 55))}:00`,
    })
  }

  PROFILES.forEach((profile, idx) => {
    const propertyId = `p${idx + 1}`
    const unit = profile.prop.unit
    const horizon = addDays(today, 55)
    const floor = addDays(today, -380)
    let forwardFrom: string
    let backwardTo: string

    if (profile.anchor === "busy") {
      // Un séjour couvre aujourd'hui
      const len = unit === "nuit" ? int(4, 10) : unit === "semaine" ? 7 * int(2, 3) : null
      const elapsed = unit === "nuit" ? int(1, 3) : unit === "semaine" ? int(3, 9) : int(12, 70)
      const start = addDays(today, -elapsed)
      const end = len ? addDays(start, len) : addMonths(start, Math.max(2, Math.ceil(elapsed / 30) + int(0, 2)))
      addRental(profile, propertyId, start, end > addDays(today, 1) ? end : addDays(today, 3))
      forwardFrom = end > addDays(today, 1) ? end : addDays(today, 3)
      backwardTo = start
    } else {
      // Logement libre aujourd'hui : dernier départ récent, prochain séjour dans quelques jours
      backwardTo = addDays(today, -int(1, 5))
      forwardFrom = addDays(today, int(3, 9))
    }

    // Vers le passé
    let cursorEnd = backwardTo
    while (cursorEnd > floor) {
      cursorEnd = addDays(cursorEnd, -int(profile.gap[0], profile.gap[1]))
      const n = int(profile.stay[0], profile.stay[1])
      const start = unit === "nuit" ? addDays(cursorEnd, -n) : unit === "semaine" ? addDays(cursorEnd, -n * 7) : addMonths(cursorEnd, -n)
      if (start < floor) break
      addRental(profile, propertyId, start, cursorEnd)
      cursorEnd = start
    }

    // Vers le futur
    let cursorStart = forwardFrom
    while (cursorStart < horizon) {
      const end = stayEnd(cursorStart, unit, profile)
      addRental(profile, propertyId, cursorStart, end)
      cursorStart = addDays(end, int(profile.gap[0], profile.gap[1]))
    }
  })

  // Facturation et paiements
  rentals.sort((a, b) => a.start.localeCompare(b.start))
  const methods: PaymentMethod[] = ["mobile_money", "mobile_money", "especes", "virement"]
  const leaveUninvoiced = new Set(
    rentals
      .filter((r) => r.start <= today && r.end > today)
      .slice(0, 2)
      .map((r) => r.id),
  )

  for (const r of rentals) {
    // Les séjours lointains dans le futur ne sont pas encore facturés
    if (r.start > addDays(today, 10) || leaveUninvoiced.has(r.id)) continue
    const property = properties.find((p) => p.id === r.propertyId)!
    const issuedAt = r.start > today ? today : r.start
    const inv: Invoice = {
      id: `i${invoices.length + 1}`,
      number: nextInvoiceNumber(invoices, issuedAt),
      rentalId: r.id,
      propertyId: r.propertyId,
      issuedAt,
      dueAt: addDays(issuedAt, 7),
      snapshot: {
        propertyName: property.name,
        propertyRef: property.ref,
        client: r.client,
        start: r.start,
        end: r.end,
        unit: r.unit,
        rate: r.rate,
        quantity: r.quantity,
        baseAmount: r.baseAmount,
        supplements: r.supplements,
        total: r.total,
      },
      createdBy: "demarcheur",
      createdAt: `${issuedAt}T10:${String(int(10, 55))}:00`,
    }
    invoices.push(inv)

    const age = diffDays(issuedAt, today)
    const roll = rand()
    const pPaid = age > 90 ? 1 : age > 45 ? 0.94 : age > 20 ? 0.8 : 0.55
    const pPartial = age > 90 ? 0 : age > 45 ? 0.04 : age > 20 ? 0.13 : 0.3
    const addPay = (date: string, amount: number) => {
      if (date > today || amount <= 0) return
      payments.push({
        id: `pay${++pSeq}`,
        invoiceId: inv.id,
        date,
        amount,
        method: pick(methods),
        createdBy: rand() < 0.88 ? "demarcheur" : "proprietaire",
        createdAt: `${date}T${String(int(9, 17)).padStart(2, "0")}:${String(int(10, 55))}:00`,
      })
    }
    const total = inv.snapshot.total
    if (roll < pPaid) {
      if (rand() < 0.45 && total > 60000) {
        const first = Math.round((total * (0.4 + rand() * 0.3)) / 1000) * 1000
        addPay(addDays(issuedAt, int(0, 2)), first)
        addPay(addDays(issuedAt, int(4, 22)), total - first)
      } else {
        addPay(addDays(issuedAt, int(0, 6)), total)
      }
    } else if (roll < pPaid + pPartial) {
      const part = Math.round((total * (0.3 + rand() * 0.4)) / 1000) * 1000
      addPay(addDays(issuedAt, int(0, 5)), part)
    }
  }

  // Dépenses : charges courantes, entretien et équipements, avec règlements cohérents
  const expenses: Expense[] = []
  const expensePayments: ExpensePayment[] = []
  const base: Record<string, [number, number]> = { chambre: [6000, 12000], studio: [12000, 25000], appartement: [25000, 55000], maison: [40000, 90000] }
  const repairs = ["Réparation de plomberie", "Maintenance du climatiseur", "Remplacement de serrure", "Peinture et retouches", "Réparation électrique", "Traitement antiparasitaire"]
  const gear = ["Achat d'un réfrigérateur", "Literie neuve", "Ventilateurs", "Remplacement du chauffe-eau", "Mobilier de salon"]
  const roundK = (n: number) => Math.round(n / 500) * 500

  function addExpense(propertyId: string, label: string, category: ExpenseCategory, amount: number, date: string, description?: string) {
    if (date > today) return
    const e: Expense = {
      id: `e${expenses.length + 1}`,
      propertyId,
      label,
      category,
      description,
      amount,
      date,
      createdBy: rand() < 0.8 ? "demarcheur" : "proprietaire",
      createdAt: `${date}T0${int(8, 9)}:${String(int(10, 55))}:00`,
    }
    expenses.push(e)
    const age = diffDays(date, today)
    const roll = rand()
    const pPaid = age > 45 ? 0.97 : age > 20 ? 0.7 : 0.4
    const pPartial = age > 45 ? 0.02 : age > 20 ? 0.15 : 0.25
    const pay = (d: string, a: number) => {
      if (d > today || a <= 0) return
      expensePayments.push({
        id: `ep${expensePayments.length + 1}`,
        expenseId: e.id,
        date: d,
        amount: a,
        method: pick(methods),
        createdBy: rand() < 0.75 ? "demarcheur" : "proprietaire",
        createdAt: `${d}T${String(int(9, 17)).padStart(2, "0")}:${String(int(10, 55))}:00`,
      })
    }
    if (roll < pPaid) {
      if (rand() < 0.2 && amount >= 60000) {
        const first = roundK(amount * 0.5)
        pay(addDays(date, int(0, 3)), first)
        pay(addDays(date, int(8, 25)), amount - first)
      } else pay(addDays(date, int(0, 10)), amount)
    } else if (roll < pPaid + pPartial) pay(addDays(date, int(0, 6)), roundK(amount * (0.3 + rand() * 0.4)))
  }

  for (const prop of properties) {
    const [lo, hi] = base[prop.type]
    const profile = PROFILES.find((p) => p.prop.ref === prop.ref)!
    for (let m = -11; m <= 0; m++) {
      const first = startOfMonth(addMonths(today, m))
      const when = monthLong(first)
      addExpense(prop.id, `Facture d'électricité, ${when}`, "electricite", roundK(lo + rand() * (hi - lo)), addDays(first, int(4, 11)))
      addExpense(prop.id, `Facture d'eau, ${when}`, "eau", roundK(4000 + rand() * 11000), addDays(first, int(7, 14)))
      if (profile.prop.unit === "nuit") addExpense(prop.id, `Nettoyage et linge, ${when}`, "nettoyage", roundK(12000 + rand() * 28000), addDays(first, int(15, 25)))
      if (prop.type === "maison" && rand() < 0.9) addExpense(prop.id, `Gardiennage, ${when}`, "autres", 30000, addDays(first, 2))
      if (rand() < 0.2) addExpense(prop.id, pick(repairs), "maintenance", roundK(20000 + rand() * 130000), addDays(first, int(3, 26)))
      if (rand() < 0.06) addExpense(prop.id, pick(gear), "equipements", roundK(40000 + rand() * 210000), addDays(first, int(3, 26)))
    }
  }

  // Exemple concret de la démonstration : dépense enregistrée, réglée en partie
  const apt = properties.find((p) => p.ref === "APT-001")!
  const exId = `e${expenses.length + 1}`
  expenses.push({
    id: exId,
    propertyId: apt.id,
    label: "Maintenance du climatiseur",
    category: "maintenance",
    description: "Nettoyage des filtres et recharge de gaz, chambre principale.",
    amount: 35000,
    date: addDays(today, -13),
    createdBy: "demarcheur",
    createdAt: `${addDays(today, -13)}T10:20:00`,
  })
  expensePayments.push({ id: `ep${expensePayments.length + 1}`, expenseId: exId, date: addDays(today, -12), amount: 20000, method: "especes", createdBy: "demarcheur", createdAt: `${addDays(today, -12)}T15:05:00` })

  return { properties, rentals, invoices, payments, expenses, expensePayments }
}
