"use client"

import { useState, type FormEvent } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { LoaderCircle, LockKeyhole } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm({ enabled }: { enabled: boolean }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPending(true)
    setError("")
    const form = new FormData(event.currentTarget)
    try {
      const result = await signIn("credentials", {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
        redirect: false,
        redirectTo: "/admin",
      })
      if (result?.error) {
        setError(result.error === "CredentialsSignin" ? "Не удалось войти. Проверьте почту и пароль." : "Сервер авторизации ответил ошибкой. Попробуйте ещё раз позже.")
        return
      }
      router.replace("/admin")
      router.refresh()
    } catch {
      setError("Не удалось связаться с сервером авторизации.")
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div><Label htmlFor="email">Email администратора</Label><Input id="email" name="email" type="email" autoComplete="username" required maxLength={254} disabled={!enabled || pending} className="mt-2 h-12 rounded-xl" placeholder="owner@example.com" /></div>
      <div><Label htmlFor="password">Пароль</Label><Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} disabled={!enabled || pending} className="mt-2 h-12 rounded-xl" placeholder="Введите пароль" /></div>
      {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs leading-5 text-destructive">{error}</p>}
      <Button type="submit" disabled={!enabled || pending} className="h-12 w-full rounded-full">{pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <LockKeyhole data-icon="inline-start" aria-hidden="true" />}{pending ? "Проверяем…" : "Войти в панель"}</Button>
    </form>
  )
}
