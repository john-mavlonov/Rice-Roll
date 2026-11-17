// Чтение файла с диска
import { readFile } from "node:fs/promises"
// Безопасная работа с путями
import path from "node:path"
// Ответ Next.js
import { NextResponse } from "next/server"
// Каталог, куда админка сохраняет загруженные фото
import { publicUploadDirectory } from "@/lib/media"

// Файлы читаются с диска при каждом запросе, поэтому страница не кэшируется на этапе сборки
export const dynamic = "force-dynamic"

// Разрешаем отдавать только изображения, которые создаёт загрузчик
const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".avif": "image/avif",
}

// Отдаёт фото из /uploads: Next.js в режиме production не раздаёт файлы, добавленные в public после сборки
export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  // Сегменты адреса, например ["abc.webp"]
  const { path: segments } = await context.params
  // Допускаем только простое имя файла без вложенных папок и спецсимволов
  if (segments.length !== 1 || !/^[A-Za-z0-9._-]+$/.test(segments[0]) || segments[0].includes("..")) {
    return new NextResponse("Not found", { status: 404 })
  }
  // Тип файла по расширению; чужие форматы не отдаём
  const contentType = CONTENT_TYPES[path.extname(segments[0]).toLowerCase()]
  if (!contentType) return new NextResponse("Not found", { status: 404 })

  // Полный путь к файлу внутри каталога загрузок
  const { uploadDirectory } = publicUploadDirectory()
  const filePath = path.join(uploadDirectory, segments[0])
  // Дополнительная защита: итоговый путь обязан остаться внутри каталога загрузок
  if (!filePath.startsWith(uploadDirectory + path.sep)) return new NextResponse("Not found", { status: 404 })

  try {
    // Читаем файл целиком (фото уже сжаты до WebP при загрузке)
    const file = await readFile(filePath)
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        // Имена файлов — случайные UUID, поэтому их можно кэшировать надолго
        "Cache-Control": "public, max-age=2592000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch {
    // Файла нет на диске
    return new NextResponse("Not found", { status: 404 })
  }
}
