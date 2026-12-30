"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, ExternalLink, FileText, Plus } from "lucide-react"
import { useApp } from "@/components/app-context"
import { ExpensePaymentDialog } from "@/components/expense-payment-dialog"
import { EmptyState, ExpenseStatusBadge, PageHeader, Panel } from "@/components/ui-kit"
import { Button, buttonVariants } from "@/components/ui/button"
import { fmtDate, fmtDateLong } from "@/lib/dates"
import { expenseFigures } from "@/lib/finance"
import { fmtFCFA } from "@/lib/format"
import { getReceipt } from "@/lib/receipts"
import { CATEGORY_LABEL, METHOD_LABEL } from "@/lib/types"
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
      <Link href="/depenses" className="mb-1 inline-flex min-h-[44px] items-center gap-1 text-[14px] text-muted-foreground hover:text-foreground">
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
          <Panel title="Montants">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-[15px] text-muted-foreground">Engagé</dt>
                <dd className="num mt-1 text-[24px] font-medium">{fmtFCFA(f.total)}</dd>
              </div>
              <div>
                <dt className="text-[15px] text-muted-foreground">Payé</dt>
                <dd className="num mt-1 text-[24px] font-medium">{fmtFCFA(f.paid)}</dd>
              </div>
              <div>
                <dt className="text-[15px] text-muted-foreground">Reste à payer</dt>
                <dd className="num mt-1 text-[24px] font-medium">{fmtFCFA(f.balance)}</dd>
              </div>
            </dl>
            {expense.description && <p className="mt-4 text-[14px] text-muted-foreground">{expense.description}</p>}
          </Panel>

          <Panel title="Règlements">
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun règlement.</p>
            ) : (
              <table className="w-full text-[14px]">
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="num py-2.5 pr-3">{fmtDate(p.date)}</td>
                      <td className="py-2.5 pr-3">
                        {METHOD_LABEL[p.method]}
                        {p.note ? <span className="text-muted-foreground"> · {p.note}</span> : null}
                      </td>
                      <td className="num py-2.5 text-right font-medium">{fmtFCFA(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                  <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-3 text-[14px]">
                    <FileText className="size-5 text-muted-foreground" aria-hidden /> <span className="truncate">{file.name}</span>
                  </div>
                )}
                <a href={file.url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                  <ExternalLink aria-hidden /> Ouvrir le justificatif
                </a>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Justificatif « {expense.receipt.name} » non disponible après rechargement (démonstration).
              </p>
            )}
          </Panel>
        </div>
      </div>

      <ExpensePaymentDialog open={paying} onOpenChange={setPaying} expense={expense} balance={f.balance} paid={f.paid} today={today} />
    </>
  )
}
