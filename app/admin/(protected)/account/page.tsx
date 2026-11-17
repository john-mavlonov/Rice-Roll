// Перенаправление на другую страницу
import { redirect } from "next/navigation"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Серверное действие: сохранение email и пароля
import { updateAdminAccountAction } from "@/app/admin/actions"
// Всплывающие сообщения после ошибок
import { AdminFeedback } from "@/components/admin/admin-feedback"
// Проверка, что вошёл администратор
import { requireAdmin } from "@/lib/admin-auth"
// Клиент базы данных
import { prisma } from "@/lib/db"
import { getAdminPath } from "@/lib/admin-path"

// Заголовок вкладки; страница закрыта от поисковиков
export const metadata = {
  title: "Учётная запись",
  robots: { index: false, follow: false },
}

// Тексты ошибок по кодам из адреса (?error=...)
const errorMessages: Record<string, string> = {
  "invalid-email": "Введите корректный адрес email.",
  "password-mismatch": "Новые пароли не совпадают.",
  "weak-password": "Пароль должен содержать не менее 12 символов и не более 72 байт.",
  "current-password": "Текущий пароль указан неверно.",
  "email-in-use": "Этот адрес уже используется другой учётной записью.",
  "no-changes": "Укажите новый email или заполните оба поля нового пароля.",
  "rate-limit": "Слишком много попыток. Повторите позже.",
}

// Параметры адреса: код ошибки
type SearchParams = Promise<{ error?: string }>

// Страница настройки учётной записи администратора
export default async function AdminAccountPage({ searchParams }: { searchParams: SearchParams }) {
  // Одновременно читаем параметры и проверяем вход
  const [params, user, adminPath] = await Promise.all([searchParams, requireAdmin(), getAdminPath()])
  // Загружаем из базы только email администратора
  const admin = await prisma.admin.findUnique({
    where: { id: user.id },
    select: { email: true },
  })
  // Аккаунт не найден (например, удалён) — отправляем на вход
  if (!admin) redirect(`${adminPath}/login`)

  // Текст ошибки для показа (если есть)
  const errorMessage = params.error ? errorMessages[params.error] : null

  return (
    <div>
      {/* Заголовок страницы */}
      <header className="mb-7">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">БЕЗОПАСНОСТЬ</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight">Учётная запись</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Изменение адреса входа и пароля администратора.</p>
      </header>
      <AdminFeedback searchParams={params} />

      {/* Карточка с формой */}
      <section className="max-w-3xl rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        {/* Текущий email */}
        <div className="mb-6">
          <p className="text-sm text-muted-foreground">Текущий email</p>
          <p className="mt-1 break-all text-base font-medium">{admin.email}</p>
        </div>

        {/* Сообщение об ошибке; role="alert" зачитывается скринридерами сразу */}
        {errorMessage && <p role="alert" className="mb-5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm leading-6 text-destructive">{errorMessage}</p>}

        {/* Форма вызывает серверное действие */}
        <form action={updateAdminAccountAction} className="flex flex-col gap-5">
          {/* Текущий пароль: обязателен для любого изменения */}
          <div>
            <Label htmlFor="current-password">Текущий пароль</Label>
            <Input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required maxLength={200} className="mt-2 h-10" />
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Нужен для подтверждения любого изменения аккаунта.</p>
          </div>

          {/* Новый email (необязательно) */}
          <div>
            <Label htmlFor="new-email">Новый email</Label>
            <Input id="new-email" name="newEmail" type="email" autoComplete="email" maxLength={254} className="mt-2 h-10" placeholder="Оставьте пустым, если не меняете email" />
          </div>

          {/* Новый пароль и его повтор */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="new-password">Новый пароль</Label>
              <Input id="new-password" name="newPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} className="mt-2 h-10" />
            </div>
            <div>
              <Label htmlFor="confirm-password">Повторите новый пароль</Label>
              <Input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} className="mt-2 h-10" />
            </div>
          </div>
          {/* Пояснение, как менять пароль */}
          <p className="text-sm leading-6 text-muted-foreground">Чтобы сменить пароль, заполните оба поля одинаково. Если меняете только email, оставьте их пустыми. Подтверждение через почту не используется.</p>

          {/* Кнопка отправки формы */}
          <Button type="submit" className="w-fit rounded-full">Сохранить изменения</Button>
        </form>
      </section>
    </div>
  )
}
