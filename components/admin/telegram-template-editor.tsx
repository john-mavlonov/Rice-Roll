"use client"

import { useMemo, useState } from "react"
import { Check, Copy, Eye, EyeOff } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  DEFAULT_TELEGRAM_ORDER_TEMPLATE,
  TELEGRAM_TEMPLATE_MAX_LENGTH,
  TELEGRAM_TEMPLATE_VARIABLES,
  renderTelegramOrderTemplate,
  type TelegramOrderTemplateValues,
} from "@/lib/telegram-template"

const previewValues: TelegramOrderTemplateValues = {
  order_number: "NAMI-2084",
  customer_name: "Анастасия",
  phone: "+7 900 123-45-67",
  products: "• Филадельфия классическая × 2 — 1 280 ₽\n• Мисо-суп × 1 — 290 ₽",
  subtotal: "1 570 ₽",
  delivery_price: "250 ₽",
  total_price: "1 820 ₽",
  address: "ул. Ленина, 24, кв. 8",
  payment_method: "Перевод",
  fulfillment: "Доставка",
  comment: "Позвонить за 10 минут",
  distance: "3,4 км",
  out_of_zone: "Нет",
}

export function TelegramTemplateEditor({ initialTemplate }: { initialTemplate: string }) {
  const [template, setTemplate] = useState(initialTemplate || DEFAULT_TELEGRAM_ORDER_TEMPLATE)
  const [previewVisible, setPreviewVisible] = useState(false)
  const [copiedVariable, setCopiedVariable] = useState("")
  const preview = useMemo(() => renderTelegramOrderTemplate(template, previewValues), [template])

  async function copyVariable(variable: string) {
    const token = `{${variable}}`
    try {
      if (!navigator.clipboard) throw new Error("Clipboard is unavailable")
      await navigator.clipboard.writeText(token)
      setCopiedVariable(token)
      window.setTimeout(() => setCopiedVariable((current) => current === token ? "" : current), 1500)
    } catch {
      toast.error("Не удалось скопировать. Выделите переменную и скопируйте её вручную.")
    }
  }

  return (
    <div className="flex flex-col gap-5 border-t border-border/70 pt-5">
      <div>
        <Label htmlFor="telegram-order-template">Шаблон уведомления о заказе</Label>
        <Textarea
          id="telegram-order-template"
          name="telegramOrderTemplate"
          value={template}
          onChange={(event) => setTemplate(event.target.value)}
          maxLength={TELEGRAM_TEMPLATE_MAX_LENGTH}
          required
          aria-describedby="telegram-template-help"
          className="mt-2 min-h-64 font-mono text-xs leading-6"
        />
        <div className="mt-2 flex flex-wrap items-start justify-between gap-2 text-xs leading-5 text-muted-foreground">
          <p id="telegram-template-help">Текст, эмодзи и переносы строк сохраняются. Неиспользуемые поля будут заменены на «—».</p>
          <span aria-live="polite">{template.length}/{TELEGRAM_TEMPLATE_MAX_LENGTH}</span>
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">Доступные переменные</h4>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Нажмите на переменную, чтобы скопировать её в буфер обмена.</p>
          </div>
          <span className="text-xs text-muted-foreground" aria-live="polite">{copiedVariable ? `Скопировано: ${copiedVariable}` : ""}</span>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {TELEGRAM_TEMPLATE_VARIABLES.map(({ key, description }) => {
            const token = `{${key}}`
            const copied = copiedVariable === token
            return (
              <li key={key} className="flex min-w-0 items-start gap-3 rounded-xl bg-secondary/40 p-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Скопировать переменную ${token}`}
                  title={`Скопировать ${token}`}
                  onClick={() => void copyVariable(key)}
                  className="h-auto shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px]"
                >
                  {copied ? <Check data-icon="inline-start" aria-hidden="true" /> : <Copy data-icon="inline-start" aria-hidden="true" />}
                  {token}
                </Button>
                <span className="min-w-0 text-xs leading-5 text-muted-foreground">{description}</span>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="flex flex-col items-start gap-3">
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          aria-expanded={previewVisible}
          aria-controls="telegram-template-preview"
          onClick={() => setPreviewVisible((visible) => !visible)}
        >
          {previewVisible ? <EyeOff data-icon="inline-start" aria-hidden="true" /> : <Eye data-icon="inline-start" aria-hidden="true" />}
          {previewVisible ? "Скрыть предпросмотр" : "Предпросмотр уведомления"}
        </Button>
        {previewVisible && (
          <pre id="telegram-template-preview" aria-label="Пример уведомления в Telegram" className="max-h-96 w-full overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-border bg-background p-4 text-sm leading-6">
            {preview}
          </pre>
        )}
      </div>
    </div>
  )
}
