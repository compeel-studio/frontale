import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { fmtPct } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Variation par rapport à la période précédente (affichée seulement si l'historique la couvre). */
export function Delta({ value, label, neutral }: { value: number | null; label: string; neutral?: boolean }) {
  if (value === null) return <span className="text-[14px] text-muted-foreground">Comparaison indisponible</span>
  const up = value >= 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-muted-foreground">
      <span className={cn("inline-flex items-center gap-0.5 font-medium", neutral ? "text-foreground" : up ? "text-[#14553c]" : "text-[#8f2a22]")}>
        <Icon className="size-3.5" aria-hidden />
        {fmtPct(Math.abs(value))}
        <span className="sr-only">{up ? " de hausse" : " de baisse"}</span>
      </span>
      {label}
    </span>
  )
}
