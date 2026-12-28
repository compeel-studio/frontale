"use client"

import { useRef, type KeyboardEvent } from "react"
import { cn } from "@/lib/utils"

export interface TabDef<T extends string> {
  value: T
  label: string
  short?: string
}

/** Onglets discrets (soulignement), accessibles au clavier, défilables sur mobile. */
export function CockpitTabs<T extends string>({ tabs, value, onChange, idPrefix }: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; idPrefix: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKey(e: KeyboardEvent, i: number) {
    let next = -1
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div className="-mx-4 mb-6 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 print:hidden [&::-webkit-scrollbar]:hidden">
      <div role="tablist" aria-label="Sections du cockpit financier" className="flex min-w-max gap-1 sm:gap-2">
        {tabs.map((t, i) => {
          const active = t.value === value
          return (
            <button
              key={t.value}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${t.value}`}
              aria-selected={active}
              aria-controls={`${idPrefix}-panel-${t.value}`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.value)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "relative whitespace-nowrap px-3 py-2.5 text-[13.5px] transition-colors focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring",
                active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.short ? (
                <>
                  <span className="sm:hidden">{t.short}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </>
              ) : (
                t.label
              )}
              {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
