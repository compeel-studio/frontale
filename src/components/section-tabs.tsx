"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/locations", label: "Locations" },
  { href: "/factures", label: "Factures" },
  { href: "/paiements", label: "Paiements" },
]

/** Sous-navigation de la rubrique Revenus : locations, factures et paiements des clients. */
export function RevenueTabs() {
  const pathname = usePathname()
  return (
    <nav aria-label="Revenus" className="-mx-4 mb-5 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1">
        {ITEMS.map((i) => {
          const active = pathname === i.href
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative block whitespace-nowrap px-4 py-3 text-[16px] transition-colors",
                  active ? "font-medium text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {i.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
