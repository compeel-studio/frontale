// Toutes les dates métier sont des chaînes "YYYY-MM-DD" (jour calendaire, sans fuseau).
const DAY = 86_400_000

export function parseISO(s: string): number {
  const [y, m, d] = s.split("-").map(Number)
  return Date.UTC(y, m - 1, d)
}

export function toISO(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function addDays(s: string, n: number): string {
  return toISO(parseISO(s) + n * DAY)
}

/** Nombre de jours entre a et b (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(b) - parseISO(a)) / DAY)
}

/** Ajoute des mois en conservant le jour (borné à la fin du mois cible). */
export function addMonths(s: string, n: number): string {
  const [y, m, d] = s.split("-").map(Number)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = total % 12
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate()
  return toISO(Date.UTC(ny, nm, Math.min(d, last)))
}

export function startOfMonth(s: string): string {
  return s.slice(0, 7) + "-01"
}

export function endOfMonth(s: string): string {
  return addDays(addMonths(startOfMonth(s), 1), -1)
}

export function isValidISO(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseISO(s)) && toISO(parseISO(s)) === s
}

const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
const MONTHS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]

/** 05/01/2026 */
export function fmtDate(s: string): string {
  const [y, m, d] = s.split("-")
  return `${d}/${m}/${y}`
}

/** 5 janv. 2026 */
export function fmtDateLong(s: string): string {
  const [y, m, d] = s.split("-").map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`
}

/** 5 janv. */
export function fmtDayMonth(s: string): string {
  const [, m, d] = s.split("-").map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]}`
}

export function monthShort(s: string): string {
  const [y, m] = s.split("-").map(Number)
  return `${MONTHS_SHORT[m - 1].replace(".", "")} ${String(y).slice(2)}`
}

export function monthLong(s: string): string {
  const [y, m] = s.split("-").map(Number)
  return `${MONTHS_LONG[m - 1]} ${y}`
}

/** Jour local d'un horodatage de création (ISO UTC pour les saisies, date locale pour la démo). */
export function isoDay(createdAt: string): string {
  if (createdAt.endsWith("Z")) {
    const d = new Date(createdAt)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  }
  return createdAt.slice(0, 10)
}
