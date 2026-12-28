"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AmountInput } from "@/components/amount-input"
import { Field, NativeSelect } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { fmtDate, isValidISO } from "@/lib/dates"
import { fmtFCFA } from "@/lib/format"
import { createExpensePayment } from "@/lib/store"
import { METHOD_LABEL, type Expense, type PaymentMethod } from "@/lib/types"

export function ExpensePaymentDialog({ open, onOpenChange, expense, balance, paid, today }: { open: boolean; onOpenChange: (o: boolean) => void; expense: Expense; balance: number; paid: number; today: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">{open && <Form expense={expense} balance={balance} paid={paid} today={today} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function Form({ expense, balance, paid, today, onDone }: { expense: Expense; balance: number; paid: number; today: string; onDone: () => void }) {
  const [amount, setAmount] = useState<number | null>(balance)
  const [date, setDate] = useState(today)
  const [method, setMethod] = useState<PaymentMethod>("especes")
  const [note, setNote] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const errors: Record<string, string> = {}
  if (!amount || amount <= 0) errors.amount = "Indiquez le montant réglé."
  else if (amount > balance) errors.amount = `Le montant dépasse le reste à payer (${fmtFCFA(balance)}).`
  if (!isValidISO(date)) errors.date = "Indiquez la date du règlement."
  else if (date > today) errors.date = "La date ne peut pas être dans le futur."
  else if (date < expense.date) errors.date = `Antérieure à la dépense (${fmtDate(expense.date)}).`

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length) return
    const res = createExpensePayment({ expenseId: expense.id, date, amount: amount!, method, note })
    if (!res.ok) return void toast.error(res.error)
    const left = balance - amount!
    toast.success("Règlement enregistré", { description: left > 0 ? `Reste à payer : ${fmtFCFA(left)}` : "Dépense entièrement payée" })
    onDone()
  }
  const show = (k: string) => (submitted ? errors[k] : undefined)

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Enregistrer un règlement</DialogTitle>
        <DialogDescription>{expense.label}</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-3 gap-2 rounded-lg bg-background px-3 py-2 text-xs">
        <div><p className="text-muted-foreground">Engagé</p><p className="num font-medium">{fmtFCFA(expense.amount)}</p></div>
        <div><p className="text-muted-foreground">Déjà payé</p><p className="num font-medium">{fmtFCFA(paid)}</p></div>
        <div><p className="text-muted-foreground">Reste à payer</p><p className="num font-medium">{fmtFCFA(balance)}</p></div>
      </div>
      <Field label="Montant réglé" htmlFor="xp-amount" error={show("amount")}>
        <AmountInput id="xp-amount" value={amount} onValueChange={setAmount} invalid={!!show("amount")} />
        <Button type="button" variant="link" size="xs" className="mt-1 h-auto px-0" onClick={() => setAmount(balance)}>
          Solder la dépense ({fmtFCFA(balance)})
        </Button>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date du règlement" htmlFor="xp-date" error={show("date")}>
          <Input id="xp-date" type="date" value={date} min={expense.date} max={today} onChange={(e) => setDate(e.target.value)} aria-invalid={!!show("date")} />
        </Field>
        <Field label="Mode de règlement" htmlFor="xp-method">
          <NativeSelect id="xp-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>{METHOD_LABEL[m]}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Note (facultatif)" htmlFor="xp-note">
        <Input id="xp-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Acompte au prestataire" />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Annuler</Button>
        <Button type="submit">Enregistrer le règlement</Button>
      </DialogFooter>
    </form>
  )
}
