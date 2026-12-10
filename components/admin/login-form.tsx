// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния и тип события формы
import { useState, type FormEvent } from "react"
// Функция входа из Auth.js
import { signIn } from "next-auth/react"
// Хук навигации
import { useRouter } from "next/navigation"
// Иконки: загрузка и замок
import { LoaderCircle, LockKeyhole } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"

// Форма входа в админку; enabled=false отключает поля (например, если база недоступна)
export function LoginForm({ enabled, adminPath }: { enabled: boolean; adminPath: string }) {
  // Для перехода в панель после входа
  const router = useRouter()
  // Идёт ли проверка данных
  const [pending, setPending] = useState(false)
  // Текст ошибки входа
  const [error, setError] = useState("")

  // Обработка отправки формы
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    // Отменяем стандартную перезагрузку страницы
    event.preventDefault()
    setPending(true)
    setError("")
    // Забираем значения полей формы
    const form = new FormData(event.currentTarget)
    try {
      // Вход по email и паролю; перенаправление делаем сами
      const result = await signIn("credentials", {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
        redirect: false,
        redirectTo: adminPath,
      }, { remember: form.has("remember") ? "1" : "0" })
      // Ошибка входа: неверные данные или сбой сервера
      if (result?.error) {
        setError(result.error === "CredentialsSignin" ? "Не удалось войти. Проверьте почту и пароль." : "Сервер авторизации ответил ошибкой. Попробуйте ещё раз позже.")
        return
      }
      // Успех: открываем панель и обновляем данные сессии
      router.replace(adminPath)
      router.refresh()
    } catch {
      // Сеть недоступна или сервер не ответил
      setError("Не удалось связаться с сервером авторизации.")
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* Email администратора */}
      <div><Label htmlFor="email">Email администратора</Label><Input id="email" name="email" type="email" autoComplete="username" required maxLength={254} disabled={!enabled || pending} className="mt-2 h-12 rounded-xl" placeholder="owner@example.com" /></div>
      {/* Пароль */}
      <div><Label htmlFor="password">Пароль</Label><Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} disabled={!enabled || pending} className="mt-2 h-12 rounded-xl" placeholder="Введите пароль" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remember" disabled={!enabled || pending} className="size-4 accent-primary" />Запомнить этот компьютер на 30 дней</label>
      {/* Сообщение об ошибке; role="alert" зачитывается скринридерами */}
      {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs leading-5 text-destructive">{error}</p>}
      {/* Кнопка входа: во время проверки показывает индикатор */}
      <Button type="submit" disabled={!enabled || pending} className="h-12 w-full rounded-full">{pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <LockKeyhole data-icon="inline-start" aria-hidden="true" />}{pending ? "Проверяем…" : "Войти в панель"}</Button>
    </form>
  )
}
