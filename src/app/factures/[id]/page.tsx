"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, Plus, Printer } from "lucide-react"
import { useApp } from "@/components/app-context"
import { PaymentDialog } from "@/components/payment-dialog"
import { EmptyState, OverdueTag, PageHeader, Panel, StatusBadge } from "@/components/ui-kit"
import { Button, buttonVariants } from "@/components/ui/button"
import { fmtDate, fmtDateLong, isoDay } from "@/lib/dates"
import { invoiceFigures, isOverdue } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { METHOD_LABEL, ROLE_LABEL, STATUS_LABEL, UNIT_LABEL, UNIT_PLURAL } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function FactureDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { state, today } = useApp()
  const [paying, setPaying] = useState(false)
  const invoice = state.invoices.find((i) => i.id === id)

  if (!invoice)
    return (
      <EmptyState
        title="Facture introuvable"
        description="Elle a peut-être disparu après une réinitialisation de la démo."
        action={<Link href="/factures" className={cn(buttonVariants())}>Retour aux factures</Link>}
      />
    )

  const f = invoiceFigures(invoice, state.payments)
  const s = invoice.snapshot
  const payments = state.payments.filter((p) => p.invoiceId === invoice.id).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  const late = isOverdue(invoice, f, today)

  return (
    <>
      <div className="print:hidden">
        <Link href="/factures" className="mb-3 inline-flex items-center gap-1 text-[14px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Factures
        </Link>
        <PageHeader
          title={`Facture ${invoice.number}`}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {s.client} · {s.propertyName} <StatusBadge status={f.status} /> {late && <OverdueTag />}
            </span>
          }
          actions={
            <>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer aria-hidden /> Imprimer / PDF
              </Button>
              {f.balance > 0 && (
                <Button onClick={() => setPaying(true)}>
                  <Plus aria-hidden /> Enregistrer un paiement
                </Button>
              )}
            </>
          }
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,920px)_320px] lg:items-start print:block">
        {/* Document imprimable */}
        <article className="rounded-xl border bg-card p-6 sm:p-10 print:rounded-none print:border-0 print:p-0" aria-label={`Facture ${invoice.number}`}>
          <header className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-lg font-medium tracking-tight">Patrimoine Joël Amouzou</p>
              <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">
                Gestion locative
                <br />
                Lomé, Togo
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Facture</p>
              <p className="num mt-1 text-lg font-medium">{invoice.number}</p>
              <p className="num mt-1 text-[14px] text-muted-foreground">Émise le {fmtDateLong(invoice.issuedAt)}</p>
              <p className="num text-[14px] text-muted-foreground">Échéance le {fmtDateLong(invoice.dueAt)}</p>
            </div>
          </header>

          <section className="mt-8 grid gap-6 border-y py-5 text-[14px] sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Client</p>
              <p className="mt-1 text-sm font-medium">{s.client}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Logement</p>
              <p className="mt-1 text-sm font-medium">{s.propertyName}</p>
              <p className="text-muted-foreground">Réf. {s.propertyRef}</p>
              <p className="num mt-1 text-muted-foreground">
                Séjour du {fmtDate(s.start)} au {fmtDate(s.end)}
              </p>
            </div>
          </section>

          <table className="mt-6 w-full text-[14px]">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 font-medium">Désignation</th>
                <th className="pb-2 text-right font-medium">Quantité</th>
                <th className="hidden pb-2 text-right font-medium sm:table-cell">Prix unitaire</th>
                <th className="pb-2 text-right font-medium">Montant</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <tr className="border-b">
                <td className="py-3 pr-3">
                  <p className="font-medium">Location · {s.propertyName}</p>
                  <p className="text-xs text-muted-foreground">Tarif appliqué : {fmtFCFA(s.rate)} / {UNIT_LABEL[s.unit]}</p>
                </td>
                <td className="num py-3 text-right">
                  {s.quantity} {s.quantity > 1 ? UNIT_PLURAL[s.unit] : UNIT_LABEL[s.unit]}
                </td>
                <td className="num hidden py-3 text-right sm:table-cell">{fmtFCFA(s.rate)}</td>
                <td className="num py-3 text-right">{fmtFCFA(s.baseAmount)}</td>
              </tr>
              {s.supplements.map((x) => (
                <tr key={x.id} className="border-b">
                  <td className="py-3 pr-3">{x.label}</td>
                  <td className="num py-3 text-right">1</td>
                  <td className="num hidden py-3 text-right sm:table-cell">{fmtFCFA(x.amount)}</td>
                  <td className="num py-3 text-right">{fmtFCFA(x.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto mt-5 w-full max-w-xs space-y-2 text-[14px]">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="font-medium">Total facturé</dt>
              <dd className="num text-base font-medium">{fmtFCFA(s.total)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Paiements enregistrés</dt>
              <dd className="num">− {fmtFCFA(f.paid)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t pt-2">
              <dt className="font-medium">Solde restant dû</dt>
              <dd className="num text-base font-medium">{fmtFCFA(f.balance)}</dd>
            </div>
          </dl>

          <section className="mt-8">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Paiements enregistrés</h2>
            {payments.length === 0 ? (
              <p className="mt-2 text-[14px] text-muted-foreground">Aucun paiement enregistré à ce jour.</p>
            ) : (
              <table className="mt-2 w-full text-[14px]">
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="num py-2 pr-3">{fmtDate(p.date)}</td>
                      <td className="py-2 pr-3">{METHOD_LABEL[p.method]}{p.note ? <span className="text-muted-foreground"> · {p.note}</span> : null}</td>
                      <td className="num py-2 text-right">{fmtFCFA(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <footer className="mt-10 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
            Statut : {STATUS_LABEL[f.status]}. Les montants ci-dessus sont ceux du jour de l&apos;émission et ne changent pas si le tarif du logement évolue. Document généré avec Frontale.
          </footer>
        </article>

        {/* Panneau latéral */}
        <aside className="space-y-4 lg:sticky lg:top-20 print:hidden">
          <Panel title="Situation financière" bodyClassName="space-y-3">
            <Line label="Total facturé" value={fmtFCFA(f.total)} dot="bg-billed" />
            <Line label="Total encaissé déclaré" value={fmtFCFA(f.paid)} dot="bg-collected" />
            <div className="border-t pt-3">
              <Line label="Reste à payer" value={fmtFCFA(f.balance)} dot="bg-due" strong />
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-secondary"
              role="img"
              aria-label={`${Math.round((f.paid / f.total) * 100)} % encaissé`}
            >
              <div className="h-full rounded-full bg-collected" style={{ width: `${Math.min(100, (f.paid / f.total) * 100)}%` }} />
            </div>
            {f.balance > 0 && (
              <Button className="w-full" onClick={() => setPaying(true)}>
                <Plus aria-hidden /> Enregistrer un paiement
              </Button>
            )}
          </Panel>
          <Panel title="Historique" bodyClassName="space-y-2 text-[14px]">
            <p className="text-muted-foreground">Facture émise par le {ROLE_LABEL[invoice.createdBy].toLowerCase()} le {fmtDate(isoDay(invoice.createdAt))}.</p>
            {payments.map((p) => (
              <p key={p.id} className="text-muted-foreground">
                Paiement de <span className="num text-foreground">{fmtFCFA(p.amount)}</span> le {fmtDate(p.date)} saisi par le {ROLE_LABEL[p.createdBy].toLowerCase()}.
              </p>
            ))}
            <Link href={`/locations/${invoice.rentalId}`} className="inline-block pt-1 font-medium text-primary hover:underline">
              Voir la location
            </Link>
          </Panel>
        </aside>
      </div>

      <PaymentDialog open={paying} onOpenChange={setPaying} state={state} today={today} invoiceId={invoice.id} />
    </>
  )
}

function Line({ label, value, dot, strong }: { label: string; value: string; dot: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[14px]">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <span className={`size-2 rounded-sm ${dot}`} aria-hidden />
        {label}
      </span>
      <span className={cn("num", strong ? "text-base font-medium" : "font-medium")}>{value}</span>
    </div>
  )
}
