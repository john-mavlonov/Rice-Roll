import { z } from "zod"

export const DEFAULT_ORDER_SOUND_URL = "/sounds/order-notification.mp3"
export const DEFAULT_ORDER_SOUND_DURATION_SECONDS = 10
export const DEFAULT_ORDER_SOUND_VOLUME = 80
export const ORDER_SOUND_MIN_DURATION_SECONDS = 1
export const ORDER_SOUND_MAX_DURATION_SECONDS = 300
export const ORDER_SOUND_MAX_FILE_BYTES = 10 * 1024 * 1024

export const orderSoundSettingsSchema = z.object({
  activeSoundId: z.string().uuid().nullable(),
  durationSeconds: z.number().int().min(ORDER_SOUND_MIN_DURATION_SECONDS).max(ORDER_SOUND_MAX_DURATION_SECONDS),
  volume: z.number().int().min(0).max(100),
})

export type OrderSoundSettings = z.infer<typeof orderSoundSettingsSchema>

export const defaultOrderSoundSettings: OrderSoundSettings = {
  activeSoundId: null,
  durationSeconds: DEFAULT_ORDER_SOUND_DURATION_SECONDS,
  volume: DEFAULT_ORDER_SOUND_VOLUME,
}

// Проверяет сигнатуру MPEG audio frame, а не доверяет расширению или MIME от браузера.
export function isMp3Audio(bytes: Uint8Array) {
  if (bytes.length < 4) return false

  let start = 0
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    if (bytes.length < 10) return false
    const tagSize = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f)
    start = 10 + tagSize + ((bytes[5] & 0x10) ? 10 : 0)
  }

  const end = Math.min(bytes.length - 3, start + 4096)
  for (let index = start; index <= end; index++) {
    const first = bytes[index]
    const second = bytes[index + 1]
    const third = bytes[index + 2]
    if (first !== 0xff || (second & 0xe0) !== 0xe0) continue

    const version = (second >> 3) & 0x03
    const layer = (second >> 1) & 0x03
    const bitrateIndex = (third >> 4) & 0x0f
    const sampleRateIndex = (third >> 2) & 0x03
    if (version !== 0x01 && layer !== 0 && bitrateIndex !== 0 && bitrateIndex !== 0x0f && sampleRateIndex !== 0x03) return true
  }
  return false
}
