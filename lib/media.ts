// Функция удаления файла с диска
import { unlink } from "node:fs/promises"
// Модуль для безопасной работы с путями файлов
import path from "node:path"
// Клиент базы данных Prisma
import { prisma } from "@/lib/db"

// Возвращает пути каталога загрузок внутри папки public
export function publicUploadDirectory() {
  // Абсолютный путь к папке public проекта
  const publicRoot = path.resolve(process.cwd(), "public")
  // Папка, куда сохраняются загруженные изображения
  const uploadDirectory = path.join(publicRoot, "uploads")
  // Публичный префикс адреса, по которому файлы доступны в браузере
  return { publicRoot, uploadDirectory, publicPrefix: "/uploads" }
}

// Удаляет загруженный файл, если на него больше никто не ссылается
export async function deleteUnusedUpload(url: string) {
  // Трогаем только файлы из /uploads/ и защищаемся от выхода за каталог через ".."
  if (!url.startsWith("/uploads/") || url.includes("..")) return
  // Считаем, сколько записей в базе используют этот файл
  const references = await Promise.all([
    // Фото товаров
    prisma.productImage.count({ where: { url } }),
    // Пользовательские MP3 уведомлений
    prisma.orderNotificationSound.count({ where: { url } }),
    // Фото, сохранённые в исторических позициях заказов
    prisma.orderItem.count({ where: { imageUrl: url } }),
    // Картинки категорий
    prisma.category.count({ where: { imageUrl: url } }),
    // Баннеры (десктоп, планшет, мобильный)
    prisma.banner.count({ where: { OR: [{ imageUrl: url }, { tabletImageUrl: url }, { mobileImageUrl: url }] } }),
    // Информационные страницы (встроенные изображения в HTML)
    prisma.infoPage.count({ where: { content: { contains: url } } }),
    // Логотип магазина
    prisma.storeSettings.count({ where: { logoUrl: url } }),
    // Иконка сайта
    prisma.storeSettings.count({ where: { faviconUrl: url } }),
    // QR-код для оплаты переводом
    prisma.paymentSettings.count({ where: { qrCodeImage: url } }),
  ])
  // Если файл где-то ещё используется — не удаляем
  if (references.some(Boolean)) return

  // Пытаемся удалить файл с диска
  try {
    // Берём корневую папку public
    const { publicRoot } = publicUploadDirectory()
    // Собираем полный путь к файлу
    const filePath = path.resolve(publicRoot, `.${url}`)
    // Вычисляем путь относительно public
    const relative = path.relative(publicRoot, filePath)
    // Если путь выходит за пределы public — ничего не удаляем
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return
    // Удаляем файл
    await unlink(filePath)
  } catch (error) {
    // Если файла уже нет (ENOENT) — это нормально, остальные ошибки пробрасываем
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
  }
}
