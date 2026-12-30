"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, FilePlus2, FileText } from "lucide-react"
import { toast } from "sonner"
import { useApp } from "@/components/app-context"
import { EmptyState, PageHeader, Panel, PhasePill, StatusBadge } from "@/components/ui-kit"
import { Button, buttonVariants } from "@/components/ui/button"
import { fmtDateLong } from "@/lib/dates"
import { invoiceFigures, rentalPhase } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { createInvoice } from "@/lib/store"
import { UNIT_LABEL, UNIT_PLURAL } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function LocationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { state, today } = useApp()
  const rental = state.rentals.find((r) => r.id === id)

  if (!rental)
    return (
      <EmptyState
        icon={<FileText />}
        title="Location introuvable"
        description="Elle a peut-être disparu après une réinitialisation de la démo."
        action={<Link href="/locations" className={cn(buttonVariants())}>Retour aux locations</Link>}
      />
    )

  const property = state.properties.find((p) => p.id === rental.propertyId)
  const invoice = state.invoices.find((i) => i.rentalId === rental.id)
  const figs = invoice ? invoiceFigures(invoice, state.payments) : null

  return (
    <>
      <Link href="/locations" className="mb-1 inline-flex min-h-[44px] items-center gap-1 text-[14px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Locations
      </Link>
      <PageHeader
        title={rental.client}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {property?.name} · {fmtDateLong(rental.start)} → {fmtDateLong(rental.end)} <PhasePill phase={rentalPhase(rental, today)} />
          </span>
        }
        actions={
          invoice ? (
            <Link href={`/factures/${invoice.id}`} className={cn(buttonVariants())}>
              <FileText aria-hidden /> Voir la facture {invoice.number}
            </Link>
          ) : (
            <Button
              onClick={() => {
                const res = createInvoice(rental.id)
                if (res.ok) {
                  toast.success(`Facture ${res.value.number} générée`)
                  router.push(`/factures/${res.value.id}`)
                } else toast.error(res.error)
              }}
            >
              <FilePlus2 aria-hidden /> Générer la facture
            </Button>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px] lg:items-start">
        <Panel title="Détail du montant">
          <dl className="space-y-3 text-[15px]">
            <div className="flex justify-between gap-4">
              <dt>
                Location · {rental.quantity} {rental.quantity > 1 ? UNIT_PLURAL[rental.unit] : UNIT_LABEL[rental.unit]} × {fmtFCFA(rental.rate)}
              </dt>
              <dd className="num">{fmtFCFA(rental.baseAmount)}</dd>
            </div>
            {rental.supplements.map((s) => (
              <div key={s.id} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{s.label}</dt>
                <dd className="num">{fmtFCFA(s.amount)}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 border-t pt-3">
              <dt className="font-medium">Total</dt>
              <dd className="num text-[24px] font-medium">{fmtFCFA(rental.total)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Facturation">
          {invoice && figs ? (
            <div className="space-y-3 text-[15px]">
              <div className="flex items-center justify-between">
                <span className="num font-medium">{invoice.number}</span>
                <StatusBadge status={figs.status} />
              </div>
              <div className="flex justify-between"><span className="text-muted-foreground">Encaissé</span><span className="num">{fmtFCFA(figs.paid)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Reste à payer</span><span className="num font-medium">{fmtFCFA(figs.balance)}</span></div>
            </div>
          ) : (
            <p className="text-[15px] text-muted-foreground">Pas encore facturée.</p>
          )}
        </Panel>
      </div>
    </>
  )
}
