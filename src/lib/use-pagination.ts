"use client"

import { useState } from "react"

export const PAGE_SIZES = [10, 20, 50] as const
export const DEFAULT_PAGE_SIZE = 10

export interface Pagination<T> {
  items: T[] // éléments de la page courante
  page: number
  pages: number
  size: number
  total: number // total APRÈS filtres : jamais seulement la page affichée
  from: number // index humain du premier élément affiché (0 si vide)
  to: number
  setPage: (p: number) => void
  setSize: (n: number) => void
}

/**
 * Pagine une liste déjà filtrée et triée.
 * `resetKey` résume les filtres / la recherche / le tri : quand il change, on revient à la page 1.
 * La taille de page, elle, est conservée.
 */
export function usePagination<T>(all: T[], resetKey: string): Pagination<T> {
  const [s, setS] = useState({ page: 1, size: DEFAULT_PAGE_SIZE, key: resetKey })
  const total = all.length
  const pages = Math.max(1, Math.ceil(total / s.size))
  const requested = s.key === resetKey ? s.page : 1
  const page = Math.min(Math.max(1, requested), pages)
  const start = (page - 1) * s.size
  return {
    items: all.slice(start, start + s.size),
    page,
    pages,
    size: s.size,
    total,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(total, start + s.size),
    setPage: (p) => setS({ page: p, size: s.size, key: resetKey }),
    setSize: (n) => setS({ page: 1, size: n, key: resetKey }),
  }
}
