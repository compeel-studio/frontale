import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import type { ReactNode } from "react"
import { fmtPct } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Delta({ value, label, neutral }: { value: number | null; label: string; neutral?: boolean }) {
  if (value === null) return <span className="text-xs text-muted-foreground">Comparaison indisponible</span>
  const up = value >= 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      <span className={cn("inline-flex items-center gap-0.5 font-medium", neutral ? "text-foreground" : up ? "text-[#14553c]" : "text-[#8f2a22]")}>
        <Icon className="size-3.5" aria-hidden />
        {fmtPct(Math.abs(value))}
        <span className="sr-only">{up ? " de hausse" : " de baisse"}</span>
      </span>
      {label}
    </span>
  )
}

export function KpiTile({
  label,
  dot,
  value,
  sub,
  emphasis,
  hint,
}: {
  label: string
  dot?: string
  value: ReactNode
  sub?: ReactNode
  emphasis?: boolean
  hint?: string
}) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-xl border bg-card p-4", emphasis && "border-primary/30 bg-[#f1f7f3]")} title={hint}>
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        {dot && <span className={cn("size-2 shrink-0 rounded-sm", dot)} aria-hidden />}
        <span className="truncate">{label}</span>
      </p>
      <p className={cn("num mt-2 font-medium tracking-tight", emphasis ? "text-[22px] xl:text-[24px]" : "text-[20px] xl:text-[22px]")}>{value}</p>
      {sub && <div className="mt-1.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}
