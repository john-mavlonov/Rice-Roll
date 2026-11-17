// Компонент интерактивный: работает в браузере
"use client"

// Хуки: запоминание вычислений и состояние
import { useMemo, useState } from "react"
// Иконки: галочка, копирование, показать и скрыть
import { Check, Copy, Eye, EyeOff } from "lucide-react"
// Всплывающие уведомления
import { toast } from "sonner"
// Кнопка
import { Button } from "@/components/ui/button"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Многострочное поле ввода
import { Textarea } from "@/components/ui/textarea"
// Шаблон по умолчанию, лимит длины, список переменных и функция подстановки
import {
  DEFAULT_TELEGRAM_ORDER_TEMPLATE,
  TELEGRAM_TEMPLATE_MAX_LENGTH,
  TELEGRAM_TEMPLATE_VARIABLES,
  renderTelegramOrderTemplate,
  type TelegramOrderTemplateValues,
} from "@/lib/telegram-template"
import { getOrderNumberPrefix } from "@/lib/brand"

// Примерные данные заказа для предпросмотра сообщения
const previewValues: TelegramOrderTemplateValues = {
  order_number: "STORE-261102-AB12CD34EF",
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
  preorder: "Да, 8 нояб. 2026 г., 18:00",
}

// Редактор шаблона уведомления о заказе с подсказками и предпросмотром
export function TelegramTemplateEditor({ initialTemplate, storeName }: { initialTemplate: string; storeName: string }) {
  // Текст шаблона; если сохранённого нет — берём стандартный
  const [template, setTemplate] = useState(initialTemplate || DEFAULT_TELEGRAM_ORDER_TEMPLATE)
  // Показан ли предпросмотр
  const [previewVisible, setPreviewVisible] = useState(false)
  // Какая переменная только что скопирована
  const [copiedVariable, setCopiedVariable] = useState("")
  // Предпросмотр пересчитывается только при изменении шаблона
  const preview = useMemo(() => renderTelegramOrderTemplate(template, { ...previewValues, order_number: `${getOrderNumberPrefix(storeName)}-261102-AB12CD34EF` }), [template, storeName])

  // Копирует переменную вида {order_number} в буфер обмена
  async function copyVariable(variable: string) {
    const token = `{${variable}}`
    try {
      // Буфер обмена может быть недоступен в небезопасном контексте
      if (!navigator.clipboard) throw new Error("Clipboard is unavailable")
      await navigator.clipboard.writeText(token)
      setCopiedVariable(token)
      // Через 1,5 секунды убираем отметку «Скопировано»
      window.setTimeout(() => setCopiedVariable((current) => current === token ? "" : current), 1500)
    } catch {
      toast.error("Не удалось скопировать. Выделите переменную и скопируйте её вручную.")
    }
  }

  return (
    <div className="flex flex-col gap-5 border-t border-border/70 pt-5">
      <div>
        {/* Поле шаблона; длина ограничена лимитом Telegram */}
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
        {/* Подсказка и счётчик символов */}
        <div className="mt-2 flex flex-wrap items-start justify-between gap-2 text-xs leading-5 text-muted-foreground">
          <p id="telegram-template-help">Текст, эмодзи и переносы строк сохраняются. Неиспользуемые поля будут заменены на «—».</p>
          <span aria-live="polite">{template.length}/{TELEGRAM_TEMPLATE_MAX_LENGTH}</span>
        </div>
      </div>

      <div>
        {/* Заголовок списка переменных и статус копирования */}
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">Доступные переменные</h4>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Нажмите на переменную, чтобы скопировать её в буфер обмена.</p>
          </div>
          <span className="text-xs text-muted-foreground" aria-live="polite">{copiedVariable ? `Скопировано: ${copiedVariable}` : ""}</span>
        </div>
        {/* Список переменных: кнопка копирования и описание */}
        <ul className="grid gap-2 sm:grid-cols-2">
          {TELEGRAM_TEMPLATE_VARIABLES.map(({ key, description }) => {
            const token = `{${key}}`
            // Эта переменная только что скопирована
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
                  {/* Галочка после копирования, иначе иконка копирования */}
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
        {/* Кнопка показа и скрытия предпросмотра */}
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
        {/* Предпросмотр: шаблон с подставленными примерными данными */}
        {previewVisible && (
          <pre id="telegram-template-preview" aria-label="Пример уведомления в Telegram" className="max-h-96 w-full overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-border bg-background p-4 text-sm leading-6">
            {preview}
          </pre>
        )}
      </div>
    </div>
  )
}
