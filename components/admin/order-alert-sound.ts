// Загружает предоставленный MP3 и декодирует его средствами браузера.
export async function loadOrderChime(context: AudioContext) {
  const response = await fetch("/sounds/order-notification.mp3", { cache: "force-cache" })
  if (!response.ok) throw new Error(`Не удалось загрузить звук заказа (HTTP ${response.status}).`)
  const bytes = await response.arrayBuffer()
  try {
    return await context.decodeAudioData(bytes)
  } catch {
    throw new Error("Файл звукового уведомления повреждён или имеет неподдерживаемый формат.")
  }
}
