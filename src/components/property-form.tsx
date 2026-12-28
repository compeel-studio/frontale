"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AmountInput } from "@/components/amount-input"
import { Field, NativeSelect } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { saveProperty } from "@/lib/store"
import { TYPE_LABEL, UNIT_LABEL, type Property, type PropertyType, type Unit } from "@/lib/types"

const PREFIX: Record<PropertyType, string> = { chambre: "CHB", studio: "STU", appartement: "APT", maison: "MAI" }

function suggestRef(type: PropertyType, all: Property[]): string {
  const prefix = PREFIX[type]
  const max = all.reduce((m, p) => (p.ref.startsWith(prefix + "-") ? Math.max(m, Number(p.ref.slice(4)) || 0) : m), 0)
  return `${prefix}-${String(max + 1).padStart(3, "0")}`
}

export function PropertyFormDialog({
  open,
  onOpenChange,
  property,
  all,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  property?: Property | null
  all: Property[]
}) {
  // Le formulaire est remonté à chaque ouverture (clé) : pas d'état résiduel.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <Form key={property?.id ?? "new"} property={property ?? null} all={all} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function Form({ property, all, onDone }: { property: Property | null; all: Property[]; onDone: () => void }) {
  const editing = !!property
  const [name, setName] = useState(property?.name ?? "")
  const [type, setType] = useState<PropertyType>(property?.type ?? "studio")
  const [ref, setRef] = useState(property?.ref ?? suggestRef("studio", all))
  const [refTouched, setRefTouched] = useState(editing)
  const [rate, setRate] = useState<number | null>(property?.rate ?? null)
  const [unit, setUnit] = useState<Unit>(property?.unit ?? "nuit")
  const [description, setDescription] = useState(property?.description ?? "")
  const [errors, setErrors] = useState<Record<string, string>>({})

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = "Indiquez le nom du logement."
    if (!ref.trim()) next.ref = "Indiquez une référence."
    else if (all.some((p) => p.id !== property?.id && p.ref.toLowerCase() === ref.trim().toLowerCase())) next.ref = "Cette référence est déjà utilisée."
    if (!rate || rate <= 0) next.rate = "Indiquez un tarif supérieur à zéro."
    setErrors(next)
    if (Object.keys(next).length) return
    saveProperty({ name: name.trim(), ref: ref.trim().toUpperCase(), type, rate: rate!, unit, description: description.trim() || undefined }, property?.id)
    toast.success(editing ? "Logement modifié" : "Logement ajouté", { description: name.trim() })
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{editing ? "Modifier le logement" : "Ajouter un logement"}</DialogTitle>
        <DialogDescription>
          {editing ? "Le changement de tarif ne modifie ni les locations ni les factures déjà enregistrées." : "Quelques informations suffisent pour pouvoir enregistrer des locations."}
        </DialogDescription>
      </DialogHeader>

      <Field label="Nom du logement" htmlFor="p-name" error={errors.name}>
        <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Studio Bè Plage" aria-invalid={!!errors.name} autoFocus />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="p-type">
          <NativeSelect
            id="p-type"
            value={type}
            onChange={(e) => {
              const t = e.target.value as PropertyType
              setType(t)
              if (!refTouched) setRef(suggestRef(t, all))
            }}
          >
            {(Object.keys(TYPE_LABEL) as PropertyType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Référence" htmlFor="p-ref" error={errors.ref}>
          <Input
            id="p-ref"
            value={ref}
            onChange={(e) => {
              setRef(e.target.value)
              setRefTouched(true)
            }}
            aria-invalid={!!errors.ref}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tarif de référence" htmlFor="p-rate" error={errors.rate}>
          <AmountInput id="p-rate" value={rate} onValueChange={setRate} invalid={!!errors.rate} placeholder="25 000" />
        </Field>
        <Field label="Par" htmlFor="p-unit">
          <NativeSelect id="p-unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            {(Object.keys(UNIT_LABEL) as Unit[]).map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Field label="Description (facultatif)" htmlFor="p-desc">
        <Textarea id="p-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Équipements, quartier, consignes…" />
      </Field>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit">{editing ? "Enregistrer" : "Ajouter le logement"}</Button>
      </DialogFooter>
    </form>
  )
}
