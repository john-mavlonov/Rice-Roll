"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import JSZip from "jszip"
import { AlertCircle, ArrowLeftRight, Check, Download, Info, LoaderCircle, Search, Upload } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { uploadAdminImage } from "@/components/admin/image-fields"
import { parseProductYml, type ProductYmlImportIssue, type ProductYmlImportItem } from "@/lib/product-yml"

type TransferProduct = { id: string; name: string; categoryId: string }
type TransferCategory = { id: string; name: string; productCount: number }
type ProductSelectionResult = { products: TransferProduct[]; total: number; page: number; pageCount: number }
type Message = { tone: "success" | "error" | "info"; text: string } | null
type ImportPayload = Omit<ProductYmlImportItem, "pictures"> & { images: { url: string; alt: string }[] }
type PendingImport = { zip: JSZip; products: ProductYmlImportItem[]; issues: ProductYmlImportIssue[] }
type PendingSave = {
  products: ImportPayload[]
  uploadedUrls: string[]
  issues: ProductYmlImportIssue[]
  skippedBefore: number
  validIndexes?: number[]
}
type ZipEntryMetadata = { _data?: { uncompressedSize?: number } }

type ExportScope = "all" | "category" | "selected"
type TransferMode = "export" | "import"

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

function getProductEndpoint(action: "export" | "import" | "selection") {
  return `${getAdminPath()}/api/admin/products/${action}`
}

async function fetchProductSelection(url: string): Promise<ProductSelectionResult> {
  const response = await fetch(url, { cache: "no-store" })
  const result = await response.json().catch(() => null) as (ProductSelectionResult & { error?: string }) | null
  if (!response.ok || !result) throw new Error(result?.error || "Не удалось загрузить список товаров.")
  return result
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

function createIssue(product: ProductYmlImportItem, reason: string): ProductYmlImportIssue {
  return { offerNumber: product.sourceOfferNumber, name: product.name, reasons: [reason] }
}

function inspectArchiveProducts(zip: JSZip, products: ProductYmlImportItem[]) {
  const importableProducts: ProductYmlImportItem[] = []
  const issues: ProductYmlImportIssue[] = []
  const acceptedImagePaths = new Set<string>()

  for (const product of products) {
    const reasons: string[] = []
    const productPaths = [...new Set(product.pictures.map((picture) => picture.path))]

    for (const imagePath of productPaths) {
      const entry = zip.file(imagePath)
      if (!entry || entry.dir) {
        reasons.push(`В архиве отсутствует фотография «${imagePath}»`)
        continue
      }

      const extension = imagePath.split(".").pop()?.toLowerCase() ?? ""
      if (!imageTypes[extension]) {
        reasons.push(`Формат фотографии «${imagePath}» не поддерживается`)
        continue
      }

      const size = getEntrySize(entry)
      if (typeof size === "number" && size > MAX_IMAGE_BYTES) {
        reasons.push(`Фотография «${imagePath}» превышает 16 МБ`)
      }
    }

    const newImagePaths = productPaths.filter((imagePath) => !acceptedImagePaths.has(imagePath))
    if (!reasons.length && acceptedImagePaths.size + newImagePaths.length > MAX_IMPORT_IMAGES) {
      reasons.push("Превышен общий лимит в 300 фотографий; этот товар не войдёт в импорт")
    }

    if (reasons.length) {
      issues.push({ offerNumber: product.sourceOfferNumber, name: product.name, reasons })
      continue
    }

    newImagePaths.forEach((imagePath) => acceptedImagePaths.add(imagePath))
    importableProducts.push(product)
  }

  return { products: importableProducts, issues }
}

function normalizeIssues(value: unknown): ProductYmlImportIssue[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) return []
    const issue = entry as Record<string, unknown>
    if (
      typeof issue.offerNumber !== "number" ||
      typeof issue.name !== "string" ||
      !Array.isArray(issue.reasons) ||
      !issue.reasons.every((reason) => typeof reason === "string")
    ) return []
    return [{ offerNumber: issue.offerNumber, name: issue.name, reasons: issue.reasons as string[] }]
  })
}

