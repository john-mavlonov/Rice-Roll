// Ссылки между страницами
import Link from "next/link"
// Оптимизированные изображения
import Image from "next/image"
// Иконки интерфейса
import { ArrowLeft, ShieldCheck } from "lucide-react"
// Форма входа (клиентский компонент)
import { LoginForm } from "@/components/admin/login-form"
// Компоненты уведомлений
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Цвета, фон и поверхности интерфейса из настроек витрины
import { getAdminThemeCss } from "@/lib/theme-css"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
// Проверки базы данных
import { isDatabaseConfigured, isDatabaseReachable } from "@/lib/db"
// Настраиваемый путь панели
import { getAdminPath } from "@/lib/admin-path"

// Метаданные страницы: заголовок и запрет индексации поисковиками
export const metadata = {
  title: "Вход администратора",
  robots: { index: false, follow: false },
}
// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Страница входа в админку
export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ accountUpdated?: string }> }) {
  // Параметры адреса (в Next.js 16 их нужно ждать через await)
  const params = await searchParams
  const adminPath = await getAdminPath()
  // Задан ли DATABASE_URL
  const databaseConfigured = isDatabaseConfigured()
  // Отвечает ли база на запросы
  const databaseReachable = await isDatabaseReachable()
  // Секрет авторизации
  const authSecret = process.env.AUTH_SECRET?.trim() ?? ""
  // Секрет должен быть не короче 32 символов
  const authConfigured = authSecret.length >= 32
  // Если база настроена, но недоступна — пишем ошибку в журнал
  if (databaseConfigured && !databaseReachable) {
    await logAppEvent({ level: "ERROR", category: "database", event: "admin.login.database_unreachable", message: "Database health check failed on the administrator sign-in page.", route: `${adminPath}/login`, statusCode: 503 })
  }
  // Форма активна только если база и секрет в порядке
  const enabled = databaseReachable && authConfigured
  // Настройки магазина и настраиваемый адрес админки
  const { settings } = await getStoreContext()
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: getAdminThemeCss(settings) }} />
      {/* Две колонки на больших экранах: фирменная панель слева, форма справа */}
      <main className="grid min-h-dvh bg-transparent lg:grid-cols-[1fr_0.9fr]">
      {/* Фирменная панель (скрыта на мобильных) */}
      <section className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        {/* Логотип и название */}
        <Link href="/" className="flex w-fit items-center gap-3">{settings.logoUrl ? <Image src={settings.logoUrl} alt="" width={44} height={44} className="size-11 rounded-full object-cover" /> : null}<span className="font-display text-2xl">{settings.name}</span></Link>
        {/* Приветственный текст */}
        <div className="relative z-10 max-w-lg"><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-foreground/65">УПРАВЛЕНИЕ МАГАЗИНОМ</p><h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.04em]">Всё важное — под рукой.</h1><p className="mt-5 max-w-md text-sm leading-6 text-primary-foreground/75">Меню, заказы, расписание и доставка в одной спокойной панели.</p></div>
        {/* Подпись внизу */}
        <p className="text-[10px] text-primary-foreground/55">Доступ только для владельца магазина.</p>
        {/* Декоративные круги */}
        <div className="pointer-events-none absolute -bottom-24 -right-20 size-[26rem] rounded-full border border-primary-foreground/10" /><div className="pointer-events-none absolute -bottom-12 -right-8 size-[20rem] rounded-full border border-primary-foreground/10" />
      </section>
      {/* Колонка с формой */}
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          {/* Ссылка назад на витрину */}
          <Link href="/" className="mb-10 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" />На витрину</Link>
          {/* Иконка щита (только на мобильных) */}
          <span className="mb-6 flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground lg:hidden"><ShieldCheck aria-hidden="true" /></span>
          {/* Заголовок формы */}
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">{settings.name} · ВЛАДЕЛЕЦ</p><h2 className="font-display mt-2 text-4xl tracking-tight">Войти в панель</h2><p className="mb-8 mt-3 text-sm leading-6 text-muted-foreground">Вход только для владельца. Создать или подобрать пароль на этой странице нельзя.</p>
          {/* Сообщение об успешной смене данных аккаунта */}
          {params.accountUpdated === "1" && <Alert className="mb-5"><AlertTitle>Данные аккаунта обновлены</AlertTitle><AlertDescription>Войдите с актуальным email и паролем.</AlertDescription></Alert>}
          {/* Подсказка: база не настроена */}
          {!databaseConfigured && <Alert className="mb-5"><AlertTitle>SQLite ещё не настроена</AlertTitle><AlertDescription>Укажите DATABASE_URL, примените миграции и запустите seed. Инструкция находится в README проекта.</AlertDescription></Alert>}
          {/* Ошибка: база недоступна */}
          {databaseConfigured && !databaseReachable && <Alert className="mb-5" variant="destructive"><AlertTitle>Нет соединения с базой данных</AlertTitle><AlertDescription>Сервер не может выполнить запрос к SQLite. Проверьте DATABASE_URL и состояние базы; попытка записана в журнал сервера.</AlertDescription></Alert>}
          {/* Подсказка: не задан секрет */}
          {databaseReachable && !authConfigured && <Alert className="mb-5"><AlertTitle>Нужен секрет авторизации</AlertTitle><AlertDescription>Добавьте AUTH_SECRET длиной не менее 32 символов в окружение сервера перед входом.</AlertDescription></Alert>}
          {/* Сама форма входа */}
          <LoginForm enabled={enabled} adminPath={adminPath} />
          {/* Пояснение про срок сессии */}
          <p className="mt-6 text-center text-[10px] leading-5 text-muted-foreground">Сессия администратора действует до 12 часов. Если сайт не запрашивает пароль повторно, в браузере ещё активна сессия; нажмите «Выйти» в панели, чтобы завершить её.</p>
        </div>
      </section>
      </main>
    </>
  )
}
