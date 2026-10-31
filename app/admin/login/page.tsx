import Link from "next/link"
import { ArrowLeft, ShieldCheck } from "lucide-react"
import { LoginForm } from "@/components/admin/login-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { isDatabaseConfigured } from "@/lib/db"

export const metadata = {
  title: "Вход администратора · NAMI",
  robots: { index: false, follow: false },
}
export const dynamic = "force-dynamic"

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ accountUpdated?: string }> }) {
  const params = await searchParams
  const databaseConfigured = isDatabaseConfigured()
  const authConfigured = Boolean(process.env.AUTH_SECRET)
  const enabled = databaseConfigured && authConfigured
  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[1fr_0.9fr]">
      <section className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link href="/" className="flex w-fit items-center gap-3"><span className="flex size-11 items-center justify-center rounded-full bg-primary-foreground/10 font-display text-2xl">N</span><span className="font-display text-2xl">NAMI</span></Link>
        <div className="relative z-10 max-w-lg"><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-foreground/65">УПРАВЛЕНИЕ МАГАЗИНОМ</p><h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.04em]">Всё важное — под рукой.</h1><p className="mt-5 max-w-md text-sm leading-6 text-primary-foreground/75">Меню, заказы, расписание и доставка в одной спокойной панели.</p></div>
        <p className="text-[10px] text-primary-foreground/55">Доступ только для владельца магазина.</p>
        <div className="pointer-events-none absolute -bottom-24 -right-20 size-[26rem] rounded-full border border-primary-foreground/10" /><div className="pointer-events-none absolute -bottom-12 -right-8 size-[20rem] rounded-full border border-primary-foreground/10" />
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" />На витрину</Link>
          <span className="mb-6 flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground lg:hidden"><ShieldCheck aria-hidden="true" /></span>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">NAMI · ВЛАДЕЛЕЦ</p><h2 className="font-display mt-2 text-4xl tracking-tight">Войти в панель</h2><p className="mb-8 mt-3 text-sm leading-6 text-muted-foreground">Вход только для владельца. Создать или подобрать пароль на этой странице нельзя.</p>
          {params.accountUpdated === "1" && <Alert className="mb-5"><AlertTitle>Данные аккаунта обновлены</AlertTitle><AlertDescription>Войдите с актуальным email и паролем.</AlertDescription></Alert>}
          {!databaseConfigured && <Alert className="mb-5"><AlertTitle>SQLite ещё не настроена</AlertTitle><AlertDescription>Укажите DATABASE_URL, примените миграции и запустите seed. Инструкция находится в README проекта.</AlertDescription></Alert>}
          {databaseConfigured && !authConfigured && <Alert className="mb-5"><AlertTitle>Нужен секрет авторизации</AlertTitle><AlertDescription>Добавьте AUTH_SECRET в окружение сервера перед входом.</AlertDescription></Alert>}
          <LoginForm enabled={enabled} />
          <p className="mt-6 text-center text-[10px] text-muted-foreground">Сессия администратора действует до 12 часов.</p>
        </div>
      </section>
    </main>
  )
}
