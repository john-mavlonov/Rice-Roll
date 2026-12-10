"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { acceptOrder } from "@/app/admin/order-alert-actions"
import { DEFAULT_ORDER_SOUND_URL, defaultOrderSoundSettings, type OrderSoundSettings } from "@/lib/order-sound-settings"
import { loadOrderChime } from "./order-alert-sound"

type AlertOrder = { id: string; orderNumber: string }
type SoundFile = { id: string; name: string; url: string; createdAt: string }
type SoundSettingsResponse = { sounds: SoundFile[]; settings: OrderSoundSettings }

type AlertsContextValue = {
  orders: AlertOrder[]
  accept: (id: string) => Promise<void>
  enabled: boolean
  ready: boolean
  connected: boolean
  error: string
  sounds: SoundFile[]
  soundSettings: OrderSoundSettings
  settingsLoaded: boolean
  previewing: boolean
  enableSound: () => Promise<void>
  disableSound: () => void
  saveSoundSettings: (settings: OrderSoundSettings) => Promise<void>
  uploadSound: (file: File) => Promise<void>
  deleteSound: (id: string) => Promise<void>
  previewSound: (settings: OrderSoundSettings) => Promise<void>
  stopPreview: () => void
}

const Alerts = createContext<AlertsContextValue | null>(null)
const preference = "rice-roll.order-sound.since"

export function useOrderAlerts() {
  const value = useContext(Alerts)
  if (!value) throw new Error("useOrderAlerts must be used inside OrderAlerts")
  return value
}

