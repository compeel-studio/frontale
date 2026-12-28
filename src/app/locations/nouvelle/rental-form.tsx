"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { ArrowLeft, CircleAlert, CircleCheck, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { useApp } from "@/components/app-context"
import { AmountInput } from "@/components/amount-input"
import { Field, NativeSelect, PageHeader, Panel, Segmented } from "@/components/ui-kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { addDays, fmtDate, fmtDateLong, isValidISO } from "@/lib/dates"
import { CONVENTIONS, billedUntil, computeRental, convertRate, findConflict, nextFreeDate } from "@/lib/finance"
import { fmtFCFA, fmtNumber } from "@/lib/format"
import { createInvoice, createRental } from "@/lib/store"
import { UNIT_LABEL, UNIT_PLURAL, type Supplement, type Unit } from "@/lib/types"
import { cn } from "@/lib/utils"

const QUICK = ["Électricité", "Eau", "Nettoyage"]

let sid = 0
const newSupp = (label = "", amount = 0): Supplement => ({ id: `new${++sid}`, label, amount })

export function RentalForm() {
  const { state, today } = useApp()
  const router = useRouter()
  const params = useSearchParams()
  const preset = state.properties.find((p) => p.id === params.get("logement"))

  const [propertyId, setPropertyId] = useState(preset?.id ?? "")
  const [client, setClient] = useState("")
  const [start, setStart] = useState(today)
  const [end, setEnd] = useState("")
  const [unit, setUnit] = useState<Unit>(preset?.unit ?? "nuit")
  const [rate, setRate] = useState<number | null>(preset?.rate ?? null)
  const [supps, setSupps] = useState<Supplement[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const property = state.properties.find((p) => p.id === propertyId)

  function choosePropertyAndReset(id: string) {
    setPropertyId(id)
    const p = state.properties.find((x) => x.id === id)
    if (p) {
      setUnit(p.unit)
      setRate(p.rate)
    }
  }

  function chooseUnit(u: Unit) {
    // Le tarif de référence est converti à titre indicatif ; il reste modifiable.
    if (property) setRate(convertRate(property.rate, property.unit, u))
    setUnit(u)
  }

  const datesOk = isValidISO(start) && isValidISO(end) && end > start
  const conflict = useMemo(
    () => (property && datesOk ? findConflict(state.rentals, property.id, start, end) : undefined),
    [property, datesOk, state.rentals, start, end],
  )
  const calc = useMemo(() => computeRental(datesOk ? start : today, datesOk ? end : today, unit, rate ?? 0, supps), [datesOk, start, end, today, unit, rate, supps])
  const cleanSupps = supps.filter((s) => s.label.trim() && s.amount > 0)

  const errors: Record<string, string> = {}
  if (!property) errors.property = "Choisissez un logement."
  if (!client.trim()) errors.client = "Indiquez le nom du client."
  if (!isValidISO(start)) errors.start = "Choisissez la date d'arrivée."
  if (!isValidISO(end)) errors.end = "Choisissez la date de départ."
  else if (isValidISO(start) && end <= start) errors.end = "Le départ doit être après l'arrivée."
  if (!rate || rate <= 0) errors.rate = "Indiquez le tarif appliqué."
  if (conflict) errors.dates = "Ces dates ne sont pas disponibles pour ce logement."
  const suppErrors = supps.some((s) => (s.label.trim() && !(s.amount > 0)) || (!s.label.trim() && s.amount > 0))
  if (suppErrors) errors.supps = "Chaque supplément doit avoir un libellé et un montant."
  const valid = Object.keys(errors).length === 0

  function save(andInvoice: boolean) {
    setSubmitted(true)
    setFormError(null)
    if (!valid || !property) return
    const res = createRental({ propertyId: property.id, client, start, end, unit, rate: rate!, supplements: cleanSupps })
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    if (andInvoice) {
      const inv = createInvoice(res.value.id)
      if (inv.ok) {
        toast.success(`Facture ${inv.value.number} générée`, { description: `${client.trim()} · ${fmtFCFA(res.value.total)}` })
        router.push(`/factures/${inv.value.id}`)
        return
      }
    }
    toast.success("Location enregistrée", { description: `${client.trim()} · ${property.name}` })
    router.push(`/locations/${res.value.id}`)
  }

  const show = (k: string) => (submitted ? errors[k] : undefined)
  const addQuick = (label: string) => setSupps((s) => (s.some((x) => x.label === label) ? s : [...s, newSupp(label)]))
  const upd = (id: string, patch: Partial<Supplement>) => setSupps((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const until = datesOk ? billedUntil(start, calc.quantity, unit, end) : null

  return (
    <>
      <Link href="/locations" className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Locations
      </Link>
      <PageHeader title="Nouvelle location" description="Choisissez le logement et les dates : la disponibilité et le montant sont calculés automatiquement." />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            save(false)
          }}
          className="space-y-5"
        >
          <Panel title="Séjour">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Logement" htmlFor="r-prop" error={show("property")}>
                <NativeSelect id="r-prop" value={propertyId} onChange={(e) => choosePropertyAndReset(e.target.value)} invalid={!!show("property")}>
                  <option value="">Choisir un logement…</option>
                  {[...state.properties]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.ref})
                      </option>
                    ))}
                </NativeSelect>
              </Field>
              <Field label="Nom du client" htmlFor="r-client" error={show("client")}>
                <Input id="r-client" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Ex. Afi Agbessi" autoComplete="off" aria-invalid={!!show("client")} />
              </Field>
              <Field label="Date d'arrivée" htmlFor="r-start" error={show("start")}>
                <Input id="r-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} aria-invalid={!!show("start")} />
              </Field>
              <Field label="Date de départ" htmlFor="r-end" error={show("end")}>
                <Input id="r-end" type="date" value={end} min={start ? addDays(start, 1) : undefined} onChange={(e) => setEnd(e.target.value)} aria-invalid={!!show("end")} />
              </Field>
            </div>

            {/* Disponibilité en direct */}
            <div className="mt-4" aria-live="polite">
              {property && datesOk && !conflict && (
                <p className="flex items-start gap-2 rounded-lg bg-[#e3efe8] px-3 py-2 text-[13px] text-[#14553c]">
                  <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    {property.name} est disponible du {fmtDateLong(start)} au {fmtDateLong(end)}.
                  </span>
                </p>
              )}
              {property && datesOk && conflict && (
                <div className="flex flex-col gap-2 rounded-lg bg-[#f4e1de] px-3 py-2 text-[13px] text-[#8f2a22]">
                  <p className="flex items-start gap-2">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      Indisponible : déjà réservé du {fmtDateLong(conflict.start)} au {fmtDateLong(conflict.end)} ({conflict.client}).
                    </span>
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="self-start bg-card text-foreground"
                    onClick={() => {
                      const free = nextFreeDate(state.rentals, property.id, start)
                      setStart(free)
                      setEnd("")
                    }}
                  >
                    Arriver le {fmtDate(nextFreeDate(state.rentals, property.id, start))}, première date libre
                  </Button>
                </div>
              )}
              {!(property && datesOk) && <p className="text-xs text-muted-foreground">Renseignez le logement et les deux dates pour vérifier la disponibilité.</p>}
            </div>
          </Panel>

          <Panel title="Tarif" description={property ? `Tarif de référence du logement : ${fmtFCFA(property.rate)} / ${UNIT_LABEL[property.unit]}` : "Choisissez d'abord un logement."}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Unité tarifaire" htmlFor="r-unit">
                <div>
                  <Segmented<Unit>
                    label="Unité tarifaire"
                    value={unit}
                    onChange={chooseUnit}
                    options={[
                      { value: "nuit", label: "Nuit" },
                      { value: "semaine", label: "Semaine" },
                      { value: "mois", label: "Mois" },
                    ]}
                  />
                </div>
              </Field>
              <Field label={`Tarif par ${UNIT_LABEL[unit]}`} htmlFor="r-rate" error={show("rate")} hint={property && unit !== property.unit ? "Tarif converti à partir du tarif de référence. Modifiable." : undefined}>
                <AmountInput id="r-rate" value={rate} onValueChange={setRate} invalid={!!show("rate")} />
              </Field>
            </div>

            <div className="mt-4 rounded-lg border bg-background px-3 py-2.5">
              <p className="text-[13px]">
                Quantité facturée :{" "}
                <strong className="num font-medium">
                  {datesOk ? `${calc.quantity} ${calc.quantity > 1 ? UNIT_PLURAL[unit] : UNIT_LABEL[unit]}` : "—"}
                </strong>
                {datesOk && unit !== "nuit" && until && <span className="text-muted-foreground"> (du {fmtDate(start)} au {fmtDate(until)})</span>}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{CONVENTIONS[unit]}</p>
            </div>
          </Panel>

          <Panel title="Suppléments" description="Frais facultatifs ajoutés au montant de la location.">
            <div className="flex flex-wrap gap-2">
              {QUICK.map((l) => {
                const on = supps.some((s) => s.label === l)
                return (
                  <Button key={l} type="button" variant="outline" size="sm" disabled={on} onClick={() => addQuick(l)}>
                    <Plus aria-hidden /> {l}
                  </Button>
                )
              })}
              <Button type="button" variant="outline" size="sm" onClick={() => setSupps((s) => [...s, newSupp()])}>
                <Plus aria-hidden /> Autre supplément
              </Button>
            </div>

            {supps.length > 0 && (
              <ul className="mt-4 space-y-3">
                {supps.map((s) => {
                  const rowErr = submitted && ((s.label.trim() && !(s.amount > 0)) || (!s.label.trim() && s.amount > 0) || (!s.label.trim() && !s.amount))
                  return (
                    <li key={s.id} className="grid grid-cols-[1fr_auto] items-start gap-2 sm:grid-cols-[1fr_190px_auto]">
                      <Input
                        value={s.label}
                        onChange={(e) => upd(s.id, { label: e.target.value })}
                        placeholder="Libellé"
                        aria-label="Libellé du supplément"
                        aria-invalid={rowErr || undefined}
                        className="h-9"
                      />
                      <div className="order-3 col-span-2 sm:order-none sm:col-span-1">
                        <AmountInput value={s.amount || null} onValueChange={(v) => upd(s.id, { amount: v ?? 0 })} aria-label={`Montant ${s.label || "du supplément"}`} invalid={rowErr || undefined} />
                      </div>
                      <Button type="button" variant="ghost" size="icon" onClick={() => setSupps((x) => x.filter((y) => y.id !== s.id))} aria-label={`Retirer ${s.label || "le supplément"}`}>
                        <X aria-hidden />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
            {show("supps") && (
              <p role="alert" className="mt-3 flex items-center gap-1 text-xs text-destructive">
                <CircleAlert className="size-3.5" aria-hidden /> {errors.supps}
              </p>
            )}
          </Panel>

          {formError && (
            <p role="alert" className="flex items-center gap-2 rounded-lg bg-[#f4e1de] px-3 py-2 text-[13px] text-[#8f2a22]">
              <CircleAlert className="size-4" aria-hidden /> {formError}
            </p>
          )}
          {submitted && !valid && (
            <p role="alert" className="flex items-center gap-2 rounded-lg bg-[#f4e1de] px-3 py-2 text-[13px] text-[#8f2a22]">
              <CircleAlert className="size-4 shrink-0" aria-hidden /> Corrigez les champs signalés pour continuer.
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="submit" variant="outline">
              Enregistrer la location
            </Button>
            <Button type="button" onClick={() => save(true)}>
              Enregistrer et générer la facture
            </Button>
          </div>
        </form>

        {/* Récapitulatif */}
        <aside className="lg:sticky lg:top-20">
          <Panel title="Récapitulatif" bodyClassName="space-y-3">
            <dl className="space-y-2 text-[13px]">
              <Row label="Logement" value={property?.name ?? "—"} />
              <Row label="Client" value={client.trim() || "—"} />
              <Row label="Séjour" value={datesOk ? `${fmtDate(start)} → ${fmtDate(end)}` : "—"} />
            </dl>
            <div className="border-t pt-3">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-muted-foreground">
                  {datesOk && rate ? `${calc.quantity} × ${fmtNumber(rate)} FCFA` : "Location"}
                </span>
                <span className="num">{fmtFCFA(calc.baseAmount)}</span>
              </div>
              {cleanSupps.map((s) => (
                <div key={s.id} className="mt-1.5 flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="truncate text-muted-foreground">{s.label}</span>
                  <span className="num">{fmtFCFA(s.amount)}</span>
                </div>
              ))}
            </div>
            <div className={cn("flex items-baseline justify-between gap-3 border-t pt-3")}>
              <span className="text-sm font-medium">Total</span>
              <span className="num text-xl font-medium">{fmtFCFA(calc.total)}</span>
            </div>
          </Panel>
        </aside>
      </div>
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right font-medium">{value}</dd>
    </div>
  )
}
