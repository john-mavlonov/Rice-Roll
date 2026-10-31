import { LoaderCircle } from "lucide-react"

export default function AdminLoading() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle className="animate-spin" aria-hidden="true" />
        <span>Загружаем панель…</span>
      </div>
    </main>
  )
}
