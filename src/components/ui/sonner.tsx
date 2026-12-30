"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="bottom-center"
    mobileOffset={{ bottom: 84, left: 16, right: 16 }}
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
