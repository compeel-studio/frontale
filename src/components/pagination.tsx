"use client"

import { useRef } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PAGE_SIZES, type Pagination as P } from "@/lib/use-pagination"
import { cn } from "@/lib/utils"

/**
 * Pagination partagée. Placée juste après la liste ou le tableau qu'elle pagine.
 * - rien si tout tient dans la plus petite page (10) ;
 * - sinon : total, taille de page ; précédent/suivant seulement s'il y a plusieurs pages.
 */
export function Pagination<T>({ p, noun = "résultats", className }: { p: P<T>; noun?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  if (p.total <= PAGE_SIZES[0]) return null

  function go(n: number) {
    p.setPage(n)
    // Si le haut de la liste est sorti de l'écran, on y revient pour voir le début de la nouvelle page.
    const prev = ref.current?.previousElementSibling as HTMLElement | null
    if (prev && prev.getBoundingClientRect().top < 0) {
      prev.style.scrollMarginTop = "72px"
      prev.scrollIntoView({ block: "start" })
    }
  }

  return (
    <div ref={ref} className={cn("flex flex-col gap-3 px-1 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between", className)}>
      <p className="num text-muted-foreground" aria-live="polite">
        <span className="font-medium text-foreground">
          {p.from}–{p.to}
        </span>{" "}
        sur {p.total} {noun}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:justify-end">
        <label className="flex items-center gap-2 text-muted-foreground">
          Par page
          <select
            value={p.size}
            onChange={(e) => p.setSize(Number(e.target.value))}
            className="h-8 rounded-lg border border-input bg-card px-2 text-[13px] text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {p.pages > 1 && (
          <nav aria-label="Pagination" className="flex items-center gap-1.5">
            <Button variant="outline" size="icon-sm" onClick={() => go(p.page - 1)} disabled={p.page <= 1} aria-label="Page précédente">
              <ChevronLeft aria-hidden />
            </Button>
            <span className="num min-w-[4.5rem] text-center text-muted-foreground" aria-current="page">
              Page <span className="font-medium text-foreground">{p.page}</span> / {p.pages}
            </span>
            <Button variant="outline" size="icon-sm" onClick={() => go(p.page + 1)} disabled={p.page >= p.pages} aria-label="Page suivante">
              <ChevronRight aria-hidden />
            </Button>
          </nav>
        )}
      </div>
    </div>
  )
}
