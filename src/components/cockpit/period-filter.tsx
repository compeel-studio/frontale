"use client"

import { CircleAlert } from "lucide-react"
import { NativeSelect } from "@/components/ui-kit"
import { Input } from "@/components/ui/input"
import { PRESETS, type PresetKey } from "@/lib/analytics"
import { cn } from "@/lib/utils"
import type { Property } from "@/lib/types"

export function PeriodFilter({
  preset,
  onPreset,
  from,
  to,
  today,
  onFrom,
  onTo,
  error,
  properties,
  propertyId,
  onProperty,
}: {
  preset: PresetKey
  onPreset: (p: PresetKey) => void
  from: string
  to: string
  today: string
  onFrom: (v: string) => void
  onTo: (v: string) => void
  error: string | null
  properties: Property[]
  propertyId: string
  onProperty: (id: string) => void
}) {
  const items: { key: PresetKey; label: string }[] = [...PRESETS, { key: "custom", label: "Personnalisé" }]
  return (
    <div className="mb-5 space-y-3 print:hidden">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 min-w-0 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="radiogroup" aria-label="Période d'analyse">
          <div className="inline-flex rounded-lg border bg-secondary/60 p-0.5">
            {items.map((i) => (
              <button
                key={i.key}
                type="button"
                role="radio"
                aria-checked={preset === i.key}
                onClick={() => onPreset(i.key)}
                className={cn(
                  "whitespace-nowrap rounded-md px-3 py-1.5 text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  preset === i.key ? "bg-card text-foreground ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {i.label}
              </button>
            ))}
          </div>
        </div>
        <NativeSelect value={propertyId} onChange={(e) => onProperty(e.target.value)} aria-label="Logement analysé" className="lg:w-64">
          <option value="">Tous les logements</option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            Du
            <Input type="date" value={from} max={to || today} onChange={(e) => onFrom(e.target.value)} className="h-10 w-40 text-sm text-foreground" aria-invalid={!!error} />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Au
            <Input type="date" value={to} min={from} max={today} onChange={(e) => onTo(e.target.value)} className="h-10 w-40 text-sm text-foreground" aria-invalid={!!error} />
          </label>
          {error && (
            <p role="alert" className="flex items-center gap-1 pb-2 text-xs text-destructive">
              <CircleAlert className="size-3.5" aria-hidden /> {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
