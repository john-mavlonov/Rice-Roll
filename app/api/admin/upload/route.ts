// Генерация случайного имени файла
import { randomUUID } from "node:crypto"
// Создание папки и запись файла на диск
import { mkdir, writeFile } from "node:fs/promises"
// Работа с путями файловой системы
import path from "node:path"
// Хелпер для JSON-ответов
import { NextResponse } from "next/server"
// Библиотека обработки изображений
import sharp from "sharp"
// Проверка, что запрос делает администратор
import { requireAdmin } from "@/lib/admin-auth"
// Ограничение частоты запросов
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
// Папка для загруженных файлов
import { publicUploadDirectory } from "@/lib/media"

// Для обработки изображений нужен Node.js, а не Edge
export const runtime = "nodejs"
// Маршрут всегда выполняется заново
export const dynamic = "force-dynamic"
// Запас для лимита тела запроса серверной функции
const MAX_FILE_BYTES = 4 * 1024 * 1024
const MAX_FAVICON_FILE_BYTES = 2 * 1024 * 1024

// POST /api/admin/upload — загрузка изображения из админки
export async function POST(request: Request) {
  // Загружать файлы может только администратор
  try {
    // Бросает ошибку, если нет входа
    await requireAdmin()
  } catch {
    // Отвечаем 401
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401 })
  }

  const productImportUpload = request.headers.get("x-upload-purpose") === "product-import"
  const maxUploads = productImportUpload ? 300 : 30
  const limitKey = productImportUpload ? "product-import-upload" : "upload"
  const limit = consumeRateLimit(`${limitKey}:${getClientAddress(request.headers)}`, maxUploads, 60_000)
  if (!limit.allowed) return NextResponse.json({ error: "Слишком много загрузок. Повторите позже." }, { status: 429 })

  // Данные формы с файлом
  let formData: FormData
  // Читаем форму
  try {
    // Разбираем multipart-запрос
    formData = await request.formData()
  } catch {
    // Не удалось прочитать — 400
    return NextResponse.json({ error: "Не удалось прочитать файл." }, { status: 400 })
  }
  const purpose = formData.get("purpose")
  const faviconUpload = purpose === "favicon"
  const hasImportPurpose = purpose === "product-import"
  if (purpose !== null && !faviconUpload && !hasImportPurpose) return NextResponse.json({ error: "Неизвестное назначение загрузки." }, { status: 400 })
  if (hasImportPurpose !== productImportUpload) return NextResponse.json({ error: "Неизвестное назначение загрузки." }, { status: 400 })

  // Берём файл из поля "file"
  const file = formData.get("file")
  // Это должен быть именно файл
  if (!(file instanceof File)) return NextResponse.json({ error: "Выберите изображение." }, { status: 400 })
  // Проверяем размер исходника до обработки
  const maxFileBytes = faviconUpload ? MAX_FAVICON_FILE_BYTES : MAX_FILE_BYTES
  if (file.size < 1 || file.size > maxFileBytes) {
    const message = faviconUpload ? "Размер PNG-иконки не должен превышать 2 МБ." : "Размер изображения после сжатия не должен превышать 4 МБ."
    return NextResponse.json({ error: message }, { status: 413 })
  }

  // Обрабатываем изображение
  try {
    // Читаем файл в память
    const input = Buffer.from(await file.arrayBuffer())
    // Открываем в sharp с защитой от «бомб» (не более 20 млн пикселей)
    const image = sharp(input, { limitInputPixels: 20_000_000, failOn: "error" })
    // Определяем реальный формат и размеры по содержимому, а не по расширению
    const metadata = await image.metadata()
    if (!metadata.format) return NextResponse.json({ error: "Не удалось определить формат изображения." }, { status: 415 })

    let output: Buffer
    let extension: "png" | "webp"
    if (faviconUpload) {
      if (metadata.format !== "png" || metadata.width !== 512 || metadata.height !== 512) {
        return NextResponse.json({ error: "Иконка должна быть PNG размером ровно 512 × 512 пикселей." }, { status: 415 })
      }
      output = await image.rotate().png({ compressionLevel: 9 }).toBuffer()
      if (output.byteLength > MAX_FAVICON_FILE_BYTES) {
        return NextResponse.json({ error: "Размер обработанной PNG-иконки превышает 2 МБ." }, { status: 413 })
      }
      extension = "png"
    } else {
      // Допускаем только безопасные растровые форматы
      if (!["jpeg", "png", "webp", "avif"].includes(metadata.format)) {
        return NextResponse.json({ error: "Поддерживаются JPEG, PNG, WebP и AVIF." }, { status: 415 })
      }
      // Поворачиваем по EXIF, уменьшаем до 2200 px и сохраняем в WebP (метаданные удаляются)
      output = await image.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true }).webp({ quality: 84, effort: 5 }).toBuffer()
      extension = "webp"
    }

    // Определяем папку загрузок и публичный префикс адреса
    const { uploadDirectory, publicPrefix } = publicUploadDirectory()
    // Создаём папку, если её ещё нет
    await mkdir(uploadDirectory, { recursive: true })
    // Случайное имя файла, чтобы нельзя было угадать адрес или перезаписать чужой файл
    const fileName = `${randomUUID()}.${extension}`
    // Записываем файл (флаг wx — не перезаписывать существующие)
    await writeFile(path.join(/*turbopackIgnore: true*/ uploadDirectory, fileName), output, { flag: "wx", mode: 0o644 })
    // Возвращаем публичный адрес файла
    return NextResponse.json({ url: `${publicPrefix}/${fileName}` }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[v0] Image upload failed", error)
    const errorCode = typeof error === "object" && error !== null && "code" in error ? String(error.code) : ""
    if (["EROFS", "EACCES", "EPERM", "ENOSPC"].includes(errorCode)) {
      return NextResponse.json({ error: "Серверу недоступно постоянное хранилище изображений." }, { status: 503 })
    }
    return NextResponse.json({ error: "Не удалось обработать изображение. Проверьте формат и попробуйте ещё раз." }, { status: 500 })
  }
}
