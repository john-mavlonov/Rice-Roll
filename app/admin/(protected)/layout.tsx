import { SessionNotice } from "@/components/admin/session-notice"
// Перенаправление на другую страницу
import { redirect } from "next/navigation"
// Оболочка админки: меню и шапка
import { AdminShell } from "@/components/admin/admin-shell"
// Получение текущей сессии
import { auth } from "@/auth"
// Заглушка, если база недоступна
import { AdminDatabaseGate } from "@/components/admin/database-gate"
// Всплывающие уведомления
import { Toaster } from "@/components/ui/sonner"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Цвета, фон и поверхности интерфейса из настроек витрины
import { getAdminThemeCss } from "@/lib/theme-css"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
// Настраиваемый путь панели
import { getAdminPath } from "@/lib/admin-path"

// Страницы админки всегда строятся заново
export const dynamic = "force-dynamic"

// Общий макет всех защищённых страниц админки
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const adminPath = await getAdminPath()
  // Получаем сессию
  const session = await auth()
  // Без входа администратора пускать нельзя
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    // Записываем попытку доступа
    await logAppEvent({ level: "WARN", category: "auth", event: "admin.page_access_denied", message: "Protected admin page redirected to the sign-in screen.", route: "/admin/*", statusCode: 401 })
    // Отправляем на страницу входа
    redirect(`${adminPath}/login`)
  }
  // Загружаем настройки магазина
  const context = await getStoreContext()
  // Если база недоступна — показываем заглушку вместо панели
  if (!context.databaseReady) return <AdminDatabaseGate adminPath={adminPath} />
  // Тема магазина для корня админки и портальных компонентов (например, диалогов)
  const adminThemeCss = getAdminThemeCss(context.settings)
  // Оборачиваем страницу и подключаем цвета, фон и уведомления
  return (
    <div id="admin-brand-root" data-admin-path={adminPath}>
      <style dangerouslySetInnerHTML={{ __html: adminThemeCss }} />
      <AdminShell adminPath={adminPath} storeName={context.settings.name} logoUrl={context.settings.logoUrl} adminName={session.user.name ?? session.user.email ?? "Администратор"}><SessionNotice expires={session.expires} adminPath={adminPath}>{children}</SessionNotice></AdminShell>
      <Toaster position="top-right" richColors />
    </div>
  )

}
