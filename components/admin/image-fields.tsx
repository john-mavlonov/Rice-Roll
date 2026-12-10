// Компонент интерактивный: работает в браузере
"use client"

// Оптимизированные изображения
import Image from "next/image"
// Хук состояния
import { useEffect, useState } from "react"
// Иконки: добавить фото, загрузка, закрыть
import { ImagePlus, LoaderCircle, X } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода (здесь — выбор файла)
import { Input } from "@/components/ui/input"

// Запись галереи: адрес картинки и её описание
type ImageEntry = { url: string; alt: string }
// Ответ сервера на загрузку: адрес файла или текст ошибки
type UploadResult = { url?: string; error?: string }

const MAX_SOURCE_FILE_BYTES = 16 * 1024 * 1024
const MAX_FAVICON_FILE_BYTES = 2 * 1024 * 1024
const MAX_UPLOAD_FILE_BYTES = 3_500_000
const MAX_IMAGE_EDGE = 2200
const IMAGE_INPUT_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"

function getUploadEndpoint() {
  const adminPath = document.getElementById("admin-brand-root")?.getAttribute("data-admin-path")
  return adminPath ? `${adminPath}/api/admin/upload` : "/api/admin/upload"
}

async function sendImageUpload(form: FormData) {
  let response: Response
  try {
    const headers = form.get("purpose") === "product-import" ? { "x-upload-purpose": "product-import" } : undefined
    response = await fetch(getUploadEndpoint(), { method: "POST", body: form, headers })
  } catch {
    throw new Error("Не удалось подключиться к серверу загрузки. Проверьте соединение, HTTPS и настройки прокси сервера.")
  }

  const result = await response.json().catch(() => null) as UploadResult | null
  if (!response.ok || !result?.url) {
    if (response.status === 401) throw new Error("Сессия администратора завершилась. Войдите в панель снова.")
    if (response.status === 413) throw new Error("Файл слишком большой для сервера.")
    if (response.status === 502 || response.status === 504) throw new Error(`Сервер загрузки ответил ${response.status}. Проверьте настройки прокси и доступность приложения.`)
    throw new Error(result?.error || `Не удалось загрузить изображение (HTTP ${response.status}).`)
  }

  return result.url
}

