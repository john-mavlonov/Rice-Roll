// Иконка вращающегося индикатора
import { LoaderCircle } from "lucide-react"

// Экран загрузки админки (показывается, пока страница готовится)
export default function AdminLoading() {
  return (
    // Центрируем по экрану; role="status" сообщает скринридерам о загрузке
    <main className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
      {/* Индикатор и подпись в одну строку */}
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        {/* Вращающаяся иконка (скрыта от скринридеров) */}
        <LoaderCircle className="animate-spin" aria-hidden="true" />
        {/* Текст загрузки */}
        <span>Загружаем панель…</span>
      </div>
    </main>
  )
}