function toImportPayload(products: ProductYmlImportItem[], imageUrls: Map<string, string>): ImportPayload[] {
  return products.map(({ pictures, ...product }) => ({
    ...product,
    images: pictures.map((picture) => {
      const url = imageUrls.get(picture.path)
      if (!url) throw new Error(`Не найдена фотография «${picture.path}».`)
      return { url, alt: picture.alt }
    }),
  }))
}

function ProductIssueList({ issues }: { issues: ProductYmlImportIssue[] }) {
  return (
    <ol className="mt-3 max-h-48 list-decimal overflow-y-auto rounded-lg border border-border/70 bg-background px-5 py-3">
      {issues.map((issue) => (
        <li key={`${issue.offerNumber}-${issue.name}`} className="py-1.5 pl-1">
          <span className="font-medium">{issue.name}</span>
          <span className="text-muted-foreground"> — {issue.reasons.join("; ")}</span>
        </li>
      ))}
    </ol>
  )
}

export function ProductTransferPanel({ productCount, categories }: { productCount: number; categories: TransferCategory[] }) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<TransferMode>("export")
  const [scope, setScope] = useState<ExportScope>("all")
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [productFilter, setProductFilter] = useState("")
  const [selectionPage, setSelectionPage] = useState(1)
  const [pending, setPending] = useState(false)
  const [progress, setProgress] = useState("")
  const [message, setMessage] = useState<Message>(null)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null)
  const [importIssues, setImportIssues] = useState<ProductYmlImportIssue[]>([])

  const selectionParams = new URLSearchParams({ page: String(selectionPage), q: productFilter.trim() })
  const selectionKey = open && mode === "export" && scope === "selected" ? `${getProductEndpoint("selection")}?${selectionParams.toString()}` : null
  const { data: selectionData, error: selectionError, isValidating: selectionLoading } = useSWR(selectionKey, fetchProductSelection, { keepPreviousData: true })
  const visibleProducts = selectionData?.products ?? []
  const productCategoryNames = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories])
  const categoryProductCount = categories.find((category) => category.id === categoryId)?.productCount ?? 0
  const canExport = scope === "all" || (scope === "category" ? Boolean(categoryId) : selectedIds.length > 0)

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && pending) return
    if (!nextOpen) {
      if (pendingSave?.uploadedUrls.length) void cleanupUploadedImages(pendingSave.uploadedUrls)
      setPendingImport(null)
      setPendingSave(null)
      setImportIssues([])
      setMessage(null)
      setProductFilter("")
      setSelectionPage(1)
    }
    setOpen(nextOpen)
  }

  async function exportProducts() {
    if (!canExport || pending) return
    setPending(true)
    setProgress("Формирую архив…")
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
      setProgress("")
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

  async function saveImportedProducts(importedProducts: ImportPayload[], uploadedUrls: string[], skippedBefore: number) {
    setProgress(`Сохраняю товары: ${importedProducts.length}…`)
    try {
      const response = await fetch(getProductEndpoint("import"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: importedProducts }),
      })
      const result = await response.json().catch(() => null) as {
        created?: number
        updated?: number
        categoriesCreated?: number
        needsConfirmation?: boolean
        validIndexes?: unknown
        issues?: unknown
        error?: string
      } | null

      if (response.status === 409 && result?.needsConfirmation) {
        const validIndexes = Array.isArray(result.validIndexes)
          ? result.validIndexes.filter((index): index is number => Number.isInteger(index) && Number(index) >= 0 && Number(index) < importedProducts.length)
          : []
        const issues = normalizeIssues(result.issues)
        if (!validIndexes.length) {
          await cleanupUploadedImages(uploadedUrls)
          setImportIssues(issues)
          setMessage({ tone: "error", text: "Не найдено товаров с полным набором данных. Проверьте список ошибок и выберите другой архив." })
          return
        }
        setPendingSave({ products: importedProducts, uploadedUrls, issues, skippedBefore, validIndexes })
        setMessage({ tone: "info", text: "Дополнительная проверка нашла товары с ошибками. Подтвердите импорт остальных позиций." })
        return
      }

      if (response.status === 422) {
        await cleanupUploadedImages(uploadedUrls)
        setPendingImport(null)
        setPendingSave(null)
        setImportIssues(normalizeIssues(result?.issues))
        setMessage({ tone: "error", text: result?.error || "Не найдено товаров с полным набором данных. Ничего не импортировано." })
        return
      }

      if (!response.ok) {
        throw new Error(response.status === 401 ? "Сессия администратора завершилась. Войдите в панель снова." : result?.error || `Не удалось сохранить товары (HTTP ${response.status}).`)
      }

      const skipped = skippedBefore
      setPendingImport(null)
      setPendingSave(null)
      setImportIssues([])
      setMessage({
        tone: "success",
        text: `Импорт завершён: добавлено ${result?.created ?? 0}, обновлено ${result?.updated ?? 0}, создано категорий ${result?.categoriesCreated ?? 0}.${skipped ? ` Не добавлено товаров: ${skipped} — из-за ошибок в данных.` : ""} Существующие товары без фотографий в архиве сохранены.`,
      })
      router.refresh()
    } catch (error) {
      await cleanupUploadedImages(uploadedUrls)
      setPendingSave(null)
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Не удалось сохранить товары." })
    } finally {
      setPending(false)
      setProgress("")
    }
  }

  async function uploadAndImport(zip: JSZip, productsToImport: ProductYmlImportItem[], knownIssues: ProductYmlImportIssue[]) {
    setPending(true)
    setPendingImport(null)
    setMessage(null)
    setImportIssues([])
    setProgress("Подготавливаю фотографии…")
    let uploadedUrls: string[] = []

    try {
      const imagePaths = [...new Set(productsToImport.flatMap((product) => product.pictures.map((picture) => picture.path)))]
      const imageUrls = new Map<string, string>()
      const failedImagePaths = new Map<string, string>()

      for (const [index, imagePath] of imagePaths.entries()) {
        const entry = zip.file(imagePath)
        if (!entry || entry.dir) {
          failedImagePaths.set(imagePath, `В архиве отсутствует фотография «${imagePath}»`)
          continue
        }

        const extension = imagePath.split(".").pop()?.toLowerCase() ?? ""
        const type = imageTypes[extension]
        if (!type) {
          failedImagePaths.set(imagePath, `Формат фотографии «${imagePath}» не поддерживается`)
          continue
        }

        setProgress(`Проверяю и загружаю фото ${index + 1} из ${imagePaths.length}…`)
        try {
          const bytes = await entry.async("uint8array")
          if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error(`Фотография «${imagePath}» превышает 16 МБ`)
          const name = imagePath.split("/").pop() || `photo-${index + 1}.${extension}`
          const uploadedUrl = await uploadAdminImage(new File([bytes], name, { type }), "product-import")
          imageUrls.set(imagePath, uploadedUrl)
          uploadedUrls.push(uploadedUrl)
        } catch (error) {
          failedImagePaths.set(imagePath, error instanceof Error ? error.message : `Не удалось обработать «${imagePath}»`)
        }
      }

      const importableProducts = productsToImport.filter((product) =>
        product.pictures.every((picture) => !failedImagePaths.has(picture.path)),
      )
      const failedProducts = productsToImport.filter((product) =>
        product.pictures.some((picture) => failedImagePaths.has(picture.path)),
      )
      const uploadIssues = failedProducts.map((product) => ({
        offerNumber: product.sourceOfferNumber,
        name: product.name,
        reasons: [...new Set(product.pictures.flatMap((picture) => failedImagePaths.get(picture.path) ?? []))],
      }))
      const payload = toImportPayload(importableProducts, imageUrls)
      const usedUrls = new Set(payload.flatMap((product) => product.images.map((image) => image.url)))
      const unusedUrls = uploadedUrls.filter((url) => !usedUrls.has(url))
      if (unusedUrls.length) {
        await cleanupUploadedImages(unusedUrls)
        uploadedUrls = uploadedUrls.filter((url) => usedUrls.has(url))
      }

      if (!payload.length) {
        await cleanupUploadedImages(uploadedUrls)
        setPendingImport(null)
        setImportIssues([...knownIssues, ...uploadIssues])
        setMessage({ tone: "error", text: "Не осталось товаров с доступными фотографиями и полными данными. Ничего не импортировано." })
        return
      }

      if (uploadIssues.length) {
        setPendingImport(null)
        setPendingSave({ products: payload, uploadedUrls, issues: uploadIssues, skippedBefore: knownIssues.length })
        setMessage({ tone: "info", text: "Некоторые фотографии не удалось обработать. Проверьте список и подтвердите импорт остальных товаров." })
        return
      }

      await saveImportedProducts(payload, uploadedUrls, knownIssues.length)
    } catch (error) {
      await cleanupUploadedImages(uploadedUrls)
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Не удалось импортировать архив." })
    } finally {
      setPending(false)
      setProgress("")
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function importArchive(file: File) {
    if (pending) return
    setPending(true)
    setMessage(null)
    setPendingImport(null)
    setPendingSave(null)
    setImportIssues([])
    setProgress("Проверяю архив и все товары…")

    try {
      if (!file.name.toLocaleLowerCase("ru-RU").endsWith(".zip")) {
        throw new Error("Выберите ZIP-архив с файлом YML и фотографиями.")
      }
      if (file.size < 1 || file.size > MAX_ARCHIVE_BYTES) {
        throw new Error("Размер ZIP-архива не должен превышать 50 МБ.")
      }

      const zip = await JSZip.loadAsync(file)
      const entries = Object.values(zip.files).filter((entry) => !entry.dir)
      assertSafeArchiveEntries(entries)

      const ymlEntries = entries.filter((entry) => /\.(?:yml|yaml)$/i.test(entry.name))
      if (ymlEntries.length !== 1) throw new Error("В архиве должен находиться ровно один файл .yml или .yaml.")
      const ymlSize = getEntrySize(ymlEntries[0])
      if (typeof ymlSize === "number" && ymlSize > MAX_YML_BYTES) throw new Error("Файл YML превышает допустимый размер 3 МБ.")

      const xml = await ymlEntries[0].async("string")
      const parsed = parseProductYml(xml)
      const checked = inspectArchiveProducts(zip, parsed.products)
      const issues = [...parsed.issues, ...checked.issues]

      if (!checked.products.length) {
        setImportIssues(issues)
        setMessage({ tone: "error", text: "Не найдено товаров с полным набором данных. Ничего не импортировано." })
        return
      }

      if (issues.length) {
        setPendingImport({ zip, products: checked.products, issues })
        setMode("import")
        return
      }

      await uploadAndImport(zip, checked.products, [])
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Не удалось импортировать архив." })
    } finally {
      setPending(false)
      setProgress("")
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function cancelPendingSave() {
    if (!pendingSave) return
    await cleanupUploadedImages(pendingSave.uploadedUrls)
    setPendingSave(null)
    setMessage({ tone: "info", text: "Импорт отменён. Временные фотографии удалены." })
  }

  async function confirmPendingSave() {
    if (!pendingSave || pending) return
    const confirmedSave = pendingSave
    const productsToSave = confirmedSave.validIndexes
      ? confirmedSave.validIndexes.map((index) => confirmedSave.products[index]).filter((product): product is ImportPayload => Boolean(product))
      : confirmedSave.products
    const usedUrls = new Set(productsToSave.flatMap((product) => product.images.map((image) => image.url)))
    const unusedUrls = confirmedSave.uploadedUrls.filter((url) => !usedUrls.has(url))
    if (unusedUrls.length) await cleanupUploadedImages(unusedUrls)
    const uploadedUrls = confirmedSave.uploadedUrls.filter((url) => usedUrls.has(url))
    setPendingSave(null)

    if (!productsToSave.length) {
      await cleanupUploadedImages(uploadedUrls)
      setImportIssues(confirmedSave.issues)
      setMessage({ tone: "error", text: "Не осталось товаров с полными данными. Ничего не импортировано." })
      return
    }

    await saveImportedProducts(productsToSave, uploadedUrls, confirmedSave.skippedBefore + confirmedSave.issues.length)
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

  const visibleAllSelected = visibleProducts.length > 0 && visibleProducts.every((product) => selectedIds.includes(product.id))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" className="rounded-full" />}>
        <ArrowLeftRight data-icon="inline-start" aria-hidden="true" />
        Импорт / экспорт
      </DialogTrigger>
      <DialogContent className="flex h-[min(88dvh,56rem)] max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] min-w-0 max-w-4xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-[calc(100%-2rem)] sm:max-w-4xl">
        <DialogHeader className="shrink-0 border-b border-border/70 px-5 py-5 sm:px-7">
          <DialogTitle className="font-serif text-2xl tracking-tight">Перенос каталога</DialogTitle>
          <DialogDescription className="max-w-2xl text-sm leading-relaxed">
            Экспортируйте товары в ZIP или импортируйте каталог из YML. Архив не удаляет товары, которых в нём нет.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={(value) => { if (value === "export" || value === "import") setMode(value) }} className="flex min-h-0 min-w-0 flex-1 flex-col gap-0 overflow-hidden">
          <TabsList className="grid h-12 w-full shrink-0 grid-cols-2 rounded-none border-b border-border/70 bg-background p-1">
            <TabsTrigger value="export" className="gap-2 rounded-lg text-sm">
              <Download aria-hidden="true" />
              Экспорт
            </TabsTrigger>
            <TabsTrigger value="import" className="gap-2 rounded-lg text-sm">
              <Upload aria-hidden="true" />
              Импорт
            </TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-7 sm:py-5">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Выберите, что выгрузить</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">YML с фотографиями в WebP попадёт в один ZIP-архив.</p>
              </div>
              <Badge variant="secondary">В каталоге {productCount} товаров</Badge>
            </div>

            <fieldset className="flex min-w-0 flex-col gap-4">
              <legend className="sr-only">Область экспорта</legend>
              <div className="grid min-w-0 gap-3 xl:grid-cols-3">
                <label className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${scope === "all" ? "border-primary bg-primary/5" : "border-border/70 hover:bg-muted/60"}`}>
                  <input type="radio" name="product-export-scope" value="all" checked={scope === "all"} onChange={() => setScope("all")} disabled={pending} className="mt-1 size-4 accent-primary" />
                  <span className="flex min-w-0 flex-col gap-1 break-words">
                    <span className="font-medium">Все товары</span>
                    <span className="text-sm leading-relaxed text-muted-foreground">Весь каталог, включая скрытые и отсутствующие.</span>
                  </span>
                </label>
                <label className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${scope === "category" ? "border-primary bg-primary/5" : "border-border/70 hover:bg-muted/60"} ${!categories.length ? "cursor-not-allowed opacity-60" : ""}`}>
                  <input type="radio" name="product-export-scope" value="category" checked={scope === "category"} onChange={() => setScope("category")} disabled={!categories.length || pending} className="mt-1 size-4 accent-primary" />
                  <span className="flex min-w-0 flex-col gap-1 break-words">
                    <span className="font-medium">По категории</span>
                    <span className="text-sm leading-relaxed text-muted-foreground">Только выбранная категория.</span>
                  </span>
                </label>
                <label className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${scope === "selected" ? "border-primary bg-primary/5" : "border-border/70 hover:bg-muted/60"}`}>
                  <input type="radio" name="product-export-scope" value="selected" checked={scope === "selected"} onChange={() => { setScope("selected"); setSelectionPage(1) }} disabled={pending} className="mt-1 size-4 accent-primary" />
                  <span className="flex min-w-0 flex-col gap-1 break-words">
                    <span className="font-medium">Отдельные товары</span>
                    <span className="text-sm leading-relaxed text-muted-foreground">Найдите и отметьте позиции вручную.</span>
                  </span>
                </label>
              </div>

              {scope === "category" ? (
                <div className="flex flex-col gap-2 sm:max-w-md">
                  <label htmlFor="product-export-category" className="text-sm font-medium">Категория для экспорта</label>
                  <Select
                    items={categories.map((category) => ({ value: category.id, label: category.name }))}
                    value={categoryId}
                    onValueChange={(value) => setCategoryId(value ?? "")}
                    disabled={!categories.length || pending}
                  >
                    <SelectTrigger id="product-export-category" className="h-11 w-full rounded-xl" aria-label="Категория для экспорта">
                      <SelectValue placeholder="Выберите категорию" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">В категории товаров: {categoryProductCount}</p>
                </div>
              ) : null}

              {scope === "selected" ? (
                <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-medium">Товары для выгрузки</h4>
                      <p className="mt-1 text-sm text-muted-foreground">Выбрано: {selectedIds.length}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={toggleVisibleProducts} disabled={!visibleProducts.length || pending || selectionLoading}>
                        {visibleAllSelected ? "Снять видимые" : "Выбрать видимые"}
                      </Button>
                      {selectedIds.length ? <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds([])} disabled={pending}>Очистить</Button> : null}
                    </div>
                  </div>
                  <div className="relative">
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input aria-label="Поиск товара для экспорта" type="search" value={productFilter} onChange={(event) => { setProductFilter(event.target.value); setSelectionPage(1) }} placeholder="Поиск по названию товара" disabled={pending} className="h-11 rounded-xl pl-10" />
                  </div>
                  <div className="max-h-64 min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-border/70" role="group" aria-label="Список товаров для экспорта">
                    {selectionLoading && !selectionData ? <p className="px-4 py-8 text-center text-sm text-muted-foreground" role="status">Загружаю товары…</p> : null}
                    {selectionError ? <p className="px-4 py-8 text-center text-sm text-destructive" role="alert">{selectionError.message}</p> : null}
                    {visibleProducts.map((product) => (
                      <label key={product.id} className="flex min-w-0 cursor-pointer items-center gap-3 border-b border-border/50 px-3 py-3 last:border-0 hover:bg-muted/60">
                        <input type="checkbox" checked={selectedIds.includes(product.id)} onChange={() => toggleProduct(product.id)} disabled={pending || selectionLoading} className="size-4 shrink-0 accent-primary" />
                        <span className="min-w-0 flex-1 truncate">{product.name}</span>
                        <Badge variant="outline" className="max-w-44 shrink-0 truncate">{productCategoryNames.get(product.categoryId) || "Без категории"}</Badge>
                      </label>
                    ))}
                    {selectionData && !visibleProducts.length && !selectionError ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">Товары не найдены.</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>Найдено: {selectionData?.total ?? 0}</span>
                    {selectionData && selectionData.pageCount > 1 ? (
                      <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => setSelectionPage((page) => Math.max(1, page - 1))} disabled={selectionData.page <= 1 || selectionLoading}>Назад</Button>
                        <span className="tabular-nums">{selectionData.page} / {selectionData.pageCount}</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => setSelectionPage((page) => Math.min(selectionData.pageCount, page + 1))} disabled={selectionData.page >= selectionData.pageCount || selectionLoading}>Дальше</Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </fieldset>

            {progress ? <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />{progress}</p> : null}
            {message ? <TransferMessage message={message} /> : null}
            <div className="sticky bottom-0 -mx-4 mt-6 flex flex-col gap-3 border-t border-border/70 bg-popover/95 px-4 py-4 sm:-mx-7 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <p className="text-sm leading-relaxed text-muted-foreground">Архив содержит файл YML и все доступные фотографии.</p>
              <Button type="button" onClick={exportProducts} disabled={!canExport || pending} className="rounded-full">
                {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Download data-icon="inline-start" aria-hidden="true" />}
                Скачать ZIP
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="import" className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-7 sm:py-5">
            <div className="mb-5">
              <h3 className="text-base font-semibold">Импорт из ZIP-архива</h3>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                В архиве должен быть один файл YML и фотографии JPEG, PNG, WebP или AVIF. Фотографии сохраняются в WebP; существующие товары обновляются, новые категории создаются автоматически.
              </p>
            </div>

            <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/70 bg-muted/30 p-4 lg:flex-row lg:items-center lg:justify-between sm:p-5">
              <div className="flex min-w-0 items-start gap-3">
                <div className="shrink-0 rounded-lg bg-background p-2.5 text-foreground"><Upload aria-hidden="true" /></div>
                <div className="min-w-0">
                  <label htmlFor="product-import-archive" className="font-medium">Выберите ZIP-файл</label>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">До 50 МБ · до 500 товаров · до 300 фото</p>
                </div>
              </div>
              <Input
                id="product-import-archive"
                ref={fileInputRef}
                type="file"
                accept=".zip,application/zip"
                aria-label="ZIP-архив с товарами"
                disabled={pending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  if (file) void importArchive(file)
                }}
                className="min-h-11 w-full min-w-0 cursor-pointer rounded-xl file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium lg:max-w-sm"
              />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Каждый товар и его фотографии проверяются отдельно. Если часть данных отсутствует, остальные товары можно импортировать после просмотра списка пропусков.</p>

            {progress ? <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />{progress}</p> : null}

            {pendingImport ? (
              <Alert variant="destructive" className="mt-5 p-4">
                <AlertCircle aria-hidden="true" />
                <AlertTitle>Не будут добавлены {pendingImport.issues.length} товаров</AlertTitle>
                <AlertDescription>
                  <p className="mt-1">После подтверждения импортируются остальные {pendingImport.products.length} товаров.</p>
                  <ProductIssueList issues={pendingImport.issues} />
                </AlertDescription>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button type="button" onClick={() => void uploadAndImport(pendingImport.zip, pendingImport.products, pendingImport.issues)} disabled={pending} className="rounded-full">
                    {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Check data-icon="inline-start" aria-hidden="true" />}
                    Добавить остальные товары
                  </Button>
                  <Button type="button" variant="outline" onClick={() => { setPendingImport(null); setMessage({ tone: "info", text: "Импорт отменён. Товары не изменены." }) }} disabled={pending} className="rounded-full">Отмена</Button>
                </div>
              </Alert>
            ) : null}

            {pendingSave ? (
              <Alert variant="destructive" className="mt-5 p-4">
                <AlertCircle aria-hidden="true" />
                <AlertTitle>Проверка нашла {pendingSave.issues.length} товаров с ошибками</AlertTitle>
                <AlertDescription>
                  <p className="mt-1">Если продолжить, будут сохранены {pendingSave.validIndexes ? pendingSave.validIndexes.length : pendingSave.products.length} корректных товаров; остальные пропускаются.</p>
                  <ProductIssueList issues={pendingSave.issues} />
                </AlertDescription>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button type="button" onClick={() => void confirmPendingSave()} disabled={pending} className="rounded-full">
                    {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Check data-icon="inline-start" aria-hidden="true" />}
                    Подтвердить импорт остальных
                  </Button>
                  <Button type="button" variant="outline" onClick={() => void cancelPendingSave()} disabled={pending} className="rounded-full">Отмена</Button>
                </div>
              </Alert>
            ) : null}

            {importIssues.length ? (
              <Alert variant="destructive" className="mt-5 p-4">
                <AlertCircle aria-hidden="true" />
                <AlertTitle>Товары не прошли проверку</AlertTitle>
                <AlertDescription>
                  <p className="mt-1">Ни один товар из этой попытки не был добавлен.</p>
                  <ProductIssueList issues={importIssues} />
                </AlertDescription>
              </Alert>
            ) : null}

            {message ? <TransferMessage message={message} /> : null}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

function TransferMessage({ message }: { message: NonNullable<Message> }) {
  const isError = message.tone === "error"
  const Icon = isError ? AlertCircle : message.tone === "success" ? Check : Info
  return (
    <Alert role={isError ? "alert" : "status"} aria-live="polite" variant={isError ? "destructive" : "default"} className={`mt-5 p-4 ${message.tone === "success" ? "border-primary/25 bg-primary/5" : ""}`}>
      <Icon aria-hidden="true" />
      <AlertDescription>{message.text}</AlertDescription>
    </Alert>
  )
}
