import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, ShieldCheck } from "lucide-react"
import { LoginForm } from "@/components/admin/login-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { logAppEvent } from "@/lib/app-logger"
import { getBrandStyle } from "@/lib/brand-style"
import { getStoreContext } from "@/lib/storefront"
import { isDatabaseConfigured, isDatabaseReachable } from "@/lib/db"

export const metadata = {
  title: "Вход администратора · NAMI",
  robots: { index: false, follow: false },
}
export const dynamic = "force-dynamic"

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ accountUpdated?: string }> }) {
  const params = await searchParams
  const databaseConfigured = isDatabaseConfigured()
  const databaseReachable = await isDatabaseReachable()
  const authSecret = process.env.AUTH_SECRET?.trim() ?? ""
  const authConfigured = authSecret.length >= 32
  if (databaseConfigured && !databaseReachable) {
    await logAppEvent({ level: "ERROR", category: "database", event: "admin.login.database_unreachable", message: "Database health check failed on the administrator sign-in page.", route: "/admin/login", statusCode: 503 })
  }
  const enabled = databaseReachable && authConfigured
  const { settings } = await getStoreContext()
  return (
    <main style={getBrandStyle(settings)} className="grid min-h-dvh bg-background lg:grid-cols-[1fr_0.9fr]">
      <section className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link href="/" className="flex w-fit items-center gap-3">{settings.logoUrl ? <Image src={settings.logoUrl} alt="" width={44} height={44} className="size-11 rounded-full object-cover" /> : null}<span className="font-display text-2xl">{settings.name}</span></Link>
        <div className="relative z-10 max-w-lg"><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-foreground/65">УПРАВЛЕНИЕ МАГАЗИНОМ</p><h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.04em]">Всё важное — под рукой.</h1><p className="mt-5 max-w-md text-sm leading-6 text-primary-foreground/75">Меню, заказы, расписание и доставка в одной спокойной панели.</p></div>
        <p className="text-[10px] text-primary-foreground/55">Доступ только для владельца магазина.</p>
        <div className="pointer-events-none absolute -bottom-24 -right-20 size-[26rem] rounded-full border border-primary-foreground/10" /><div className="pointer-events-none absolute -bottom-12 -right-8 size-[20rem] rounded-full border border-primary-foreground/10" />
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" />На витрину</Link>
          <span className="mb-6 flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground lg:hidden"><ShieldCheck aria-hidden="true" /></span>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">{settings.name} · ВЛАДЕЛЕЦ</p><h2 className="font-display mt-2 text-4xl tracking-tight">Войти в панель</h2><p className="mb-8 mt-3 text-sm leading-6 text-muted-foreground">Вход только для владельца. Создать или подобрать пароль на этой странице нельзя.</p>
          {params.accountUpdated === "1" && <Alert className="mb-5"><AlertTitle>Данные аккаунта обновлены</AlertTitle><AlertDescription>Войдите с актуальным email и паролем.</AlertDescription></Alert>}
          {!databaseConfigured && <Alert className="mb-5"><AlertTitle>SQLite ещё не настроена</AlertTitle><AlertDescription>Укажите DATABASE_URL, примените миграции и запустите seed. Инструкция находится в README проекта.</AlertDescription></Alert>}
          {databaseConfigured && !databaseReachable && <Alert className="mb-5" variant="destructive"><AlertTitle>Нет соединения с базой данных</AlertTitle><AlertDescription>Сервер не может выполнить запрос к SQLite. Проверьте DATABASE_URL и состояние базы; попытка записана в журнал сервера.</AlertDescription></Alert>}
          {databaseReachable && !authConfigured && <Alert className="mb-5"><AlertTitle>Нужен секрет авторизации</AlertTitle><AlertDescription>Добавьте AUTH_SECRET длиной не менее 32 символов в окружение сервера перед входом.</AlertDescription></Alert>}
          <LoginForm enabled={enabled} />
          <p className="mt-6 text-center text-[10px] leading-5 text-muted-foreground">Сессия администратора действует до 12 часов. Если панель открывается по адресу /admin без нового запроса пароля, в браузере сохранена активная сессия; нажмите «Выйти» в панели, чтобы завершить её.</p>
        </div>
      </section>
    </main>
  )
}
