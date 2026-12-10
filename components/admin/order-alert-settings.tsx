"use client"

import { useEffect, useRef, useState } from "react"
import { Check, LoaderCircle, Play, Square, Trash2, Upload, Volume2, VolumeX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  ORDER_SOUND_MAX_FILE_BYTES,
  ORDER_SOUND_MAX_DURATION_SECONDS,
  ORDER_SOUND_MIN_DURATION_SECONDS,
  type OrderSoundSettings,
} from "@/lib/order-sound-settings"
import { useOrderAlerts } from "./order-alerts"

export function OrderAlertSettings() {
  const alerts = useOrderAlerts()
  const fileInput = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<OrderSoundSettings>(alerts.soundSettings)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [localError, setLocalError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => setDraft(alerts.soundSettings), [alerts.soundSettings])

  const soundActive = alerts.enabled && alerts.ready
  const selectedSound = alerts.sounds.find(sound => sound.id === draft.activeSoundId)
  const dirty = draft.activeSoundId !== alerts.soundSettings.activeSoundId ||
    draft.durationSeconds !== alerts.soundSettings.durationSeconds ||
    draft.volume !== alerts.soundSettings.volume

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (!nextOpen) {
      alerts.stopPreview()
      setLocalError("")
      setNotice("")
    }
  }

  async function save() {
    setSaving(true)
    setLocalError("")
    setNotice("")
    try {
      await alerts.saveSoundSettings(draft)
      setNotice("Настройки сохранены.")
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Не удалось сохранить настройки.")
    } finally {
      setSaving(false)
    }
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ""
    if (!file) return
    setLocalError("")
    setNotice("")
    if (!file.name.toLowerCase().endsWith(".mp3")) {
      setLocalError("Выберите файл с расширением .mp3.")
      return
    }
    if (file.size < 1 || file.size > ORDER_SOUND_MAX_FILE_BYTES) {
      setLocalError("Размер файла не должен превышать 10 МБ.")
      return
    }

    setUploading(true)
    try {
      await alerts.uploadSound(file)
      setNotice("MP3 загружен и выбран для новых заказов.")
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Не удалось загрузить MP3.")
    } finally {
      setUploading(false)
    }
  }

  async function removeSelected() {
    if (!selectedSound) return
    if (!window.confirm(`Удалить звуковой файл «${selectedSound.name}»?`)) return
    setDeleting(true)
    setLocalError("")
    setNotice("")
    try {
      await alerts.deleteSound(selectedSound.id)
      setNotice("Звуковой файл удалён.")
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Не удалось удалить звуковой файл.")
    } finally {
      setDeleting(false)
    }
  }

  async function preview() {
    setLocalError("")
    setNotice("")
    try {
      await alerts.previewSound(draft)
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Не удалось воспроизвести звук.")
    }
  }

  const triggerLabel = soundActive
    ? "Настройки звукового уведомления (звук включён)"
    : alerts.enabled
      ? "Настройки звукового уведомления (требуется разрешение браузера)"
      : "Настройки звукового уведомления (без звука)"

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={soundActive ? "default" : "outline"}
            size="icon"
            className="size-10 rounded-full"
            aria-label={triggerLabel}
            title={triggerLabel}
          />
        }
      >
        {soundActive ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5 text-muted-foreground" aria-hidden="true" />}
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto p-5 sm:max-w-xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Звуковое уведомление о заказах</DialogTitle>
          <DialogDescription>
            Звук продолжает работать во всех разделах админки. Когда придёт новый заказ, рядом с ним появится кнопка «Принять заказ» для остановки сигнала.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-secondary/20 p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{soundActive ? "Звук включён" : "Звук выключен"}</p>
              <p role="status" className="mt-1 text-xs text-muted-foreground">
                {!alerts.enabled
                  ? "Нажмите, чтобы включить звуковые оповещения о новых заказах."
                  : !alerts.ready
                    ? "Браузер заблокировал автозапуск — нажмите, чтобы разрешить звук."
                    : alerts.connected
                      ? "Ожидаем новые заказы · соединение установлено."
                      : "Подключаемся к серверу…"}
              </p>
            </div>
            <Button
              type="button"
              variant={soundActive ? "outline" : "default"}
              onClick={soundActive ? alerts.disableSound : alerts.enableSound}
              disabled={!alerts.settingsLoaded}
              className="rounded-full"
            >
              {soundActive
                ? <><VolumeX data-icon="inline-start" aria-hidden="true" />Отключить звук</>
                : <><Volume2 data-icon="inline-start" aria-hidden="true" />{alerts.enabled ? "Разрешить звук" : "Включить звук"}</>}
            </Button>
          </div>

          <div className="rounded-2xl border border-border/70 bg-secondary/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">Звуковой файл (MP3)</h3>
                <p className="mt-1 text-xs text-muted-foreground">Выберите стандартный сигнал или загрузите собственный MP3.</p>
              </div>
              {uploading && <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label="Загрузка MP3" />}
            </div>

            <label htmlFor="order-sound-select" className="mt-4 block text-xs font-medium">Активный сигнал</label>
            <select
              id="order-sound-select"
              value={draft.activeSoundId ?? ""}
              onChange={event => setDraft(current => ({ ...current, activeSoundId: event.target.value || null }))}
              disabled={!alerts.settingsLoaded || uploading || deleting}
              className="mt-2 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Стандартный сигнал</option>
              {alerts.sounds.map(sound => <option key={sound.id} value={sound.id}>{sound.name}</option>)}
            </select>
            <p className="mt-2 truncate text-[11px] text-muted-foreground">
              {selectedSound ? `${selectedSound.name} · загруженный MP3` : "Встроенный файл order-notification.mp3"}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={alerts.previewing ? alerts.stopPreview : preview} disabled={!alerts.settingsLoaded || uploading}>
                {alerts.previewing ? <><Square data-icon="inline-start" aria-hidden="true" />Остановить</> : <><Play data-icon="inline-start" aria-hidden="true" />Прослушать</>}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={uploading || deleting}>
                <Upload data-icon="inline-start" aria-hidden="true" />Загрузить MP3
              </Button>
              {selectedSound && (
                <Button type="button" variant="ghost" size="sm" onClick={removeSelected} disabled={deleting || uploading} className="text-destructive hover:text-destructive">
                  {deleting ? <LoaderCircle className="animate-spin" /> : <Trash2 data-icon="inline-start" aria-hidden="true" />}Удалить
                </Button>
              )}
              <input ref={fileInput} type="file" accept=".mp3,audio/mpeg" className="sr-only" onChange={upload} aria-label="Выбрать MP3-файл для звукового уведомления" />
            </div>
            <p className="mt-3 text-[11px] leading-5 text-muted-foreground">Только MP3, до 10 МБ. Загруженный файл автоматически становится активным.</p>
          </div>

          <div className="rounded-2xl border border-border/70 bg-secondary/20 p-4">
            <h3 className="text-sm font-semibold">Длительность и громкость</h3>
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="order-sound-duration" className="text-xs font-medium">Длительность сигнала</label>
                <span className="text-sm font-semibold tabular-nums">{draft.durationSeconds} сек.</span>
              </div>
              <input
                id="order-sound-duration"
                type="range"
                min={ORDER_SOUND_MIN_DURATION_SECONDS}
                max={ORDER_SOUND_MAX_DURATION_SECONDS}
                step={1}
                value={draft.durationSeconds}
                onChange={event => setDraft(current => ({ ...current, durationSeconds: Number(event.target.value) }))}
                className="mt-3 w-full accent-primary"
                aria-label="Длительность звукового уведомления в секундах"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[10px] text-muted-foreground">{ORDER_SOUND_MIN_DURATION_SECONDS} сек.</span>
                <input
                  type="number"
                  min={ORDER_SOUND_MIN_DURATION_SECONDS}
                  max={ORDER_SOUND_MAX_DURATION_SECONDS}
                  value={draft.durationSeconds}
                  onChange={event => setDraft(current => ({
                    ...current,
                    durationSeconds: Math.min(ORDER_SOUND_MAX_DURATION_SECONDS, Math.max(ORDER_SOUND_MIN_DURATION_SECONDS, Number(event.target.value) || ORDER_SOUND_MIN_DURATION_SECONDS)),
                  }))}
                  className="h-9 w-20 rounded-lg border border-input bg-background px-2 text-right text-sm tabular-nums"
                  aria-label="Точная длительность в секундах"
                />
                <span className="text-[10px] text-muted-foreground">{ORDER_SOUND_MAX_DURATION_SECONDS} сек.</span>
              </div>
              <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                Если выбранный MP3 короче заданной длительности, он будет автоматически повторяться до её окончания.
              </p>
            </div>

            <div className="mt-4 border-t border-border/70 pt-4">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="order-sound-volume" className="text-xs font-medium">Громкость</label>
                <span className="text-sm font-semibold tabular-nums">{draft.volume}%</span>
              </div>
              <input
                id="order-sound-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={draft.volume}
                onChange={event => setDraft(current => ({ ...current, volume: Number(event.target.value) }))}
                className="mt-3 w-full accent-primary"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border/70 pt-4">
              <Button type="button" size="sm" onClick={save} disabled={!dirty || saving || !alerts.settingsLoaded} className="rounded-full">
                {saving ? <LoaderCircle className="animate-spin" /> : <Check data-icon="inline-start" aria-hidden="true" />}
                {saving ? "Сохраняем…" : "Сохранить настройки"}
              </Button>
              {!dirty && alerts.settingsLoaded && <span className="text-[11px] text-muted-foreground">Настройки сохранены</span>}
              {dirty && <span className="text-[11px] text-muted-foreground">Есть несохранённые изменения</span>}
            </div>
          </div>

          {(localError || alerts.error) && (
            <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs leading-5 text-destructive">
              {localError || alerts.error}
            </p>
          )}
          {notice && <p role="status" className="text-xs text-muted-foreground">{notice}</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
