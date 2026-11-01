// Иконка вращающегося индикатора
import { LoaderCircle } from "lucide-react"

// Экран загрузки витрины (показывается, пока страница готовится)
export default function StoreLoading() {
  return (
    // Центрируем по экрану; role="status" сообщает скринридерам о загрузке
    <main className="mx-auto flex min-h-[65vh] max-w-6xl items-center justify-center px-4" role="status" aria-live="polite">
      {/* Индикатор и подпись в одну строку */}
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        {/* Вращающаяся иконка (скрыта от скринридеров) */}
        <LoaderCircle className="animate-spin" aria-hidden="true" />
        {/* Текст загрузки */}
        <span>Загружаем меню…</span>
      </div>
    </main>
  )
}
