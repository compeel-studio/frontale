import { fmtFCFA } from "@/lib/format"

/** Chiffres clés d'une liste : seulement ce qui est passé en paramètre, jamais mélangés. */
export function TotalsStrip({ items }: { items: { label: string; value: number; dot: string }[] }) {
  return (
    <dl className={`mb-5 grid grid-cols-1 divide-y rounded-xl border bg-card sm:divide-x sm:divide-y-0 ${items.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
      {items.map((i) => (
        <div key={i.label} className="px-5 py-4">
          <dt className="flex items-center gap-2 text-[16px] text-muted-foreground">
            <span className={`size-2 rounded-sm ${i.dot}`} aria-hidden />
            {i.label}
          </dt>
          <dd className="num mt-1 text-[30px] font-medium leading-tight sm:text-[32px]">{fmtFCFA(i.value)}</dd>
        </div>
      ))}
    </dl>
  )
}
