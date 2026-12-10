"use client"

import { useState, useEffect, type ReactNode } from "react"
import { buttonVariants } from "@/components/ui/button"

export function SessionNotice({ expires, adminPath, children }: { expires: string; adminPath: string; children: ReactNode }) {
  const [phase, setPhase] = useState<"active" | "warning" | "expired">("active")
  useEffect(() => {
    const end = Date.parse(expires)
    const warning = end - 15 * 60_000
    let timer: ReturnType<typeof setTimeout>
    const update = () => {
      clearTimeout(timer)
      const now = Date.now()
      setPhase(now >= end ? "expired" : now >= warning ? "warning" : "active")
      // Browser timers are limited to signed 32-bit milliseconds.
      if (now < end) timer = setTimeout(update, Math.min(2_000_000_000, (now < warning ? warning : end) - now))
    }
    update()
    window.addEventListener("pageshow", update)
    document.addEventListener("visibilitychange", update)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("pageshow", update)
      document.removeEventListener("visibilitychange", update)
    }
  }, [expires])
  return <>
    {phase !== "active" && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm text-card-foreground">
      <span>{phase === "expired" ? "Сеанс завершён. Войдите, чтобы снова получать уведомления о заказах." : "До окончания сеанса осталось не больше 15 минут. Войдите снова, чтобы продолжить смену."}</span>
      <a className={buttonVariants({ size: "sm" })} href={`${adminPath}/login`}>Войти</a>
    </div>}
    {phase !== "expired" && children}
  </>
}
