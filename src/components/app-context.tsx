"use client"

import { createContext, useContext } from "react"
import type { AppState } from "@/lib/types"

interface Ctx {
  state: AppState
  today: string
}

export const AppContext = createContext<Ctx | null>(null)

export function useApp(): Ctx {
  const c = useContext(AppContext)
  if (!c) throw new Error("useApp doit être utilisé dans AppShell")
  return c
}
