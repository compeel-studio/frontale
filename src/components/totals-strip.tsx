import { fmtFCFA } from "@/lib/format"

/** Les trois chiffres à toujours distinguer : facturé, encaissé déclaré, reste à payer. */
export function TotalsStrip({ billed, collected, remaining, billedLabel = "Total facturé", collectedLabel = "Total encaissé déclaré", remainingLabel = "Reste à payer", dots = ["bg-billed", "bg-collected", "bg-due"] }: {
  billed: number
  collected: number
  remaining: number
  billedLabel?: string
  collectedLabel?: string
  remainingLabel?: string
  dots?: string[]
}) {
  const items = [
    { label: billedLabel, value: billed, dot: dots[0] },
    { label: collectedLabel, value: collected, dot: dots[1] },
    { label: remainingLabel, value: remaining, dot: dots[2] },
  ]
  return (
    <dl className="mb-4 grid grid-cols-1 divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {items.map((i) => (
        <div key={i.label} className="px-4 py-3">
          <dt className="flex items-center gap-1.5 text-[14px] text-muted-foreground">
            <span className={`size-2 rounded-sm ${i.dot}`} aria-hidden />
            {i.label}
          </dt>
          <dd className="num mt-1 text-[20px] font-medium sm:text-[24px]">{fmtFCFA(i.value)}</dd>
        </div>
      ))}
    </dl>
  )
}