export function OrderAlerts({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(false)
  const [ready, setReady] = useState(false)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState("")
  const [orders, setOrders] = useState<AlertOrder[]>([])
  const [sounds, setSounds] = useState<SoundFile[]>([])
  const [soundSettings, setSoundSettings] = useState<OrderSoundSettings>(defaultOrderSoundSettings)
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  const audio = useRef<AudioContext | null>(null)
  const buffers = useRef(new Map<string, AudioBuffer>())
  const loadingBuffers = useRef(new Map<string, Promise<AudioBuffer>>())
  const activeSource = useRef<AudioBufferSourceNode | null>(null)
  const activeGain = useRef<GainNode | null>(null)
  const activeEnd = useRef<number | null>(null)
  const previewSource = useRef<AudioBufferSourceNode | null>(null)
  const previewGain = useRef<GainNode | null>(null)
  const heard = useRef(new Set<string>())
  const deadlines = useRef(new Map<string, number>())
  const since = useRef("")
  const latest = useRef<AlertOrder[]>([])
  const soundsRef = useRef<SoundFile[]>([])
  const settingsRef = useRef<OrderSoundSettings>(defaultOrderSoundSettings)
  const soundUrlRef = useRef(DEFAULT_ORDER_SOUND_URL)

  const resolveSoundUrl = useCallback((soundId: string | null, list = soundsRef.current) => {
    return soundId ? list.find(sound => sound.id === soundId)?.url ?? DEFAULT_ORDER_SOUND_URL : DEFAULT_ORDER_SOUND_URL
  }, [])

  const loadBuffer = useCallback((context: AudioContext, url: string) => {
    const cached = buffers.current.get(url)
    if (cached) return Promise.resolve(cached)
    const pending = loadingBuffers.current.get(url)
    if (pending) return pending

    const promise = loadOrderChime(context, url)
      .then(buffer => {
        buffers.current.set(url, buffer)
        return buffer
      })
      .finally(() => loadingBuffers.current.delete(url))
    loadingBuffers.current.set(url, promise)
    return promise
  }, [])

  const stop = useCallback(() => {
    if (activeSource.current) {
      try { activeSource.current.stop() } catch { /* Источник уже завершился. */ }
      try { activeSource.current.disconnect() } catch { /* Источник уже отключён. */ }
      activeSource.current = null
    }
    if (activeGain.current) {
      try { activeGain.current.disconnect() } catch { /* Узел уже отключён. */ }
      activeGain.current = null
    }
    activeEnd.current = null
  }, [])

  const stopPreview = useCallback(() => {
    if (previewSource.current) {
      try { previewSource.current.stop() } catch { /* Предпрослушивание уже завершилось. */ }
      try { previewSource.current.disconnect() } catch { /* Источник уже отключён. */ }
      previewSource.current = null
    }
    if (previewGain.current) {
      try { previewGain.current.disconnect() } catch { /* Узел уже отключён. */ }
      previewGain.current = null
    }
    setPreviewing(false)
  }, [])

  const play = useCallback((list: AlertOrder[]) => {
    const ctx = audio.current
    const buffer = buffers.current.get(soundUrlRef.current)
    if (!ctx || ctx.state !== "running" || !buffer) return

    const now = ctx.currentTime
    const pending = new Set(list.map(order => order.id))
    for (const id of heard.current) if (!pending.has(id)) heard.current.delete(id)
    for (const [id, end] of deadlines.current) if (!pending.has(id) || end <= now) deadlines.current.delete(id)
    for (const { id } of list) {
      if (heard.current.has(id)) continue
      heard.current.add(id)
      deadlines.current.set(id, now + settingsRef.current.durationSeconds)
    }

    const end = Math.max(now, ...deadlines.current.values())
    if (end <= now) { stop(); return }

    if (activeSource.current && activeEnd.current !== null && Math.abs(activeEnd.current - end) < 0.05) {
      return
    }
    if (activeSource.current) stop()

    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.setValueAtTime(settingsRef.current.volume / 100, now)
    source.connect(gain)
    gain.connect(ctx.destination)
    source.onended = () => {
      if (activeSource.current === source) {
        activeSource.current = null
        activeEnd.current = null
      }
      if (activeGain.current === gain) activeGain.current = null
      source.disconnect()
      gain.disconnect()
    }
    source.start(now)
    try {
      source.stop(end)
      activeSource.current = source
      activeGain.current = gain
      activeEnd.current = end
    } catch {
      stop()
    }
  }, [stop])

  const applySoundData = useCallback((data: SoundSettingsResponse) => {
    const previousUrl = soundUrlRef.current
    const previousDuration = settingsRef.current.durationSeconds
    soundsRef.current = data.sounds
    settingsRef.current = data.settings
    setSounds(data.sounds)
    setSoundSettings(data.settings)
    setSettingsLoaded(true)

    const nextUrl = resolveSoundUrl(data.settings.activeSoundId, data.sounds)
    soundUrlRef.current = nextUrl

    if (activeGain.current && audio.current) {
      activeGain.current.gain.setTargetAtTime(data.settings.volume / 100, audio.current.currentTime, 0.03)
    }
    if (previousUrl !== nextUrl) {
      stop()
      if (audio.current) {
        void loadBuffer(audio.current, nextUrl)
          .then(() => { if (audio.current?.state === "running") play(latest.current) })
          .catch(() => setError("Не удалось загрузить выбранный MP3-файл. Выберите другой звук."))
      }
    }
    if (previousDuration !== data.settings.durationSeconds && audio.current?.state === "running") {
      const now = audio.current.currentTime
      for (const order of latest.current) deadlines.current.set(order.id, now + data.settings.durationSeconds)
      play(latest.current)
    }
  }, [loadBuffer, play, resolveSoundUrl, stop])

  const refreshSoundSettings = useCallback(async () => {
    const response = await fetch("/api/admin/order-sounds", { cache: "no-store" })
    if (!response.ok) throw new Error("Не удалось загрузить настройки звука.")
    const data = await response.json() as SoundSettingsResponse
    applySoundData(data)
  }, [applySoundData])

  useEffect(() => {
    void refreshSoundSettings().catch(() => {
      setSettingsLoaded(true)
      setError("Не удалось загрузить настройки звука. Проверьте соединение и обновите страницу.")
    })
  }, [refreshSoundSettings])

  const prepareAudio = useCallback(() => {
    const ctx = audio.current ?? new AudioContext()
    audio.current = ctx
    const bufferPromise = loadBuffer(ctx, soundUrlRef.current)
    ctx.onstatechange = () => {
      const playable = ctx.state === "running" && buffers.current.has(soundUrlRef.current)
      setReady(playable)
      if (playable) play(latest.current)
    }
    setReady(ctx.state === "running" && buffers.current.has(soundUrlRef.current))
    return { ctx, bufferPromise }
  }, [loadBuffer, play])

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
      stop()
      stopPreview()
      void audio.current?.close()
      audio.current = null
      buffers.current.clear()
      loadingBuffers.current.clear()
    }
  }, [stop, stopPreview])

  useEffect(() => {
    if (!enabled) {
      stop()
      stopPreview()
      heard.current.clear()
      deadlines.current.clear()
      latest.current = []
      setOrders([])
      setConnected(false)
      setReady(false)
      return
    }

    try {
      const { ctx, bufferPromise } = prepareAudio()
      void ctx.resume().then(async () => {
        await bufferPromise
        const playable = ctx.state === "running" && buffers.current.has(soundUrlRef.current)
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
    window.addEventListener("offline", offline)
    window.addEventListener("online", connect)
    window.addEventListener("pageshow", restore)
    document.addEventListener("visibilitychange", restore)
    return () => {
      stream.close()
      setConnected(false)
      window.removeEventListener("offline", offline)
      window.removeEventListener("online", connect)
      window.removeEventListener("pageshow", restore)
      document.removeEventListener("visibilitychange", restore)
    }
  }, [enabled, router, play, stop, stopPreview, prepareAudio])

  async function enableSound() {
    try {
      if (!settingsLoaded) await refreshSoundSettings()
      const { ctx, bufferPromise } = prepareAudio()
      await ctx.resume()
      await bufferPromise
      if (ctx.state !== "running" || !buffers.current.has(soundUrlRef.current)) throw new Error("Audio is not ready")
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
      setError("Не удалось включить звук. Проверьте разрешение браузера и доступность MP3-файла.")
    }
  }

  function disableSound() {
    stop()
    stopPreview()
    since.current = ""
    localStorage.removeItem(preference)
    setEnabled(false)
    setReady(false)
    setError("")
  }

  async function saveSoundSettings(settings: OrderSoundSettings) {
    const response = await fetch("/api/admin/order-sounds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    })
    const data = await response.json().catch(() => null) as SoundSettingsResponse | { error?: string } | null
    if (!response.ok || !data || !("settings" in data)) throw new Error(data && "error" in data ? data.error : "Не удалось сохранить настройки.")
    applySoundData(data)
  }

  async function uploadSound(file: File) {
    const form = new FormData()
    form.set("file", file)
    const response = await fetch("/api/admin/order-sounds", { method: "POST", body: form })
    const data = await response.json().catch(() => null) as SoundSettingsResponse | { error?: string } | null
    if (!response.ok || !data || !("settings" in data)) throw new Error(data && "error" in data ? data.error : "Не удалось загрузить MP3.")
    applySoundData(data)
  }

  async function deleteSound(id: string) {
    const response = await fetch("/api/admin/order-sounds", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })
    const data = await response.json().catch(() => null) as SoundSettingsResponse | { error?: string } | null
    if (!response.ok || !data || !("settings" in data)) throw new Error(data && "error" in data ? data.error : "Не удалось удалить звук.")
    applySoundData(data)
  }

  async function previewSound(settings: OrderSoundSettings) {
    const ctx = audio.current ?? new AudioContext()
    audio.current = ctx
    const url = resolveSoundUrl(settings.activeSoundId)
    const bufferPromise = loadBuffer(ctx, url)
    await ctx.resume()
    const buffer = await bufferPromise
    if (ctx.state !== "running") throw new Error("Браузер заблокировал воспроизведение.")
    stopPreview()
    stop()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.setValueAtTime(settings.volume / 100, ctx.currentTime)
    source.connect(gain)
    gain.connect(ctx.destination)
    source.onended = () => {
      if (previewSource.current === source) previewSource.current = null
      if (previewGain.current === gain) previewGain.current = null
      source.disconnect()
      gain.disconnect()
      setPreviewing(false)
      if (enabled && latest.current.length) play(latest.current)
    }
    source.start()
    source.stop(ctx.currentTime + settings.durationSeconds)
    previewSource.current = source
    previewGain.current = gain
    setPreviewing(true)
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

  const value: AlertsContextValue = {
    orders: enabled ? orders : [],
    accept,
    enabled,
    ready,
    connected,
    error,
    sounds,
    soundSettings,
    settingsLoaded,
    previewing,
    enableSound,
    disableSound,
    saveSoundSettings,
    uploadSound,
    deleteSound,
    previewSound,
    stopPreview,
  }

  return <Alerts.Provider value={value}>{children}</Alerts.Provider>
}

export function AcceptOrderButton({ id }: { id: string }) {
  const ctx = useContext(Alerts)
  const [pending, setPending] = useState(false)
  if (!ctx?.enabled || !ctx.orders.some(order => order.id === id)) return null
  return <Button type="button" size="sm" disabled={pending} onClick={async event => {
    event.preventDefault()
    event.stopPropagation()
    setPending(true)
    try { await ctx.accept(id) } finally { setPending(false) }
  }}>Принять заказ</Button>
}
