"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { acceptOrder } from "@/app/admin/order-alert-actions"
import { loadOrderChime } from "./order-alert-sound"

type AlertOrder = { id: string; orderNumber: string }
const Alerts = createContext<{ orders: AlertOrder[]; accept: (id: string) => Promise<void> } | null>(null)
const preference = "rice-roll.order-sound.since"

export function OrderAlerts({ children, visibleIds = [] }: { children: ReactNode; visibleIds?: string[] }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(false)
  const [ready, setReady] = useState(false)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState("")
  const [orders, setOrders] = useState<AlertOrder[]>([])
  const audio = useRef<AudioContext | null>(null)
  const chime = useRef<AudioBuffer | null>(null)
  const audioLoading = useRef<Promise<AudioBuffer> | null>(null)
  const source = useRef<AudioBufferSourceNode | null>(null)
  const heard = useRef(new Set<string>())
  const deadlines = useRef(new Map<string, number>())
  const since = useRef("")
  const latest = useRef<AlertOrder[]>([])

  const stop = useCallback(() => {
    if (source.current) {
      try { source.current.stop() } catch { /* Источник уже завершился. */ }
      try { source.current.disconnect() } catch { /* Источник уже отключён. */ }
      source.current = null
    }
  }, [])

  const play = useCallback((list: AlertOrder[]) => {
    const ctx = audio.current
    if (!ctx || ctx.state !== "running" || !chime.current) return
    const now = ctx.currentTime
    const pending = new Set(list.map(order => order.id))
    for (const id of heard.current) if (!pending.has(id)) heard.current.delete(id)
    for (const [id, end] of deadlines.current) if (!pending.has(id) || end <= now) deadlines.current.delete(id)
    for (const { id } of list) {
      if (heard.current.has(id)) continue
      heard.current.add(id)
      deadlines.current.set(id, now + 10)
    }
    const end = Math.max(now, ...deadlines.current.values())
    if (end <= now) { stop(); return }
    if (!source.current) {
      const node = ctx.createBufferSource()
      node.buffer = chime.current
      node.loop = true
      node.connect(ctx.destination)
      node.onended = () => { if (source.current === node) source.current = null; node.disconnect() }
      node.start()
      source.current = node
    }
    try { source.current.stop(end) } catch { stop() }
  }, [stop])

  const prepareAudio = useCallback(() => {
    const ctx = audio.current ?? new AudioContext()
    audio.current = ctx
    if (!chime.current) {
      audioLoading.current ??= loadOrderChime(ctx)
        .then(buffer => { chime.current = buffer; return buffer })
        .catch(error => { audioLoading.current = null; throw error })
    }
    ctx.onstatechange = () => {
      const playable = ctx.state === "running" && Boolean(chime.current)
      setReady(playable)
      if (playable) play(latest.current)
    }
    setReady(ctx.state === "running" && Boolean(chime.current))
    return ctx
  }, [play])

  useEffect(() => {
    since.current = localStorage.getItem(preference) || ""
    setEnabled(Boolean(since.current))
    const sync = (event: StorageEvent) => {
      if (event.key !== preference) return
      since.current = event.newValue || ""
      setEnabled(Boolean(event.newValue))
    }
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener("storage", sync)
      void audio.current?.close()
      audio.current = null
      audioLoading.current = null
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      stop()
      heard.current.clear()
      deadlines.current.clear()
      latest.current = []
      setOrders([])
      setConnected(false)
      setReady(false)
      return
    }
    // MP3 декодируется при включённом звуке; браузер может потребовать отдельный клик.
    try {
      const ctx = prepareAudio()
      void ctx.resume().then(async () => {
        if (audioLoading.current) await audioLoading.current
        const playable = ctx.state === "running" && Boolean(chime.current)
        setReady(playable)
        if (playable) play(latest.current)
      }).catch(() => setReady(false))
    } catch { setReady(false) }
    let stream: EventSource
    function connect() {
      stream?.close()
      const cursor = since.current
      stream = new EventSource("/api/admin/order-alerts" + (cursor && cursor !== "on" ? "?since=" + encodeURIComponent(cursor) : ""))
      stream.onmessage = event => {
        let data: { since: number; orders: AlertOrder[] }
        try { data = JSON.parse(event.data) as { since: number; orders: AlertOrder[] } }
        catch { setError("Сервер прислал некорректное событие о заказе."); return }
        since.current = String(data.since)
        if (localStorage.getItem(preference) !== since.current) localStorage.setItem(preference, since.current)
        setConnected(true)
        const known = new Set(latest.current.map(order => order.id))
        if (navigator.onLine && data.orders.some(order => !known.has(order.id))) router.refresh()
        latest.current = data.orders
        setOrders(data.orders)
        play(data.orders)
      }
      stream.onerror = () => setConnected(false)
    }
    const restore = () => {
      if (document.visibilityState !== "visible") return
      connect()
      if (audio.current?.state === "suspended") {
        void audio.current.resume().then(() => play(latest.current)).catch(() => setReady(false))
      }
    }
    connect()
    const offline = () => { stream.close(); setConnected(false) }
    document.addEventListener("resume", connect)
    window.addEventListener("offline", offline)
    window.addEventListener("online", connect)
    window.addEventListener("pageshow", restore)
    document.addEventListener("visibilitychange", restore)
    return () => {
      stream.close()
      setConnected(false)
      document.removeEventListener("resume", connect)
      window.removeEventListener("offline", offline)
      window.removeEventListener("online", connect)
      window.removeEventListener("pageshow", restore)
      document.removeEventListener("visibilitychange", restore)
    }
  }, [enabled, router, play, stop, prepareAudio])

  async function enable() {
    try {
      const ctx = prepareAudio()
      await ctx.resume()
      if (audioLoading.current) await audioLoading.current
      if (ctx.state !== "running" || !chime.current) throw new Error("Audio is not ready")
      setReady(true)
      if (!since.current) {
        since.current = "on"
        localStorage.setItem(preference, "on")
      }
      setEnabled(true)
      setError("")
      play(latest.current)
    } catch {
      setReady(false)
      setError("Не удалось загрузить или включить звуковое уведомление. Проверьте звук браузера и доступность MP3-файла.")
    }
  }

  function disable() {
    stop()
    since.current = ""
    localStorage.removeItem(preference)
    setEnabled(false)
    setReady(false)
    setError("")
  }

  async function accept(id: string) {
    try {
      await acceptOrder(id)
      latest.current = latest.current.filter(order => order.id !== id)
      setOrders(latest.current)
      play(latest.current)
      setError("")
    } catch { setError("Не удалось принять заказ. Проверьте соединение и попробуйте ещё раз.") }
  }

  return <Alerts.Provider value={{ orders: enabled ? orders : [], accept }}>
    <section className="mb-5 space-y-2 rounded-2xl border border-border bg-card p-4 text-card-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant={enabled ? "secondary" : "outline"} onClick={enabled ? disable : enable}>
          {enabled ? "Выключить звук заказов" : "Включить звук заказов"}
        </Button>
        {enabled && !ready && <Button type="button" onClick={enable}>Разрешить звук в браузере</Button>}
        <span role="status" className="text-sm text-muted-foreground">{!enabled ? "Звук выключен" : !connected ? "Ожидаем соединения с сервером" : ready ? "Звук включён · ожидаем заказы" : "Для звука требуется нажатие"}</span>
      </div>
      {enabled && orders.filter(order => !visibleIds.includes(order.id)).map(order =>
        <div key={order.id} className="flex items-center gap-3 text-sm">Заказ {order.orderNumber}<AcceptOrderButton id={order.id} /></div>)}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    {children}
  </Alerts.Provider>
}

export function AcceptOrderButton({ id }: { id: string }) {
  const ctx = useContext(Alerts)
  const [pending, setPending] = useState(false)
  if (!ctx?.orders.some(order => order.id === id)) return null
  return <Button type="button" size="sm" disabled={pending} onClick={async event => {
    event.preventDefault()
    event.stopPropagation()
    setPending(true)
    try { await ctx.accept(id) } finally { setPending(false) }
  }}>Принять</Button>
}
