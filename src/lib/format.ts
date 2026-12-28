const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })

/** Espace insécable fine remplacée par une espace normale insécable pour la lisibilité. */
export function fmtNumber(n: number): string {
  return nf.format(Math.round(n)).replace(/[  ]/g, " ")
}

export function fmtFCFA(n: number): string {
  return `${fmtNumber(n)} FCFA`
}

/** Version compacte pour les axes : 1,2 M / 450 k. */
export function fmtCompact(n: number): string {
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(".", ",")} M`
  if (abs >= 1_000) return `${Math.round(n / 1_000)} k`
  return String(Math.round(n))
}

export function fmtPct(ratio: number, digits = 0): string {
  if (!Number.isFinite(ratio)) return "—"
  return `${(ratio * 100).toFixed(digits).replace(".", ",")} %`
}
