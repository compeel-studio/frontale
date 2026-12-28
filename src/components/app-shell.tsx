"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, type ReactNode } from "react"
import { Banknote, Building2, CalendarRange, FileText, LayoutDashboard, ReceiptText, RotateCcw, ShieldCheck, Briefcase } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Toaster } from "@/components/ui/sonner"
import { AppContext } from "@/components/app-context"
import { Segmented } from "@/components/ui-kit"
import { todayISO } from "@/lib/dates"
import { resetDemo, setRole, useAppState } from "@/lib/store"
import { ROLE_LABEL, type Role } from "@/lib/types"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard },
  { href: "/logements", label: "Logements", short: "Logements", icon: Building2 },
  { href: "/locations", label: "Locations", short: "Locations", icon: CalendarRange },
  { href: "/factures", label: "Factures", short: "Factures", icon: FileText },
  { href: "/paiements", label: "Paiements", short: "Paiements", icon: Banknote },
  { href: "/depenses", label: "Dépenses", short: "Dépenses", icon: ReceiptText },
]

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/")
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Frontale, accueil">
      <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
          <path d="M4 13V3h8M4 8h5.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
        </svg>
      </span>
      <span className="text-[17px] font-medium tracking-tight">Frontale</span>
    </Link>
  )
}

const ROLE_BLURB: Record<Role, string> = {
  proprietaire: "Vue complète du patrimoine, des factures et des encaissements. Gère aussi les accès au workspace.",
  demarcheur: "Gère au quotidien les logements, locations, factures et paiements. Sans accès à l'administration du workspace.",
}

export function AppShell({ children }: { children: ReactNode }) {
  const state = useAppState()
  const pathname = usePathname()
  const [confirmReset, setConfirmReset] = useState(false)

  const roleSwitch = state ? (
    <Segmented<Role>
      label="Rôle simulé"
      value={state.role}
      size="sm"
      onChange={(r) => {
        setRole(r)
        toast(`Vous consultez Frontale en tant que ${ROLE_LABEL[r].toLowerCase()}`)
      }}
      options={[
        { value: "proprietaire", label: "Propriétaire" },
        { value: "demarcheur", label: "Démarcheur" },
      ]}
    />
  ) : null

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[236px_1fr] print:block">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r bg-sidebar px-3 py-4 lg:flex print:hidden">
        <div className="px-2 pb-5">
          <Logo />
        </div>
        <nav aria-label="Navigation principale" className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors",
                  active ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                )}
              >
                {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-primary" aria-hidden />}
                <item.icon className={cn("size-4", active ? "text-primary" : "")} aria-hidden />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto space-y-3">
          {state && (
            <div className="rounded-lg border bg-card p-3">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Rôle simulé</p>
              <div className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground">
                  {state.role === "proprietaire" ? <ShieldCheck className="size-4" aria-hidden /> : <Briefcase className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{state.role === "proprietaire" ? "Joël Amouzou" : "Séna Dosseh"}</p>
                  <p className="text-xs text-muted-foreground">{ROLE_LABEL[state.role]}</p>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{ROLE_BLURB[state.role]}</p>
            </div>
          )}
          <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => setConfirmReset(true)}>
            <RotateCcw aria-hidden /> Réinitialiser la démo
          </Button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Barre du haut */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-8 print:hidden">
          <div className="lg:hidden">
            <Logo />
          </div>
          <p className="hidden text-sm text-muted-foreground lg:block">
            <span className="font-medium text-foreground">Patrimoine Joël Amouzou</span>
            <span className="mx-2 text-border">/</span>
            Lomé, Togo
          </p>
          <div className="flex items-center gap-2">
            {roleSwitch}
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setConfirmReset(true)} aria-label="Réinitialiser la démo">
              <RotateCcw aria-hidden />
            </Button>
          </div>
        </header>

        <main className="w-full px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 print:max-w-none print:p-0">
          {state ? (
            <AppContext.Provider value={{ state, today: todayISO() }}>{children}</AppContext.Provider>
          ) : (
            <div className="grid h-64 place-items-center text-sm text-muted-foreground" role="status">
              Chargement des données de démonstration…
            </div>
          )}
        </main>
      </div>

      {/* Navigation mobile */}
      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-40 border-t bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden print:hidden">
        <ul className="grid grid-cols-6">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex flex-col items-center gap-1 px-0.5 py-2.5 text-[10.5px]", active ? "font-medium text-primary" : "text-muted-foreground")}
                >
                  <item.icon className="size-[18px]" aria-hidden />
                  {item.short}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Réinitialiser la démonstration ?</DialogTitle>
            <DialogDescription>Les logements, locations, factures et paiements que vous avez saisis seront remplacés par le jeu de données initial.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => {
                resetDemo()
                setConfirmReset(false)
                toast.success("Données de démonstration réinitialisées")
              }}
            >
              Réinitialiser
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Toaster />
    </div>
  )
}
