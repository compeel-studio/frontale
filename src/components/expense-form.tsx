"use client"

import { useState } from "react"
import { FileText, Info, Paperclip, X } from "lucide-react"
import { toast } from "sonner"
import { AmountInput } from "@/components/amount-input"
import { Field, NativeSelect, Segmented } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { isValidISO } from "@/lib/dates"
import { fmtFCFA } from "@/lib/format"
import { RECEIPT_ACCEPT, RECEIPT_MAX_BYTES } from "@/lib/receipts"
import { createExpense } from "@/lib/store"
import { CATEGORY_LABEL, METHOD_LABEL, type ExpenseCategory, type PaymentMethod, type Property } from "@/lib/types"

type Settled = "impayee" | "partielle" | "payee"

export function ExpenseFormDialog({
  open,
  onOpenChange,
  properties,
  today,
  defaultPropertyId,
  onCreated,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  properties: Property[]
  today: string
  defaultPropertyId?: string
  onCreated?: (id: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        {open && <Form properties={properties} today={today} defaultPropertyId={defaultPropertyId} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  )
}

function Form({ properties, today, defaultPropertyId, onDone, onCreated }: { properties: Property[]; today: string; defaultPropertyId?: string; onDone: () => void; onCreated?: (id: string) => void }) {
  const [propertyId, setPropertyId] = useState(defaultPropertyId ?? "")
  const [label, setLabel] = useState("")
  const [category, setCategory] = useState<ExpenseCategory>("maintenance")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState<number | null>(null)
  const [date, setDate] = useState(today)
  const [settled, setSettled] = useState<Settled>("impayee")
  const [partial, setPartial] = useState<number | null>(null)
  const [method, setMethod] = useState<PaymentMethod>("especes")
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const errors: Record<string, string> = {}
  if (!propertyId) errors.property = "Choisissez le logement concerné."
  if (!label.trim()) errors.label = "Indiquez le libellé de la dépense."
  if (!amount || amount <= 0) errors.amount = "Indiquez le montant de la dépense."
  if (!isValidISO(date)) errors.date = "Indiquez la date de la dépense."
  else if (date > today) errors.date = "La date ne peut pas être dans le futur."
  if (settled === "partielle") {
    if (!partial || partial <= 0) errors.partial = "Indiquez la somme déjà réglée."
    else if (amount && partial >= amount) errors.partial = "Une somme inférieure au montant total est attendue, sinon choisissez « Payée »."
  }
  if (fileError) errors.file = fileError

  function pickFile(f: File | null) {
    setFileError(null)
    if (!f) return setFile(null)
    if (!RECEIPT_ACCEPT.split(",").includes(f.type)) {
      setFile(null)
      return setFileError("Format non pris en charge : image (JPG, PNG, WebP) ou PDF.")
    }
    if (f.size > RECEIPT_MAX_BYTES) {
      setFile(null)
      return setFileError("Fichier trop volumineux (3 Mo maximum).")
    }
    setFile(f)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length) return
    const initial = settled === "payee" ? { amount: amount!, method } : settled === "partielle" ? { amount: partial!, method } : null
    const res = createExpense({ propertyId, label, category, description, amount: amount!, date, file, initialPayment: initial })
    if (!res.ok) return void toast.error(res.error)
    toast.success("Dépense enregistrée", { description: `${label.trim()} · ${fmtFCFA(amount!)}` })
    onCreated?.(res.value.id)
    onDone()
  }
  const show = (k: string) => (submitted || k === "file" ? errors[k] : undefined)

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Enregistrer une dépense</DialogTitle>
        <DialogDescription>Une dépense peut être enregistrée avant d&apos;être réglée. Les règlements s&apos;ajoutent ensuite, en une ou plusieurs fois.</DialogDescription>
      </DialogHeader>

      <Field label="Logement concerné" htmlFor="x-prop" error={show("property")}>
        <NativeSelect id="x-prop" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} invalid={!!show("property")}>
          <option value="">Choisir un logement…</option>
          {[...properties].sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.ref})
            </option>
          ))}
        </NativeSelect>
      </Field>

      <Field label="Libellé" htmlFor="x-label" error={show("label")}>
        <Input id="x-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. Maintenance du climatiseur" aria-invalid={!!show("label")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Catégorie" htmlFor="x-cat">
          <NativeSelect id="x-cat" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
            {(Object.keys(CATEGORY_LABEL) as ExpenseCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Date de la dépense" htmlFor="x-date" error={show("date")}>
          <Input id="x-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} aria-invalid={!!show("date")} />
        </Field>
      </div>

      <Field label="Montant" htmlFor="x-amount" error={show("amount")}>
        <AmountInput id="x-amount" value={amount} onValueChange={setAmount} invalid={!!show("amount")} placeholder="35 000" />
      </Field>

      <Field label="Statut de paiement" htmlFor="x-status" hint="Le statut est ensuite calculé automatiquement à partir des règlements.">
        <div id="x-status">
          <Segmented<Settled>
            label="Statut de paiement"
            value={settled}
            onChange={setSettled}
            options={[
              { value: "impayee", label: "Non payée" },
              { value: "partielle", label: "Partielle" },
              { value: "payee", label: "Payée" },
            ]}
          />
        </div>
      </Field>

      {settled !== "impayee" && (
        <div className="grid gap-4 rounded-lg border bg-background p-3 sm:grid-cols-2">
          {settled === "partielle" && (
            <Field label="Somme déjà réglée" htmlFor="x-partial" error={show("partial")}>
              <AmountInput id="x-partial" value={partial} onValueChange={setPartial} invalid={!!show("partial")} />
            </Field>
          )}
          <Field label="Mode de règlement" htmlFor="x-method">
            <NativeSelect id="x-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {METHOD_LABEL[m]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {settled === "payee" && amount ? <p className="self-end pb-2 text-xs text-muted-foreground">Règlement de {fmtFCFA(amount)} enregistré à la date de la dépense.</p> : null}
        </div>
      )}

      <Field label="Description (facultatif)" htmlFor="x-desc">
        <Textarea id="x-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Prestataire, détail de l'intervention…" />
      </Field>

      <Field label="Justificatif (facultatif)" htmlFor="x-file" error={show("file")}>
        {file ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-[13px]">
            <span className="flex min-w-0 items-center gap-2">
              <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate">{file.name}</span>
            </span>
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => pickFile(null)} aria-label="Retirer le justificatif">
              <X aria-hidden />
            </Button>
          </div>
        ) : (
          <label htmlFor="x-file" className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground">
            <Paperclip className="size-4" aria-hidden /> Joindre une photo de reçu, une facture ou un PDF
          </label>
        )}
        <input id="x-file" type="file" accept={RECEIPT_ACCEPT} className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden />
          Démonstration : le fichier reste uniquement en mémoire dans cet onglet, n&apos;est ni enregistré ni envoyé, et disparaît au rechargement. N&apos;ajoutez pas de document sensible.
        </p>
      </Field>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit">Enregistrer la dépense</Button>
      </DialogFooter>
    </form>
  )
}
