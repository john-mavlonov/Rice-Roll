import { LoaderCircle } from "lucide-react"

export default function StoreLoading() {
  return (
    <main className="mx-auto flex min-h-[65vh] max-w-6xl items-center justify-center px-4" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle className="animate-spin" aria-hidden="true" />
        <span>Загружаем меню…</span>
      </div>
    </main>
  )
}
