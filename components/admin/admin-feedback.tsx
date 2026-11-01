// Тексты сообщений по кодам из адреса страницы (?error=... или ?saved=1)
const messages: Record<string, string> = {
  saved: "Изменения сохранены.",
  deleted: "Запись удалена.",
  "check-fields": "Проверьте заполненные поля и попробуйте снова.",
  "slug-in-use": "Страница с таким адресом уже существует.",
  "slug-reserved": "Этот адрес зарезервирован сайтом. Выберите другой.",
  "add-image": "Добавьте хотя бы одно изображение товара.",
  "old-price": "Старая цена должна быть выше текущей.",
  category: "Выберите существующую категорию.",
  "category-not-empty": "Сначала перенесите товары из этой категории.",
  delivery: "Проверьте адрес, координаты и параметры доставки.",
  payment: "Проверьте реквизиты и QR-изображение.",
  hours: "Проверьте интервалы: например, 11:00–15:00, 17:00–23:00. Для закрытого дня включите «Выходной».",
  banner: "Проверьте текст, внутреннюю ссылку и изображение баннера.",
  sections: "Не удалось сохранить порядок блоков.",
  telegram: "Не удалось отправить сообщение в Telegram. Проверьте настройки бота.",
  integration: "Проверьте формат Telegram-токена, chat ID и ключа Яндекса.",
  "telegram-template": "Шаблон Telegram должен содержать текст и быть не длиннее 3500 символов.",
  "auth-secret": "Для шифрования ключей требуется AUTH_SECRET длиной не менее 32 символов.",
}

// Плашка с результатом последнего действия: успех или ошибка
export function AdminFeedback({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  // Берём первый код ошибки, если параметр передан несколько раз
  const error = Array.isArray(searchParams.error) ? searchParams.error[0] : searchParams.error
  // Успех: что-то сохранено или удалено
  const success = searchParams.saved || searchParams.deleted
  // Нечего показывать — не рисуем ничего
  if (!error && !success) return null
  // role="alert" для ошибок (зачитывается сразу), role="status" для успеха (спокойное уведомление)
  return <p role={error ? "alert" : "status"} className={`mb-6 rounded-2xl border px-4 py-3 text-sm ${error ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-primary/20 bg-primary/5 text-foreground"}`}>{error ? messages[error] ?? "Не удалось выполнить действие." : messages.saved ?? "Изменения сохранены."}</p>
}
