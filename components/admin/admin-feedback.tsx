"use client"

import { useEffect } from "react"
import { toast } from "sonner"

const messages: Record<string, string> = {
  saved: "Изменения сохранены.",
  deleted: "Запись удалена.",
  "admin-path": "Укажите путь из одного сегмента: латинские буквы, цифры и дефис.",
  "admin-path-conflict": "Этот адрес уже занят страницей сайта. Выберите другой.",
  "check-fields": "Проверьте заполненные поля и попробуйте снова.",
  "contact-widget-svg": "Загрузите корректный SVG-файл размером не более 24 КБ.",
  "contact-widget-appearance": "Проверьте цвет, размер и смещение SVG-иконки.",
  "slug-in-use": "Страница с таким адресом уже существует.",
  "slug-reserved": "Этот адрес зарезервирован сайтом. Выберите другой.",
  "add-image": "Добавьте хотя бы одно изображение товара.",
  "old-price": "Старая цена должна быть выше текущей.",
  category: "Выберите существующую категорию.",
  "category-not-empty": "Сначала перенесите товары из этой категории.",
  "category-target": "Выберите существующую категорию для переноса товаров.",
  delivery: "Проверьте адрес, координаты и параметры доставки.",
  payment: "Проверьте реквизиты и QR-изображение.",
  hours: "Проверьте интервалы работы и отметьте выходные дни.",
  banner: "Проверьте текст, внутреннюю ссылку и изображение баннера.",
  sections: "Не удалось сохранить порядок блоков.",
  telegram: "Не удалось отправить сообщение в Telegram. Проверьте настройки бота.",
  integration: "Проверьте формат Telegram-токена, chat ID и ключа Яндекса.",
  "telegram-worker": "Проверьте режим отправки, HTTPS URL Worker и секрет CHECK_SECRET (не менее 32 символов).",
  "telegram-channel": "Сначала укажите токен Telegram-бота, chat ID и настройте способ отправки.",
  "max-channel": "Сначала подключите бота MAX и выберите хотя бы одну доступную группу.",
  "telegram-template": "Шаблон Telegram должен содержать текст и быть не длиннее 3500 символов.",
  "auth-secret": "Для шифрования ключей требуется AUTH_SECRET длиной не менее 32 символов.",
  "invalid-id": "Запись не найдена. Обновите страницу и попробуйте снова.",
  "invalid-status": "Недопустимый статус товара.",
  "not-found": "Заказ не найден.",
  "invalid-email": "Введите корректный адрес email.",
  "password-mismatch": "Новые пароли не совпадают.",
  "weak-password": "Пароль должен содержать не менее 12 символов и не более 72 байт.",
  "current-password": "Текущий пароль указан неверно.",
  "email-in-use": "Этот адрес уже используется другой учётной записью.",
  "no-changes": "Укажите новый email или заполните оба поля нового пароля.",
  "rate-limit": "Слишком много попыток. Повторите позже.",
  "plugin-settings": "Проверьте настройки плагина.",
  "restaurant-address": "Укажите адрес ресторана в плагине «Самовывоз» перед включением или сохранением самовывоза."
}

type FeedbackParams = Record<string, string | string[] | undefined>

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export function AdminFeedback({ searchParams }: { searchParams: FeedbackParams }) {
  const error = first(searchParams.error)
  const saved = first(searchParams.saved)
  const deleted = first(searchParams.deleted)
  const notice = first(searchParams._notice)

  useEffect(() => {
    if (!error && !saved && !deleted) return

    const feedbackCode = error || (deleted ? "deleted" : "saved")
    const feedbackKey = `nami-admin-feedback:${window.location.pathname}:${notice || feedbackCode}`
    if (!sessionStorage.getItem(feedbackKey)) {
      if (error) toast.error(messages[error] ?? "Не удалось выполнить действие.")
      else toast.success(deleted ? messages.deleted : messages.saved)
      sessionStorage.setItem(feedbackKey, "1")
    }

    const pendingScroll = sessionStorage.getItem("nami-admin-pending-scroll")
    if (pendingScroll) {
      sessionStorage.removeItem("nami-admin-pending-scroll")
      try {
        const savedPosition = JSON.parse(pendingScroll) as { pathname?: string; scrollY?: number; savedAt?: number }
        if (savedPosition.pathname === window.location.pathname && Date.now() - (savedPosition.savedAt ?? 0) < 120_000) {
          window.requestAnimationFrame(() => window.scrollTo(0, Math.max(0, savedPosition.scrollY ?? 0)))
        }
      } catch {
        // Повреждённое временное состояние можно безопасно забыть.
      }
    }
  }, [error, saved, deleted, notice])

  return null
}
