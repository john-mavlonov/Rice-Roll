"use client"

import Image from "next/image"
import { useState } from "react"
import { ImagePlus, LoaderCircle, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type ImageEntry = { url: string; alt: string }
type UploadResult = { url?: string; error?: string }

async function uploadImage(file: File) {
  const form = new FormData()
  form.set("file", file)
  const response = await fetch("/api/admin/upload", { method: "POST", body: form })
  const result = await response.json() as UploadResult
  if (!response.ok || !result.url) throw new Error(result.error || "Не удалось загрузить изображение")
  return result.url
}

export function ImageGalleryField({ initialImages, productName }: { initialImages: ImageEntry[]; productName: string }) {
  const [images, setImages] = useState(initialImages)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const files = Array.from(input.files ?? [])
    input.value = ""
    if (!files.length) return
    setPending(true)
    setError("")
    try {
      const remaining = Math.max(0, 8 - images.length)
      if (!remaining) throw new Error("Можно добавить не более 8 изображений")
      const urls = await Promise.all(files.slice(0, remaining).map(uploadImage))
      setImages((current) => [...current, ...urls.map((url, index) => ({ url, alt: `${productName || "Блюдо"} — фото ${current.length + index + 1}` }))].slice(0, 8))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Не удалось загрузить изображение")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((image, index) => (
          <div key={`${image.url}-${index}`} className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-secondary/50">
            <Image src={image.url} alt={image.alt} fill sizes="(max-width: 640px) 50vw, 160px" className="object-cover" />
            {index === 0 && <span className="absolute bottom-2 left-2 rounded-full bg-background/90 px-2 py-1 text-[9px] font-semibold">Обложка</span>}
            <Button type="button" size="icon-sm" variant="secondary" className="absolute right-2 top-2 rounded-full" aria-label={`Удалить фото ${index + 1}`} onClick={() => setImages((current) => current.filter((_, imageIndex) => imageIndex !== index))}><X aria-hidden="true" /></Button>
          </div>
        ))}
        {images.length < 8 && <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-secondary/20 text-center text-[11px] text-muted-foreground transition hover:bg-secondary/50">
          <Input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={pending} onChange={handleFiles} className="sr-only" aria-label="Загрузить изображения товара" />
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
          <span>{pending ? "Загружаем…" : "Добавить фото"}</span>
        </label>}
      </div>
      <p className="text-[10px] text-muted-foreground">JPEG, PNG, WebP или AVIF, до 8 МБ за файл. Фотографии автоматически оптимизируются в WebP.</p>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export function ImageUrlField({ name, initialUrl, label }: { name: string; initialUrl: string; label: string }) {
  const [url, setUrl] = useState(initialUrl)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ""
    if (!file) return
    setPending(true)
    setError("")
    try {
      setUrl(await uploadImage(file))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Не удалось загрузить изображение")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={url} />
      {url && <div className="relative aspect-[2/1] max-w-sm overflow-hidden rounded-2xl border border-border bg-secondary/30"><Image src={url} alt={label} fill sizes="(max-width: 640px) 80vw, 400px" className="object-cover" /></div>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-medium transition hover:bg-secondary">
          <Input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={pending} onChange={handleFile} className="sr-only" aria-label={`Загрузить: ${label}`} />
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
          {pending ? "Загружаем…" : "Загрузить изображение"}
        </label>
        {url && <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setUrl("")}>Удалить</Button>}
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
