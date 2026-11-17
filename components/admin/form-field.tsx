// Тип для вложенного содержимого
import type { ReactNode } from "react"
// Подпись к полю
import { Label } from "@/components/ui/label"

// Обёртка поля формы: подпись сверху, поле, пояснение снизу
export function FormField({
  id,
  label,
  description,
  children,
}: {
  // id поля, к которому привязана подпись
  id: string
  // Текст подписи
  label: string
  // Необязательное пояснение под полем
  description?: string
  // Само поле ввода
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      {/* Подпись связана с полем через htmlFor */}
      <Label htmlFor={id} className="text-sm font-medium text-foreground">{label}</Label>
      {children}
      {/* Пояснение показываем, только если оно передано */}
      {description ? <p className="text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
    </div>
  )
}
