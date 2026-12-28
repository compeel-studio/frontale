"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { AmountInput } from "@/components/amount-input"
import { Field, NativeSelect } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { fmtDate, isValidISO } from "@/lib/dates"
import { figuresIndex } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { createPayment } from "@/lib/store"
import { METHOD_LABEL, type AppState, type PaymentMethod } from "@/lib/types"

export function PaymentDialog({
  open,
  onOpenChange,
  state,
  today,
  invoiceId,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  state: AppState
  today: string
  /** Facture imposée (depuis la page facture). Sinon, l'utilisateur choisit. */
  invoiceId?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && <Form state={state} today={today} fixedId={invoiceId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function Form({ state, today, fixedId, onDone }: { state: AppState; today: string; fixedId?: string; onDone: () => void }) {
  const figs = useMemo(() => figuresIndex(state), [state])
  const open = useMemo(
    () =>
      state.invoices
        .filter((i) => figs.get(i.id)!.balance > 0 || i.id === fixedId)
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    [state.invoices, figs, fixedId],
  )
  const [invoiceId, setInvoiceId] = useState(fixedId ?? "")
  const invoice = state.invoices.find((i) => i.id === invoiceId)
  const balance = invoice ? figs.get(invoice.id)!.balance : 0
  const [amount, setAmount] = useState<number | null>(fixedId ? figs.get(fixedId)?.balance || null : null)
  const [date, setDate] = useState(today)
  const [method, setMethod] = useState<PaymentMethod>("mobile_money")
  const [note, setNote] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const errors: Record<string, string> = {}
  if (!invoice) errors.invoice = "Choisissez la facture concernée."
  if (!amount || amount <= 0) errors.amount = "Indiquez le montant reçu."
  else if (invoice && amount > balance) errors.amount = `Le montant dépasse le reste à payer (${fmtFCFA(balance)}).`
  if (!isValidISO(date)) errors.date = "Indiquez la date du paiement."
  else if (date > today) errors.date = "La date ne peut pas être dans le futur."
  else if (invoice && date < invoice.issuedAt) errors.date = `Antérieure à l'émission de la facture (${fmtDate(invoice.issuedAt)}).`

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length || !invoice) return
    const res = createPayment({ invoiceId: invoice.id, date, amount: amount!, method, note })
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    const left = balance - amount!
    toast.success("Paiement enregistré", { description: left > 0 ? `Reste à payer : ${fmtFCFA(left)}` : `Facture ${invoice.number} soldée` })
    onDone()
  }
  const show = (k: string) => (submitted ? errors[k] : undefined)

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Enregistrer un paiement</DialogTitle>
        <DialogDescription>Plusieurs paiements peuvent être enregistrés pour une même facture (acomptes, solde).</DialogDescription>
      </DialogHeader>

      <Field label="Facture" htmlFor="pay-inv" error={show("invoice")}>
        <NativeSelect
          id="pay-inv"
          value={invoiceId}
          disabled={!!fixedId}
          invalid={!!show("invoice")}
          onChange={(e) => {
            setInvoiceId(e.target.value)
            setAmount(figs.get(e.target.value)?.balance || null)
          }}
        >
          <option value="">Choisir une facture…</option>
          {open.map((i) => (
            <option key={i.id} value={i.id}>
              {i.number} · {i.snapshot.client} · reste {fmtFCFA(figs.get(i.id)!.balance)}
            </option>
          ))}
        </NativeSelect>
      </Field>

      {invoice && (
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-background px-3 py-2 text-xs">
          <div>
            <p className="text-muted-foreground">Facturé</p>
            <p className="num font-medium">{fmtFCFA(invoice.snapshot.total)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Déjà encaissé</p>
            <p className="num font-medium">{fmtFCFA(figs.get(invoice.id)!.paid)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Reste à payer</p>
            <p className="num font-medium">{fmtFCFA(balance)}</p>
          </div>
        </div>
      )}

      <Field label="Montant reçu" htmlFor="pay-amount" error={show("amount")}>
        <AmountInput id="pay-amount" value={amount} onValueChange={setAmount} invalid={!!show("amount")} />
        {invoice && balance > 0 && (
          <Button type="button" variant="link" size="xs" className="mt-1 h-auto px-0" onClick={() => setAmount(balance)}>
            Solder la facture ({fmtFCFA(balance)})
          </Button>
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date du paiement" htmlFor="pay-date" error={show("date")}>
          <Input id="pay-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} aria-invalid={!!show("date")} />
        </Field>
        <Field label="Mode de paiement" htmlFor="pay-method">
          <NativeSelect id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>
                {METHOD_LABEL[m]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Field label="Note (facultatif)" htmlFor="pay-note">
        <Input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Acompte à l'arrivée" />
      </Field>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit">Enregistrer le paiement</Button>
      </DialogFooter>
    </form>
  )
}
