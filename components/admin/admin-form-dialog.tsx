"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { Pencil, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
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
  headerPosition?: "sticky" | "relative"
  overlayClassName?: string
}

export function AdminFormDialog({ mode, title, description, triggerLabel, children, headerPosition = "sticky", overlayClassName }: AdminFormDialogProps) {
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null)
  const content = useRef<HTMLDivElement>(null)
  const isCreate = mode === "create"
  const headerPositionClass = headerPosition === "relative" ? "relative" : "sticky top-0"

  const notice = searchParams.get("_notice")
  const saved = searchParams.get("saved")
  const lastSavedNotice = useRef<string | null>(saved ? notice : null)

  useEffect(() => {
    setPortalContainer(document.getElementById("admin-brand-root"))
  }, [])

  useEffect(() => {
    if (saved && notice && notice !== lastSavedNotice.current) {
      lastSavedNotice.current = notice
      setOpen(false)
      setFormKey(value => value + 1)
    }
  }, [saved, notice])

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, details) => {
        if (!nextOpen) {
          if (content.current?.querySelector('[data-saving="true"]')) {
            details.cancel()
            return
          }
          if (
            content.current?.querySelector('[data-upload-blocked="true"]') &&
            !window.confirm("Загрузка фото не завершена. Закрыть форму и потерять изменения?")
          ) {
            details.cancel()
            return
          }
        }
        setOpen(nextOpen)
        if (!nextOpen && isCreate) setFormKey(value => value + 1)
      }}
    >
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
      <DialogContent showCloseButton={false} portalContainer={portalContainer} overlayClassName={overlayClassName} className="left-0 top-0 flex h-[100dvh] max-h-[100dvh] min-h-0 min-w-0 max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto overscroll-contain touch-pan-y rounded-none border-0 bg-card p-0 shadow-2xl [scrollbar-color:var(--store-primary)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-primary/40 [&::-webkit-scrollbar-track]:bg-transparent sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[92dvh] sm:max-w-3xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border">
        <DialogHeader className={`${headerPositionClass} z-10 shrink-0 border-b border-primary/15 bg-secondary/55 px-5 py-5 pr-14 text-secondary-foreground sm:px-7`}>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-secondary-foreground/75">
            {isCreate ? "НОВАЯ ЗАПИСЬ" : "РЕДАКТИРОВАНИЕ"}
          </p>
          <DialogTitle className="font-serif text-2xl text-balance">{title}</DialogTitle>
          <DialogDescription className="font-sans leading-relaxed text-secondary-foreground/80">{description}</DialogDescription>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Закрыть окно" className="absolute right-3 top-3" />}>
            <X aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <div key={formKey} ref={content} className="bg-card px-5 py-5 sm:px-7 sm:py-6">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