async function prepareUploadFile(file: File) {
  if (file.size > MAX_SOURCE_FILE_BYTES) throw new Error("Исходное изображение не должно превышать 16 МБ.")

  const objectUrl = URL.createObjectURL(file)
  const image = new window.Image()
  image.crossOrigin = "anonymous"

  try {
    image.src = objectUrl
    try {
      await image.decode()
    } catch {
      throw new Error("Не удалось открыть изображение в этом браузере. Используйте JPEG, PNG, WebP или AVIF.")
    }

    const width = image.naturalWidth
    const height = image.naturalHeight
    if (!width || !height) throw new Error("Не удалось прочитать изображение.")

    const initialScale = Math.min(1, MAX_IMAGE_EDGE / width, MAX_IMAGE_EDGE / height)
    const serverSupportedType = ["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)
    if (file.size <= MAX_UPLOAD_FILE_BYTES && initialScale === 1 && serverSupportedType) return file

    const canvas = document.createElement("canvas")
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Не удалось подготовить изображение.")

    let scale = initialScale
    let quality = 0.84

    for (let attempt = 0; attempt < 8; attempt += 1) {
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const output = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality))
      if (!output) throw new Error("Не удалось подготовить изображение.")
      if (output.size <= MAX_UPLOAD_FILE_BYTES) {
        const name = file.name.replace(/\.[^.]+$/, "") || "image"
        return new File([output], `${name}.webp`, { type: output.type || "image/webp" })
      }

      if (quality > 0.64) quality = Math.max(0.64, quality - 0.08)
      else {
        scale *= 0.8
        quality = 0.84
      }
    }

    throw new Error("Не удалось уменьшить изображение до подходящего размера.")
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

// Отправляет сжатое изображение и возвращает его адрес
export async function uploadAdminImage(file: File, purpose?: "product-import") {
  const preparedFile = await prepareUploadFile(file)
  const form = new FormData()
  form.set("file", preparedFile)
  if (purpose) form.set("purpose", purpose)
  return sendImageUpload(form)
}

async function uploadFavicon(file: File) {
  if (file.type !== "image/png") throw new Error("Иконка должна быть в формате PNG.")
  if (file.size < 1 || file.size > MAX_FAVICON_FILE_BYTES) throw new Error("Размер PNG-иконки не должен превышать 2 МБ.")

  const objectUrl = URL.createObjectURL(file)
  const image = new window.Image()
  try {
    image.src = objectUrl
    await image.decode()
    if (image.naturalWidth !== 512 || image.naturalHeight !== 512) {
      throw new Error("Размер иконки должен быть ровно 512 × 512 пикселей.")
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("512")) throw error
    throw new Error("Не удалось открыть PNG-иконку. Проверьте файл и повторите попытку.")
  } finally {
    URL.revokeObjectURL(objectUrl)
  }

  const form = new FormData()
  form.set("file", file)
  form.set("purpose", "favicon")
  return sendImageUpload(form)
}

// Галерея фотографий товара: до 8 штук, первая — обложка
export function ImageGalleryField({ initialImages, productName, onBlocked }: { onBlocked?: (blocked: boolean) => void; initialImages: ImageEntry[]; productName: string }) {
  // Текущий список фото
  const [images, setImages] = useState(initialImages)
  const initialImagesKey = JSON.stringify(initialImages)
  useEffect(() => {
    setImages(JSON.parse(initialImagesKey) as ImageEntry[])
  }, [initialImagesKey])
  // Идёт ли загрузка
  const [pending, setPending] = useState(false)
  // Текст ошибки загрузки
  const [error, setError] = useState("")

  const [remainingFiles, setRemainingFiles] = useState<File[]>([])

  async function uploadFiles(files: File[], skippedCount = 0) {
    onBlocked?.(true)
    setPending(true)
    setError(skippedCount ? `Можно добавить не более 8 фото. Ещё ${skippedCount} файл(а) не были выбраны.` : "")
    let completed = 0
    try {
      for (const file of files) {
        const url = await uploadAdminImage(file)
        setImages(current => [...current, { url, alt: `${productName || "Блюдо"} — фото ${current.length + 1}` }])
        completed++
      }
      setRemainingFiles([])
      onBlocked?.(false)
    } catch (cause) {
      setRemainingFiles(files.slice(completed))
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить фото")
    } finally {
      setPending(false)
    }
  }

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? [])
    const availableSlots = Math.max(0, 8 - images.length)
    const files = selected.slice(0, availableSlots)
    const skippedCount = selected.length - files.length
    event.currentTarget.value = ""
    if (files.length) void uploadFiles(files, skippedCount)
    else if (skippedCount) setError("В галерее уже максимально допустимые 8 фотографий.")
  }

  return (
    <div className="space-y-3">
      {/* Список фото уходит на сервер скрытым полем в формате JSON */}
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      {images.length === 0 && <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">Фотографии не добавлены. На витрине будет показана стандартная обложка.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((image, index) => (
          <div key={`${image.url}-${index}`} className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-secondary/50">
            <Image src={image.url} alt={image.alt} fill sizes="(max-width: 640px) 50vw, 160px" className="object-cover" />
            {/* Первое фото помечается как обложка */}
            {index === 0 && <span className="absolute bottom-2 left-2 rounded-full bg-background/90 px-2 py-1 text-[9px] font-semibold">Обложка</span>}
            {/* Кнопка удаления фото */}
            <Button type="button" size="icon-sm" variant="secondary" className="absolute right-2 top-2 rounded-full" aria-label={`Удалить фото ${index + 1}`} onClick={() => setImages((current) => current.filter((_, imageIndex) => imageIndex !== index))}><X aria-hidden="true" /></Button>
          </div>
        ))}
        {/* Плитка «Добавить фото» пока не набрано 8 штук */}
        {images.length < 8 && <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-secondary/20 text-center text-[11px] text-muted-foreground transition hover:bg-muted">
          {/* Скрытое поле выбора файлов; можно выбрать несколько */}
          <Input type="file" accept={IMAGE_INPUT_ACCEPT} multiple disabled={pending || remainingFiles.length > 0} onChange={handleFiles} className="sr-only" aria-label="Загрузить изображения товара" />
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
          <span>{pending ? "Загружаем…" : "Добавить фото"}</span>
        </label>}
      </div>
      {/* Подсказка по форматам и размеру */}
      <p className="text-[10px] text-muted-foreground">До 8 фотографий: JPEG, PNG, WebP, AVIF или HEIC, исходный файл до 16 МБ. Фото автоматически уменьшаются и конвертируются в WebP. Можно сохранить товар без фото — будет показана стандартная обложка.</p>
      {remainingFiles.length > 0 && !pending && <div className="flex items-center gap-2 text-sm">
        <span>{remainingFiles[0].name}</span>
        <Button type="button" variant="outline" onClick={() => uploadFiles(remainingFiles)}>Повторить</Button>
        <Button type="button" variant="ghost" onClick={() => {
          const rest = remainingFiles.slice(1)
          if (rest.length) void uploadFiles(rest)
          else { setRemainingFiles([]); setError(""); onBlocked?.(false) }
        }}>Убрать файл</Button>
      </div>}
      {/* Ошибка загрузки */}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

