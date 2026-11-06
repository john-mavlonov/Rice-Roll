"use client"

import type { ReactNode } from "react"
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
  const isCreate = mode === "create"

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
      <DialogContent className="grid max-h-[92dvh] gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b border-border px-5 py-5 pr-14 sm:px-7">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {isCreate ? "НОВАЯ ЗАПИСЬ" : "РЕДАКТИРОВАНИЕ"}
          </p>
          <DialogTitle className="font-serif text-2xl text-balance">{title}</DialogTitle>
          <DialogDescription className="font-sans leading-relaxed">{description}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
