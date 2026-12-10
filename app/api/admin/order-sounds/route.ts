import { randomUUID } from "node:crypto"
import { mkdir, unlink, writeFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"
import { prisma } from "@/lib/db"
import { deleteUnusedUpload, publicUploadDirectory } from "@/lib/media"
import {
  ORDER_SOUND_MAX_FILE_BYTES,
  defaultOrderSoundSettings,
  isMp3Audio,
  orderSoundSettingsSchema,
} from "@/lib/order-sound-settings"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function authorize() {
  try {
    await requireAdmin()
    return true
  } catch {
    return false
  }
}

async function readSoundSettings() {
  const [store, sounds] = await Promise.all([
    prisma.storeSettings.findUnique({
      where: { id: "default" },
      select: { activeOrderSoundId: true, orderSoundDurationSeconds: true, orderSoundVolume: true },
    }),
    prisma.orderNotificationSound.findMany({ orderBy: { createdAt: "desc" } }),
  ])

  return {
    sounds: sounds.map(sound => ({
      id: sound.id,
      name: sound.name,
      url: sound.url,
      createdAt: sound.createdAt.toISOString(),
    })),
    settings: {
      activeSoundId: store?.activeOrderSoundId ?? defaultOrderSoundSettings.activeSoundId,
      durationSeconds: store?.orderSoundDurationSeconds ?? defaultOrderSoundSettings.durationSeconds,
      volume: store?.orderSoundVolume ?? defaultOrderSoundSettings.volume,
    },
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } })
}

export async function GET() {
  if (!await authorize()) return jsonError("Требуется вход администратора.", 401)
  return NextResponse.json(await readSoundSettings(), { headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  if (!await authorize()) return jsonError("Требуется вход администратора.", 401)

  const contentType = request.headers.get("content-type") ?? ""
  if (contentType.includes("application/json")) {
    let body: unknown
    try { body = await request.json() }
    catch { return jsonError("Не удалось прочитать настройки.", 400) }

    const parsed = orderSoundSettingsSchema.safeParse(body)
    if (!parsed.success) return jsonError("Проверьте длительность, громкость и выбранный звук.", 400)

    if (parsed.data.activeSoundId) {
      const sound = await prisma.orderNotificationSound.findUnique({
        where: { id: parsed.data.activeSoundId },
        select: { id: true },
      })
      if (!sound) return jsonError("Выбранный звуковой файл больше не существует.", 404)
    }

    await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: {
        activeOrderSoundId: parsed.data.activeSoundId,
        orderSoundDurationSeconds: parsed.data.durationSeconds,
        orderSoundVolume: parsed.data.volume,
      },
      create: {
        id: "default",
        activeOrderSoundId: parsed.data.activeSoundId,
        orderSoundDurationSeconds: parsed.data.durationSeconds,
        orderSoundVolume: parsed.data.volume,
      },
    })
    return NextResponse.json(await readSoundSettings(), { headers: { "Cache-Control": "no-store" } })
  }

  const limit = consumeRateLimit(`order-sound-upload:${getClientAddress(request.headers)}`, 10, 60_000)
  if (!limit.allowed) return jsonError("Слишком много загрузок. Повторите позже.", 429)

  let formData: FormData
  try { formData = await request.formData() }
  catch { return jsonError("Не удалось прочитать MP3-файл.", 400) }

  const file = formData.get("file")
  if (!(file instanceof File)) return jsonError("Выберите MP3-файл.", 400)
  if (!file.name.toLowerCase().endsWith(".mp3")) return jsonError("Поддерживаются только файлы с расширением .mp3.", 415)
  if (file.size < 1 || file.size > ORDER_SOUND_MAX_FILE_BYTES) {
    return jsonError("Размер MP3-файла должен быть от 1 байта до 10 МБ.", 413)
  }
  if (file.type && !["audio/mpeg", "audio/mp3", "audio/x-mpeg", "application/octet-stream"].includes(file.type)) {
    return jsonError("Файл должен иметь формат MP3.", 415)
  }

  const bytes = Buffer.from(await file.arrayBuffer())
  if (!isMp3Audio(bytes)) return jsonError("Файл не содержит корректный MPEG Audio поток. Выберите настоящий MP3.", 415)

  const originalName = path.basename(file.name, path.extname(file.name))
  const name = originalName.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 80) || "Мой звук"
  const { uploadDirectory, publicPrefix } = publicUploadDirectory()
  const soundDirectory = path.join(uploadDirectory, "order-sounds")
  const fileName = `${randomUUID()}.mp3`
  const filePath = path.join(soundDirectory, fileName)
  const url = `${publicPrefix}/order-sounds/${fileName}`
  let createdId: string | null = null

  try {
    await mkdir(soundDirectory, { recursive: true })
    await writeFile(filePath, bytes, { flag: "wx", mode: 0o644 })
    const sound = await prisma.orderNotificationSound.create({ data: { name, url } })
    createdId = sound.id
    await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: { activeOrderSoundId: sound.id },
      create: { id: "default", activeOrderSoundId: sound.id },
    })
  } catch (error) {
    if (createdId) await prisma.orderNotificationSound.deleteMany({ where: { id: createdId } }).catch(() => undefined)
    await unlink(filePath).catch(() => undefined)
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : ""
    if (["EROFS", "EACCES", "EPERM", "ENOSPC"].includes(code)) {
      return jsonError("Серверу недоступно постоянное хранилище звуков.", 503)
    }
    return jsonError("Не удалось сохранить звуковой файл. Попробуйте ещё раз.", 500)
  }

  return NextResponse.json(await readSoundSettings(), { status: 201, headers: { "Cache-Control": "no-store" } })
}

export async function DELETE(request: Request) {
  if (!await authorize()) return jsonError("Требуется вход администратора.", 401)

  let body: unknown
  try { body = await request.json() }
  catch { return jsonError("Не удалось прочитать запрос удаления.", 400) }
  const id = body && typeof body === "object" && "id" in body && typeof body.id === "string" ? body.id : ""
  if (!id) return jsonError("Не указан звуковой файл.", 400)

  const sound = await prisma.orderNotificationSound.findUnique({ where: { id } })
  if (!sound) return jsonError("Звуковой файл не найден.", 404)

  const nextSound = await prisma.orderNotificationSound.findFirst({
    where: { id: { not: id } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  })

  await prisma.$transaction(async tx => {
    const store = await tx.storeSettings.findUnique({
      where: { id: "default" },
      select: { activeOrderSoundId: true },
    })
    if (store?.activeOrderSoundId === id) {
      await tx.storeSettings.update({
        where: { id: "default" },
        data: { activeOrderSoundId: nextSound?.id ?? null },
      })
    }
    await tx.orderNotificationSound.delete({ where: { id } })
  })

  try { await deleteUnusedUpload(sound.url) }
  catch { /* Удаление записи завершено; оставшийся файл можно безопасно очистить позже. */ }

  return NextResponse.json(await readSoundSettings(), { headers: { "Cache-Control": "no-store" } })
}
