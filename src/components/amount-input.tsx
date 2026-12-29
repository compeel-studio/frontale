"use client"

import { forwardRef, type InputHTMLAttributes } from "react"
import { Input } from "@/components/ui/input"
import { fmtNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: number | null
  onValueChange: (v: number | null) => void
  suffix?: string
  invalid?: boolean
}

/** Saisie d'un montant entier en FCFA, avec séparateur de milliers pendant la frappe. */
export const AmountInput = forwardRef<HTMLInputElement, Props>(function AmountInput({ value, onValueChange, suffix = "FCFA", invalid, className, ...props }, ref) {
  return (
    <div className="relative">
      <Input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        className={cn("num h-10 pr-14", className)}
        value={value === null ? "" : fmtNumber(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 10)
          onValueChange(digits === "" ? null : Number(digits))
        }}
        {...props}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{suffix}</span>
    </div>
  )
})
