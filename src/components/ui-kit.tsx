"use client"

import Link from "next/link"
import { forwardRef, type ReactNode, type SelectHTMLAttributes } from "react"
import { cn } from "@/lib/utils"
import { EXPENSE_STATUS_LABEL, STATUS_LABEL, type PaymentStatus } from "@/lib/types"
import { CircleAlert, CircleCheck, CircleDashed, CircleDot } from "lucide-react"

/** Ligne compacte pour les listes sur téléphone : titre, détail, montant, état. */
export function MobileRow({ title, sub, amount, aside, onClick }: { title: ReactNode; sub?: ReactNode; amount?: ReactNode; aside?: ReactNode; onClick?: () => void }) {
  return (
    <li onClick={onClick} className={cn("flex min-h-[64px] items-center justify-between gap-3 px-4 py-3", onClick && "cursor-pointer active:bg-secondary/60")}>
      <div className="min-w-0">
        <div className="text-[16px] font-medium leading-snug">{title}</div>
        {sub && <div className="mt-0.5 text-[14px] leading-snug text-muted-foreground">{sub}</div>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {amount && <div className="num text-[17px] font-medium">{amount}</div>}
        {aside}
      </div>
    </li>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[26px] font-medium tracking-tight text-foreground sm:text-[30px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[15px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[19px] font-medium text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 text-[14px] text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cn("p-4 sm:p-5", (title || actions) && "pt-3 sm:pt-4", bodyClassName)}>{children}</div>
    </section>
  )
}

const STATUS_STYLE: Record<PaymentStatus, { cls: string; Icon: typeof CircleCheck }> = {
  payee: { cls: "bg-[#e3efe8] text-[#14553c]", Icon: CircleCheck },
  partielle: { cls: "bg-[#f6ecd6] text-[#7a4d06]", Icon: CircleDot },
  impayee: { cls: "bg-[#f4e1de] text-[#8f2a22]", Icon: CircleDashed },
}

export function StatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const { cls, Icon } = STATUS_STYLE[status]
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", cls, className)}>
      <Icon className="size-3" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function Pill({ tone = "neutral", children, icon }: { tone?: "neutral" | "green" | "amber" | "red" | "blue"; children: ReactNode; icon?: ReactNode }) {
  const tones = {
    neutral: "bg-secondary text-muted-foreground",
    green: "bg-[#e3efe8] text-[#14553c]",
    amber: "bg-[#f6ecd6] text-[#7a4d06]",
    red: "bg-[#f4e1de] text-[#8f2a22]",
    blue: "bg-[#e1e9f4] text-[#2a4f86]",
  }
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", tones[tone])}>
      {icon}
      {children}
    </span>
  )
}

export function OverdueTag() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#f4e1de] px-2 py-0.5 text-xs font-medium text-[#8f2a22]">
      <CircleAlert className="size-3" aria-hidden />
      En retard
    </span>
  )
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center">
      {icon && <div className="mb-3 text-muted-foreground [&_svg]:size-6">{icon}</div>}
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  hint?: ReactNode
  error?: string | null
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-[14px] font-medium text-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="flex items-start gap-1 text-xs text-destructive">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

export const NativeSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(function NativeSelect(
  { className, invalid, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-11 w-full appearance-none sm:h-10 rounded-lg border border-input bg-card bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat py-1 pl-3 pr-8 text-[16px] outline-none sm:text-[15px] transition-colors",
        "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23646b66%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22m6 9 6 6 6-6%22/></svg>')]",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
})

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  label: string
  size?: "sm" | "md"
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border bg-secondary/60 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
            size === "sm" ? "px-2.5 py-1.5 text-[14px]" : "px-3 py-2.5 text-[14px] sm:py-1.5",
            value === o.value ? "bg-card text-foreground ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("font-medium text-primary underline-offset-4 hover:underline", className)}>
      {children}
    </Link>
  )
}

export function Money({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("num whitespace-nowrap", className)}>{children}</span>
}

export function PhasePill({ phase }: { phase: "en_cours" | "a_venir" | "terminee" }) {
  if (phase === "en_cours") return <Pill tone="green">En cours</Pill>
  if (phase === "a_venir") return <Pill tone="blue">À venir</Pill>
  return <Pill>Terminée</Pill>
}

export function ExpenseStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const { cls, Icon } = STATUS_STYLE[status]
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", cls, className)}>
      <Icon className="size-3" aria-hidden />
      {EXPENSE_STATUS_LABEL[status]}
    </span>
  )
}
