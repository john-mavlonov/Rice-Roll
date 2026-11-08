"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

type AdminFormDialogProps = {
  mode: "create" | "edit"
  title: string
  description: string
  triggerLabel: string
  children: ReactNode
}

export function AdminFormDialog({ mode, title, description, triggerLabel, children }: AdminFormDialogProps) {
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null)
  const isCreate = mode === "create"

  useEffect(() => {
    setPortalContainer(document.getElementById("admin-brand-root"))
  }, [])

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant={isCreate ? "default" : "outline"}
            size={isCreate ? "default" : "sm"}
            className={isCreate ? "h-10 rounded-full px-4" : "rounded-full"}
          />
        }
      >
        {isCreate ? <Plus data-icon="inline-start" aria-hidden="true" /> : <Pencil data-icon="inline-start" aria-hidden="true" />}
        {triggerLabel}
      </DialogTrigger>
      <DialogContent portalContainer={portalContainer} className="left-0 top-0 grid h-[100svh] max-h-[100svh] min-w-0 max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-none border-0 bg-card p-0 shadow-2xl sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[92dvh] sm:max-w-3xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border">
        <DialogHeader className="shrink-0 border-b border-primary/15 bg-secondary/55 px-5 py-5 pr-14 text-secondary-foreground sm:px-7">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-secondary-foreground/75">
            {isCreate ? "НОВАЯ ЗАПИСЬ" : "РЕДАКТИРОВАНИЕ"}
          </p>
          <DialogTitle className="font-serif text-2xl text-balance">{title}</DialogTitle>
          <DialogDescription className="font-sans leading-relaxed text-secondary-foreground/80">{description}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain bg-card px-5 py-5 [scrollbar-color:var(--store-primary)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-primary/40 [&::-webkit-scrollbar-track]:bg-transparent sm:px-7 sm:py-6">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
