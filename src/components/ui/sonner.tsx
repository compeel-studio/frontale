"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="top-center"
    className="toaster group"
    toastOptions={{
      classNames: {
        toast: "!rounded-lg !border !border-border !bg-card !text-foreground !shadow-sm !text-sm",
        description: "!text-muted-foreground",
      },
    }}
    {...props}
  />
)

export { Toaster }
