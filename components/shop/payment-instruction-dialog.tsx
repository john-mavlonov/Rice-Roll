"use client"

import { useState, type ReactNode } from "react"
import { Check, Copy } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { getPaymentInstructionEntries, hasPaymentInstructionContent, type CheckoutPaymentMethod } from "@/lib/payment-settings"
import type { PublicPaymentSettings } from "@/lib/storefront"

type PaymentInstructionDialogProps = {
  payment: PublicPaymentSettings
  paymentMethod: CheckoutPaymentMethod
  autoOpen?: boolean
  triggerLabel?: string
  triggerIcon?: ReactNode
  triggerAriaLabel?: string
}

export function PaymentInstructionDialog({ payment, paymentMethod, autoOpen = false, triggerLabel, triggerIcon, triggerAriaLabel }: PaymentInstructionDialogProps) {
  const entries = getPaymentInstructionEntries(payment)
  const hasContent = hasPaymentInstructionContent(payment)
  const canShow = payment.enabled && paymentMethod === "TRANSFER" && hasContent
  const [open, setOpen] = useState(autoOpen && payment.enabled && paymentMethod === "TRANSFER" && payment.showInstructions && hasContent)
  const [copiedEntry, setCopiedEntry] = useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && !canShow) {
      toast.error(payment.enabled ? "Инструкция по оплате пока не настроена." : "Инструкция временно недоступна.")
      return
    }
    setOpen(nextOpen)
  }

  const copyEntry = async (label: string, value: string) => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard is unavailable")
      await navigator.clipboard.writeText(value)
      setCopiedEntry(label)
      window.setTimeout(() => setCopiedEntry((current) => current === label ? null : current), 1600)
      toast.success(`${label} скопирован`)
    } catch {
      toast.error("Не удалось скопировать реквизит. Выделите и скопируйте его вручную.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {(triggerLabel || triggerIcon) && payment.enabled && paymentMethod === "TRANSFER" && (
        <DialogTrigger render={<Button type="button" variant="outline" size={triggerIcon ? "icon-sm" : "sm"} className="rounded-full" aria-label={triggerIcon ? triggerAriaLabel : undefined} title={triggerIcon ? triggerAriaLabel : undefined} />}>
          {triggerIcon ?? triggerLabel}
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-[1.5rem] border border-border/70 bg-card p-5 text-foreground sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle className="font-display text-xl">Оплата переводом</DialogTitle>
          <DialogDescription>Реквизиты для оплаты заказа</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          {entries.map((entry) => (
            <div key={entry.label} className="flex items-center justify-between gap-3">
              <p className="min-w-0 break-words">
                <span className="text-muted-foreground">{entry.label}: </span>
                <span className="font-semibold">{entry.value}</span>
              </p>
              {entry.copyable && (
                <Button type="button" variant="ghost" size="icon-sm" className="shrink-0" aria-label={`Скопировать: ${entry.label}`} title={`Скопировать: ${entry.label}`} onClick={() => void copyEntry(entry.label, entry.value)}>
                  {copiedEntry === entry.label ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                </Button>
              )}
            </div>
          ))}
          {payment.qrCodeImage?.trim() && <img src={payment.qrCodeImage} alt="QR-код для оплаты" className="mx-auto mt-4 size-48 rounded-2xl border border-border object-contain" />}
          {payment.instructions.trim() && <p className="whitespace-pre-line text-xs leading-5 text-muted-foreground">{payment.instructions.trim()}</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
