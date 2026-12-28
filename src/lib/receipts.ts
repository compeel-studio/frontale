/**
 * Justificatifs de démonstration : conservés UNIQUEMENT en mémoire (onglet courant).
 * Rien n'est écrit dans localStorage ni envoyé quelque part : après un rechargement, ils disparaissent.
 */
const files = new Map<string, { url: string; name: string; type: string }>()

export const RECEIPT_MAX_BYTES = 3 * 1024 * 1024
export const RECEIPT_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf"

export function keepReceipt(expenseId: string, file: File) {
  const old = files.get(expenseId)
  if (old) URL.revokeObjectURL(old.url)
  files.set(expenseId, { url: URL.createObjectURL(file), name: file.name, type: file.type })
}

export function getReceipt(expenseId: string) {
  return files.get(expenseId)
}