// Поле одной картинки (логотип, баннер, QR-код): загрузка файлом и удаление
export function ImageUrlField({ name, initialUrl, label, previewAspect = "desktop", onUrlChange, onPendingChange }: { name: string; initialUrl: string; label: string; previewAspect?: "desktop" | "tablet" | "mobile"; onUrlChange?: (url: string) => void; onPendingChange?: (pending: boolean) => void }) {
  const previewAspectClass = previewAspect === "mobile" ? "aspect-[4/5]" : previewAspect === "tablet" ? "aspect-video" : "aspect-[2.35/1]"
  // Адрес текущей картинки
  const [url, setUrl] = useState(initialUrl)
  // Идёт ли загрузка
  const [pending, setPending] = useState(false)
  // Текст ошибки загрузки
  const [error, setError] = useState("")

  useEffect(() => {
    setUrl(initialUrl)
  }, [initialUrl])

  // Обработка выбора файла
  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    // Сбрасываем поле, чтобы можно было выбрать тот же файл снова
    input.value = ""
    if (!file) return
    setPending(true)
    onPendingChange?.(true)
    setError("")
    try {
      // После загрузки сохраняем адрес новой картинки
      const nextUrl = await uploadAdminImage(file)
      setUrl(nextUrl)
      onUrlChange?.(nextUrl)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Не удалось загрузить изображение")
    } finally {
      setPending(false)
      onPendingChange?.(false)
    }
  }

  return (
    <div className="space-y-2">
      {/* Адрес картинки уходит на сервер скрытым полем */}
      <input type="hidden" name={name} value={url} />
      {/* Превью, если картинка есть */}
      {url && <div className={`relative ${previewAspectClass} max-w-sm overflow-hidden rounded-2xl border border-border bg-secondary/30`}><Image src={url} alt={label} fill sizes="(max-width: 640px) 80vw, 400px" className="object-cover" /></div>}
      <div className="flex flex-wrap items-center gap-3">
        {/* Кнопка-подпись для скрытого поля выбора файла */}
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-medium transition hover:bg-secondary">
          <Input type="file" accept={IMAGE_INPUT_ACCEPT} disabled={pending} onChange={handleFile} className="sr-only" aria-label={`Загрузить: ${label}`} />
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
          {pending ? "Загружаем…" : "Загрузить изображение"}
        </label>
        {/* Удалить картинку (очищает адрес) */}
        {url && <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => { setUrl(""); onUrlChange?.("") }}>Удалить</Button>}
      </div>
      <p className="text-[10px] text-muted-foreground">JPEG, PNG, WebP, AVIF или HEIC; исходный файл до 16 МБ. Изображение автоматически уменьшается и сохраняется в WebP.</p>
      {/* Ошибка загрузки */}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export function FaviconImageField({ name, initialUrl }: { name: string; initialUrl: string }) {
  const [url, setUrl] = useState(initialUrl)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    setUrl(initialUrl)
  }, [initialUrl])

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ""
    if (!file) return

    setPending(true)
    setError("")
    try {
      setUrl(await uploadFavicon(file))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Не удалось загрузить иконку сайта.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <input type="hidden" name={name} value={url} />
      {url ? (
        <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-background p-2">
          <Image src={url} alt="Текущая иконка сайта" fill sizes="64px" className="object-contain" />
        </div>
      ) : null}
      <div className="flex flex-col items-start gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-medium transition hover:bg-secondary">
          <Input id="favicon-image-file" type="file" accept="image/png" disabled={pending} onChange={handleFile} className="sr-only" aria-label="Загрузить PNG-иконку сайта 512 на 512 пикселей" />
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
          {pending ? "Загружаем…" : "Загрузить иконку"}
        </label>
        {url ? <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setUrl("")}>Удалить иконку</Button> : null}
        <p className="max-w-xl text-[10px] leading-5 text-muted-foreground">PNG, ровно 512 × 512 пикселей, до 2 МБ. Иконка будет показана во вкладке браузера.</p>
        {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
      </div>
    </div>
  )
}
