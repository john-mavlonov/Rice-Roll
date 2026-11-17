"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ style, toastOptions, ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={{
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--store-primary)",
        "--success-bg": "var(--primary)",
        "--success-text": "var(--primary-foreground)",
        "--success-border": "var(--primary)",
        "--info-bg": "var(--secondary)",
        "--info-text": "var(--secondary-foreground)",
        "--info-border": "var(--primary)",
        "--warning-bg": "var(--secondary)",
        "--warning-text": "var(--secondary-foreground)",
        "--warning-border": "var(--store-accent)",
        "--error-bg": "var(--popover)",
        "--error-text": "var(--destructive)",
        "--error-border": "var(--destructive)",
        "--border-radius": "var(--radius)",
        ...style,
      } as React.CSSProperties}
      toastOptions={{
        ...toastOptions,
        classNames: { ...toastOptions?.classNames, toast: "cn-toast" },
      }}
      {...props}
    />
  )
}

export { Toaster }
