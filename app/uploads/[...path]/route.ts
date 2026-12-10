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

// Разрешаем отдавать только изображения и MP3-сигналы, которые создаёт загрузчик
const IMAGE_CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".avif": "image/avif",
}

const SOUND_CONTENT_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
}

const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/

// Отдаёт файлы из /uploads: Next.js в режиме production не раздаёт файлы, добавленные в public после сборки
export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  // Сегменты адреса: ["abc.webp"] или ["order-sounds", "abc.mp3"]
  const { path: segments } = await context.params
  const isRootImage = segments.length === 1 && SAFE_SEGMENT.test(segments[0]) && !segments[0].includes("..")
  const isOrderSound =
    segments.length === 2
    && segments[0] === "order-sounds"
    && SAFE_SEGMENT.test(segments[1])
    && !segments[1].includes("..")

  if (!isRootImage && !isOrderSound) {
    return new NextResponse("Not found", { status: 404 })
  }

  const fileName = isOrderSound ? segments[1] : segments[0]
  const contentType = (isOrderSound ? SOUND_CONTENT_TYPES : IMAGE_CONTENT_TYPES)[path.extname(fileName).toLowerCase()]
  if (!contentType) return new NextResponse("Not found", { status: 404 })

  // Полный путь к файлу внутри каталога загрузок
  const { uploadDirectory } = publicUploadDirectory()
  const filePath = isOrderSound
    ? path.join(uploadDirectory, "order-sounds", fileName)
    : path.join(uploadDirectory, fileName)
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
