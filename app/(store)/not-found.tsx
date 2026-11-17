import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function StoreNotFound() {
  return (
    <section className="mx-auto flex min-h-[52vh] max-w-6xl flex-col items-start justify-center px-4 py-16 sm:px-6 lg:px-10">
      <p className="font-mono text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">Страница не найдена</p>
      <h1 className="mt-4 max-w-3xl font-serif text-balance text-4xl tracking-tight sm:text-6xl">Похоже, здесь ничего нет</h1>
      <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground">
        Возможно, адрес устарел или страница была перемещена. Вернитесь на главную и продолжите выбирать любимые блюда.
      </p>
      <Button nativeButton={false} render={<Link href="/" />} className="mt-8 rounded-full">
        <ArrowLeft data-icon="inline-start" aria-hidden="true" />
        На главную
      </Button>
    </section>
  )
}
