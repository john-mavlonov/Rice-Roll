import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import sharp from "sharp"
import { requireAdmin } from "@/lib/admin-auth"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { publicUploadDirectory } from "@/lib/media"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const MAX_FILE_BYTES = 8 * 1024 * 1024

export async function POST(request: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: "Требуется вход администратора." }, { status: 401 })
  }

  const limit = consumeRateLimit(`upload:${getClientAddress(request.headers)}`, 30, 60_000)
  if (!limit.allowed) return NextResponse.json({ error: "Слишком много загрузок. Повторите позже." }, { status: 429 })

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Не удалось прочитать файл." }, { status: 400 })
  }
  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Выберите изображение." }, { status: 400 })
  if (file.size < 1 || file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "Размер изображения не должен превышать 8 МБ." }, { status: 413 })

  try {
    const input = Buffer.from(await file.arrayBuffer())
    const image = sharp(input, { limitInputPixels: 20_000_000, failOn: "error" })
    const metadata = await image.metadata()
    if (!metadata.format || !["jpeg", "png", "webp", "avif"].includes(metadata.format)) {
      return NextResponse.json({ error: "Поддерживаются JPEG, PNG, WebP и AVIF." }, { status: 415 })
    }
    const output = await image.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true }).webp({ quality: 84, effort: 5 }).toBuffer()
    const { uploadDirectory, publicPrefix } = publicUploadDirectory()
    await mkdir(uploadDirectory, { recursive: true })
    const fileName = `${randomUUID()}.webp`
    await writeFile(path.join(uploadDirectory, fileName), output, { flag: "wx", mode: 0o644 })
    return NextResponse.json({ url: `${publicPrefix}/${fileName}` }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Не удалось обработать изображение." }, { status: 400 })
  }
}
