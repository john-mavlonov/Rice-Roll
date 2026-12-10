// Загружает предоставленный MP3 и декодирует его средствами браузера.
export async function loadOrderChime(context: AudioContext, url = "/sounds/order-notification.mp3") {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error(`Не удалось загрузить звук заказа (HTTP ${response.status}).`)
  const bytes = await response.arrayBuffer()
  try {
    return await context.decodeAudioData(bytes)
  } catch {
    throw new Error("Файл звукового уведомления повреждён или имеет неподдерживаемый формат.")
  }
}
