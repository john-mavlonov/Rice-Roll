"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import JSZip from "jszip"
import { Check, Download, LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { uploadAdminImage } from "@/components/admin/image-fields"
import { parseProductYml, type ProductYmlImportItem } from "@/lib/product-yml"

type TransferProduct = { id: string; name: string; categoryId: string }
type TransferCategory = { id: string; name: string }
type Message = { tone: "success" | "error" | "info"; text: string } | null

type ZipEntryMetadata = { _data?: { uncompressedSize?: number } }

const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024
const MAX_ARCHIVE_ENTRIES = 2_000
const MAX_UNCOMPRESSED_BYTES = 250 * 1024 * 1024
const MAX_YML_BYTES = 3 * 1024 * 1024
const MAX_IMAGE_BYTES = 16 * 1024 * 1024
const MAX_IMPORT_IMAGES = 300

const imageTypes: Record<string, string> = {
  avif: "image/avif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
}

function getAdminPath() {
  return document.getElementById("admin-brand-root")?.getAttribute("data-admin-path") || "/admin"
}

function getProductEndpoint(action: "export" | "import") {
  return `${getAdminPath()}/api/admin/products/${action}`
}

function getEntrySize(entry: JSZip.JSZipObject) {
  return (entry as unknown as ZipEntryMetadata)._data?.uncompressedSize
}

function assertSafeArchiveEntries(entries: JSZip.JSZipObject[]) {
  if (entries.length > MAX_ARCHIVE_ENTRIES) throw new Error("В архиве слишком много файлов.")

  let totalUncompressedBytes = 0
  for (const entry of entries) {
    const unsafeOriginalName = (entry as JSZip.JSZipObject & { unsafeOriginalName?: string }).unsafeOriginalName
    const fileName = unsafeOriginalName ?? entry.name
    const normalizedName = fileName.replaceAll("\\", "/")
    if (
      normalizedName.startsWith("/") ||
      /^[a-z]:/i.test(normalizedName) ||
      normalizedName.split("/").some((segment) => segment === ".." || /[\u0000-\u001f]/.test(segment))
    ) {
      throw new Error("В архиве найден небезопасный путь к файлу.")
    }

    const size = getEntrySize(entry)
    if (typeof size === "number") totalUncompressedBytes += size
    if (totalUncompressedBytes > MAX_UNCOMPRESSED_BYTES) throw new Error("Распакованный архив превышает допустимый размер 250 МБ.")
  }
}

async function readResponseError(response: Response) {
  const result = await response.json().catch(() => null) as { error?: string } | null
  if (response.status === 401) return "Сессия администратора завершилась. Войдите в панель снова."
  return result?.error || `Запрос завершился с ошибкой (HTTP ${response.status}).`
}

function toImportPayload(products: ProductYmlImportItem[], imageUrls: Map<string, string>) {
  return products.map(({ pictures, ...product }) => ({
    ...product,
    images: pictures.map((picture) => {
      const url = imageUrls.get(picture.path)
      if (!url) throw new Error(`Не найдена фотография «${picture.path}».`)
      return { url, alt: picture.alt }
    }),
  }))
}

export function ProductTransferPanel({ products, categories }: { products: TransferProduct[]; categories: TransferCategory[] }) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [scope, setScope] = useState<"all" | "category" | "selected">("all")
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [productFilter, setProductFilter] = useState("")
  const [pending, setPending] = useState(false)
  const [progress, setProgress] = useState("")
  const [message, setMessage] = useState<Message>(null)

  const visibleProducts = useMemo(() => {
    const query = productFilter.trim().toLocaleLowerCase("ru-RU")
    if (!query) return products
    return products.filter((product) => product.name.toLocaleLowerCase("ru-RU").includes(query))
  }, [productFilter, products])

  const canExport = scope === "all" || (scope === "category" ? Boolean(categoryId) : selectedIds.length > 0)

  async function exportProducts() {
    if (!canExport || pending) return
    setPending(true)
    setMessage(null)

    try {
      const selection = {
        scope,
        ...(scope === "category" ? { categoryId } : {}),
        ...(scope === "selected" ? { productIds: selectedIds } : {}),
      }
      const response = await fetch(getProductEndpoint("export"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selection),
        cache: "no-store",
      })
      if (!response.ok) throw new Error(await readResponseError(response))

      const archive = await response.blob()
      const url = URL.createObjectURL(archive)
      const link = document.createElement("a")
      link.href = url
      link.download = `products-${new Date().toISOString().slice(0, 10)}.zip`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000)

      const missingImages = Number(response.headers.get("x-export-warning-count") || 0)
      setMessage({
        tone: missingImages ? "info" : "success",
        text: missingImages
          ? `Архив скачан. Фотографии ${missingImages} товаров не удалось включить: проверьте их адреса в карточках.`
          : `Архив с YML и фотографиями скачан (${scope === "all" ? "все товары" : scope === "category" ? "категория" : `${selectedIds.length} товаров`}).`,
      })
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Не удалось экспортировать товары." })
    } finally {
      setPending(false)
    }
  }

  async function cleanupUploadedImages(uploadedUrls: string[]) {
    if (!uploadedUrls.length) return
    await fetch(getProductEndpoint("import"), {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadedUrls }),
    }).catch(() => undefined)
  }

  async function importArchive(file: File) {
    if (pending) return
    if (!file.name.toLocaleLowerCase("ru-RU").endsWith(".zip")) {
      setMessage({ tone: "error", text: "Выберите ZIP-архив с файлом YML и фотографиями." })
      return
    }
    if (file.size < 1 || file.size > MAX_ARCHIVE_BYTES) {
      setMessage({ tone: "error", text: "Размер ZIP-архива не должен превышать 50 МБ." })
      return
    }

    setPending(true)
    setMessage(null)
    setProgress("Проверяю архив…")
    const uploadedUrls: string[] = []

    try {
      const zip = await JSZip.loadAsync(file)
      const entries = Object.values(zip.files).filter((entry) => !entry.dir)
      assertSafeArchiveEntries(entries)

      const ymlEntries = entries.filter((entry) => /\.(?:yml|yaml)$/i.test(entry.name))
      if (ymlEntries.length !== 1) throw new Error("В архиве должен находиться ровно один файл .yml или .yaml.")
      const ymlSize = getEntrySize(ymlEntries[0])
      if (typeof ymlSize === "number" && ymlSize > MAX_YML_BYTES) throw new Error("Файл YML превышает допустимый размер 3 МБ.")

      const xml = await ymlEntries[0].async("string")
      const importedProducts = parseProductYml(xml)
      const imagePaths = [...new Set(importedProducts.flatMap((product) => product.pictures.map((picture) => picture.path)))]
      if (imagePaths.length > MAX_IMPORT_IMAGES) throw new Error("За один импорт можно загрузить не более 300 фотографий.")

      const imageUrls = new Map<string, string>()
      for (const [index, imagePath] of imagePaths.entries()) {
        const entry = zip.file(imagePath)
        if (!entry || entry.dir) throw new Error(`В архиве отсутствует фотография «${imagePath}».`)
        const extension = imagePath.split(".").pop()?.toLowerCase() ?? ""
        const type = imageTypes[extension]
        if (!type) throw new Error(`Формат фотографии «${imagePath}» не поддерживается. Используйте JPEG, PNG, WebP или AVIF.`)
        const uncompressedSize = getEntrySize(entry)
        if (typeof uncompressedSize === "number" && uncompressedSize > MAX_IMAGE_BYTES) {
          throw new Error(`Фотография «${imagePath}» превышает размер 16 МБ.`)
        }

        setProgress(`Загружаю фотографии: ${index + 1} из ${imagePaths.length}…`)
        const bytes = await entry.async("uint8array")
        if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error(`Фотография «${imagePath}» превышает размер 16 МБ.`)
        const name = imagePath.split("/").pop() || `photo-${index + 1}.${extension}`
        const uploadedUrl = await uploadAdminImage(new File([bytes], name, { type }), "product-import")
        imageUrls.set(imagePath, uploadedUrl)
        uploadedUrls.push(uploadedUrl)
      }

      const payload = toImportPayload(importedProducts, imageUrls)
      setProgress(`Сохраняю товары: ${importedProducts.length}…`)
      const response = await fetch(getProductEndpoint("import"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: payload }),
      })
      if (!response.ok) throw new Error(await readResponseError(response))

      const result = await response.json() as { created: number; updated: number; categoriesCreated: number }
      setMessage({
        tone: "success",
        text: `Импорт завершён: добавлено ${result.created}, обновлено ${result.updated}, создано категорий ${result.categoriesCreated}. Существующие товары без фотографий в архиве сохранены; остальные товары не удаляются.`,
      })
      router.refresh()
    } catch (error) {
      await cleanupUploadedImages(uploadedUrls)
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Не удалось импортировать архив." })
    } finally {
      setPending(false)
      setProgress("")
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  function toggleProduct(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id])
  }

  function toggleVisibleProducts() {
    const visibleIds = visibleProducts.map((product) => product.id)
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id))
    setSelectedIds((current) => allVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : [...new Set([...current, ...visibleIds])])
  }

  return (
    <section className="mb-6 rounded-3xl border border-border/70 bg-card p-4 sm:p-6" aria-labelledby="product-transfer-title" aria-busy={pending}>
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="product-transfer-title" className="font-serif text-2xl tracking-tight">Импорт и экспорт</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Формат YML — Yandex Market, цены указываются в рублях. Новые товары добавляются, совпадения по vendorCode/slug или названию обновляются; ничего не удаляется.</p>
        </div>
        <p className="text-xs text-muted-foreground">Товаров в каталоге: {products.length}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold">Экспортировать</legend>
          <label className="flex items-start gap-3 rounded-xl border border-border/70 p-3 text-sm">
            <input type="radio" name="product-export-scope" value="all" checked={scope === "all"} onChange={() => setScope("all")} className="mt-0.5 size-4 accent-primary" />
            <span><span className="font-medium">Все товары</span><span className="mt-1 block text-xs text-muted-foreground">Включая товары со скрытым статусом и «Нет в наличии».</span></span>
          </label>
          <label className="flex items-center gap-3 rounded-xl border border-border/70 p-3 text-sm">
            <input type="radio" name="product-export-scope" value="category" checked={scope === "category"} onChange={() => setScope("category")} className="size-4 accent-primary" />
            <span className="font-medium">По категории</span>
            <select aria-label="Категория для экспорта" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} disabled={!categories.length || pending} className="ml-auto h-9 min-w-0 max-w-48 rounded-lg border border-input bg-background px-2 text-sm text-foreground disabled:opacity-50">
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <div className="rounded-xl border border-border/70 p-3">
            <label className="flex items-center gap-3 text-sm">
              <input type="radio" name="product-export-scope" value="selected" checked={scope === "selected"} onChange={() => setScope("selected")} className="size-4 accent-primary" />
              <span className="font-medium">Отдельные товары</span>
              <span className="ml-auto text-xs text-muted-foreground">Выбрано: {selectedIds.length}</span>
            </label>
            {scope === "selected" ? (
              <div className="mt-3 flex flex-col gap-3">
                <Input aria-label="Поиск товара для экспорта" type="search" value={productFilter} onChange={(event) => setProductFilter(event.target.value)} placeholder="Найти товар по названию" disabled={pending} />
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={toggleVisibleProducts} disabled={!visibleProducts.length || pending}>
                    {visibleProducts.length > 0 && visibleProducts.every((product) => selectedIds.includes(product.id)) ? "Снять видимые" : "Выбрать видимые"}
                  </Button>
                  {selectedIds.length ? <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds([])} disabled={pending}>Сбросить выбор</Button> : null}
                </div>
                <div className="max-h-52 overflow-y-auto rounded-xl border border-border/70 p-2" role="group" aria-label="Товары для экспорта">
                  {visibleProducts.map((product) => (
                    <label key={product.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-secondary/60">
                      <input type="checkbox" checked={selectedIds.includes(product.id)} onChange={() => toggleProduct(product.id)} disabled={pending} className="size-4 accent-primary" />
                      <span className="min-w-0 truncate">{product.name}</span>
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{categories.find((category) => category.id === product.categoryId)?.name}</span>
                    </label>
                  ))}
                  {!visibleProducts.length ? <p className="px-2 py-4 text-center text-sm text-muted-foreground">Товары не найдены.</p> : null}
                </div>
              </div>
            ) : null}
          </div>
          <Button type="button" onClick={exportProducts} disabled={!canExport || pending} className="self-start">
            {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Download data-icon="inline-start" aria-hidden="true" />}
            Скачать ZIP с YML и фото
          </Button>
        </fieldset>

        <div className="flex min-w-0 flex-col gap-3">
          <h3 className="text-sm font-semibold">Импортировать ZIP</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">Выберите архив до 50 МБ с одним YML-файлом и фотографиями JPEG, PNG, WebP или AVIF. Поддерживаются цены в рублях; совпадающие товары обновляются, новые категории создаются автоматически.</p>
          <Input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            aria-label="ZIP-архив с товарами"
            disabled={pending}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              if (file) void importArchive(file)
            }}
            className="min-h-11 cursor-pointer file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">Архив распаковывается в браузере. Фотографии проверяются, уменьшаются и сохраняются в хранилище сайта. До 500 товаров и 300 фотографий за один импорт.</p>
          {progress ? <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />{progress}</p> : null}
        </div>
      </div>

      {message ? (
        <p className={`mt-5 flex items-start gap-2 rounded-xl border p-3 text-sm leading-relaxed ${message.tone === "error" ? "border-destructive/30 bg-destructive/5 text-destructive" : message.tone === "info" ? "border-border bg-secondary/50 text-foreground" : "border-primary/20 bg-primary/5 text-foreground"}`} role={message.tone === "error" ? "alert" : "status"} aria-live="polite">
          {message.tone === "success" ? <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : null}
          {message.text}
        </p>
      ) : null}
    </section>
  )
}
