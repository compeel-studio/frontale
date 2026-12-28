import type { Metadata } from "next"
import { Suspense } from "react"
import { RentalForm } from "./rental-form"

export const metadata: Metadata = { title: "Nouvelle location" }

export default function NouvelleLocationPage() {
  return (
    <Suspense>
      <RentalForm />
    </Suspense>
  )
}
