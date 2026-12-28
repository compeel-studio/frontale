"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, ExternalLink, FileText, Info, Plus } from "lucide-react"
import { useApp } from "@/components/app-context"
import { ExpensePaymentDialog } from "@/components/expense-payment-dialog"
import { EmptyState, ExpenseStatusBadge, PageHeader, Panel } from "@/components/ui-kit"
import { Button, buttonVariants } from "@/components/ui/button"
import { fmtDate, fmtDateLong, isoDay } from "@/lib/dates"
import { expenseFigures } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { getReceipt } from "@/lib/receipts"
import { CATEGORY_LABEL, METHOD_LABEL, ROLE_LABEL } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function DepenseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { state, today } = useApp()
  const [paying, setPaying] = useState(false)
  const expense = state.expenses.find((e) => e.id === id)

  if (!expense)
    return (
      <EmptyState
        icon={<FileText />}
        title="Dépense introuvable"
        description="Elle a peut-être disparu après une réinitialisation de la démo."
        action={<Link href="/depenses" className={cn(buttonVariants())}>Retour aux dépenses</Link>}
      />
    )

  const f = expenseFigures(expense, state.expensePayments)
  const property = state.properties.find((p) => p.id === expense.propertyId)
  const payments = state.expensePayments.filter((p) => p.expenseId === expense.id).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  const file = getReceipt(expense.id)

  return (
    <>
      <Link href="/depenses" className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Dépenses
      </Link>
      <PageHeader
        title={expense.label}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {property?.name} · {CATEGORY_LABEL[expense.category]} · {fmtDateLong(expense.date)} <ExpenseStatusBadge status={f.status} />
          </span>
        }
        actions={
          f.balance > 0 && (
            <Button onClick={() => setPaying(true)}>
              <Plus aria-hidden /> Enregistrer un règlement
            </Button>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-5">
          <Panel title="Situation de la dépense">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Montant engagé</dt>
                <dd className="num mt-1 text-lg font-medium">{fmtFCFA(f.total)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Montant payé</dt>
                <dd className="num mt-1 text-lg font-medium">{fmtFCFA(f.paid)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Reste à payer</dt>
                <dd className="num mt-1 text-lg font-medium">{fmtFCFA(f.balance)}</dd>
              </div>
            </dl>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${Math.round((f.paid / f.total) * 100)} % payé`}>
              <div className="h-full rounded-full bg-[#3d6db5]" style={{ width: `${Math.min(100, (f.paid / f.total) * 100)}%` }} />
            </div>
            {expense.description && <p className="mt-4 text-[13px] text-muted-foreground">{expense.description}</p>}
          </Panel>

          <Panel title="Règlements" description="Le statut est calculé à partir de ces règlements.">
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun règlement enregistré : la dépense est non payée.</p>
            ) : (
              <table className="w-full text-[13px]">
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="num py-2.5 pr-3">{fmtDate(p.date)}</td>
                      <td className="py-2.5 pr-3">
                        {METHOD_LABEL[p.method]}
                        {p.note ? <span className="text-muted-foreground"> · {p.note}</span> : null}
                        <span className="block text-xs text-muted-foreground">Saisi par le {ROLE_LABEL[p.createdBy].toLowerCase()}</span>
                      </td>
                      <td className="num py-2.5 text-right font-medium">{fmtFCFA(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {f.balance > 0 && (
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setPaying(true)}>
                <Plus aria-hidden /> Enregistrer un règlement
              </Button>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Justificatif">
            {!expense.receipt ? (
              <p className="text-sm text-muted-foreground">Aucun justificatif joint à cette dépense.</p>
            ) : file ? (
              <div className="space-y-3">
                {file.type.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={file.url} alt={`Justificatif : ${file.name}`} className="max-h-80 w-full rounded-lg border object-contain bg-background" />
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-3 text-[13px]">
                    <FileText className="size-5 text-muted-foreground" aria-hidden /> <span className="truncate">{file.name}</span>
                  </div>
                )}
                <a href={file.url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                  <ExternalLink aria-hidden /> Ouvrir le justificatif
                </a>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Le justificatif « {expense.receipt.name} » n&apos;est plus disponible : en démonstration, il n&apos;est conservé qu&apos;en mémoire et disparaît au rechargement.
              </p>
            )}
            <p className="mt-4 flex items-start gap-1.5 border-t pt-3 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              Justificatif temporaire de démonstration : ni enregistré ni envoyé.
            </p>
          </Panel>
          <Panel title="Historique" bodyClassName="text-[13px] text-muted-foreground">
            Dépense enregistrée par le {ROLE_LABEL[expense.createdBy].toLowerCase()} le {fmtDate(isoDay(expense.createdAt))}.
          </Panel>
        </div>
      </div>

      <ExpensePaymentDialog open={paying} onOpenChange={setPaying} expense={expense} balance={f.balance} paid={f.paid} today={today} />
    </>
  )
}
