import { DEFAULT_BANNER_CTA_SETTINGS } from "@/lib/banner-cta"

// Настройки магазина по умолчанию (используются, пока база пуста или недоступна)
export const DEFAULT_STORE_SETTINGS = {
  // Идентификатор единственной записи настроек
  id: "default",
  // Путь панели управления
  adminPath: "/admin",
  // Название магазина
  name: "NAMI",
  // Подзаголовок бренда
  brandSubtitle: "SUSHI ATELIER",
  // Слоган в шапке
  tagline: "Роллы, которые собираем с уважением к продукту",
  // Заголовок блока «О нас»
  aboutTitle: "Маленький повод сделать вечер лучше.",
  // Текст блока «О нас»
  aboutText: "Собираем каждый заказ после подтверждения — внимательно к продукту, вкусу и деталям.",
  // Количество рядов категорий на главной странице
  homeCategoryRows: 1,
  // Горизонтальная прокрутка категорий или вертикальная сетка
  homeCategoryDisplayMode: "horizontal",
  // CSS grid-template-rows категорий на главной странице
  homeCategoryGridTemplateRows: "repeat(1, minmax(0, 1fr))",
  // CSS grid-auto-columns категорий на главной странице
  homeCategoryGridAutoColumns: "min(80vw, 24rem)",
  // Форма карточек категорий на главной странице
  homeCategoryShape: "rectangle",
  // Показывать название и описание категорий
  homeCategoryShowText: true,
  // Показывать стрелку перехода на карточках категорий
  homeCategoryShowArrow: true,
  // Поднимать карточку при наведении или нажатии
  homeCategoryHoverAnimation: true,
  // Телефон
  phone: "",
  // Адрес ресторана
  address: "",
  // Ссылка на Instagram
  instagramUrl: "",
  // Ссылка на ВКонтакте
  vkUrl: "",
  // Ссылка на Telegram
  telegramUrl: "",
  // Ссылка на WhatsApp
  whatsappUrl: "",
  // Ссылка на YouTube
  youtubeUrl: "",
  // Почта для связи
  email: "",
  // Примечание в футере
  footerNote: "",
  // Логотип (пока не загружен)
  logoUrl: null,
  // Иконка сайта в браузере
  faviconUrl: null,
  // Основной цвет бренда
  primaryColor: "#183B32",
  // Вторичный цвет бренда
  secondaryColor: "#F3EEE5",
  // Акцентный цвет бренда
  accentColor: "#D87958",
  // Цвета бренда для тёмной темы
  darkPrimaryColor: "#7DC4A6",
  darkSecondaryColor: "#2C3D37",
  darkAccentColor: "#E8906F",
  // Пустые значения цвета текста включают автоматический подбор контраста
  lightPrimaryForegroundColor: "",
  lightSecondaryForegroundColor: "",
  lightAccentForegroundColor: "",
  darkPrimaryForegroundColor: "",
  darkSecondaryForegroundColor: "",
  darkAccentForegroundColor: "",
  // Цвет карточек и основного текста для каждой темы
  lightCardColor: "#FFFEFA",
  lightTextColor: "#17211D",
  darkCardColor: "#283731",
  darkTextColor: "#F2F3EF",
  // Фон светлой темы
  lightBackgroundMode: "DEFAULT",
  lightBackgroundColor: "#F5F1E9",
  lightBackgroundColor2: "#E8DFD0",
  lightBackgroundAngle: 160,
  // Фон тёмной темы
  darkBackgroundMode: "DEFAULT",
  darkBackgroundColor: "#182C27",
  darkBackgroundColor2: "#0F1F1B",
  darkBackgroundAngle: 160,
  // Цвет футера по темам (пусто — основной цвет бренда)
  footerColorLight: "",
  footerColorDark: "",
  // Пустые значения текста футера включают автоматический подбор контраста
  footerTextColorLight: "",
  footerTextColorDark: "",
  // Пустые значения ссылок используют цвет акцента текущей темы
  linkHoverColorLight: "",
  linkHoverColorDark: "",
  // Тема по умолчанию и переключатель
  defaultTheme: "light",
  themeToggleEnabled: true,
  // Принимает ли магазин заказы сейчас
  acceptingOrders: true,
  // Часовой пояс магазина
  timeZone: "Europe/Moscow",
  // Плагин верхней плашки включён по умолчанию
  statusBannerEnabled: true,
  // Режим показа плашки статуса
  statusBannerMode: "ALWAYS",
  // Текст плашки статуса
  statusBannerText: "",
  // Настройки видимости футера (JSON)
  footerVisibility: "{}",
  // Дополнительные ссылки в мобильном меню (JSON)
  mobileMenuLinks: "[]",
  // Плавающая ссылка на внешний чат выключена до настройки
  contactWidgetEnabled: false,
  // Адрес внешнего чата
  contactWidgetUrl: "",
  // Иконка кнопки связи
  contactWidgetIcon: "message-circle",
  // Пользовательская SVG-иконка плавающей кнопки
  contactWidgetCustomSvg: null,
  // Цвет SVG-иконки чата
  contactWidgetCustomSvgColor: "#ffffff",
  // Источник цвета иконки и подписи плавающей кнопки
  contactWidgetColorMode: "CUSTOM",
  // Размер SVG-иконки чата
  contactWidgetCustomSvgSize: 24,
  // Смещение SVG-иконки чата по горизонтали
  contactWidgetCustomSvgOffsetX: 0,
  // Смещение SVG-иконки чата по вертикали
  contactWidgetCustomSvgOffsetY: 0,
  // Подпись плавающей кнопки связи
  contactWidgetLabel: "",
  // Предзаказы выключены, пока владелец их не включит
  preordersEnabled: false,
  // Интервал слотов предзаказа по умолчанию
  preorderIntervalMinutes: 15,
  // Минимум времени на приготовление и доставку
  deliveryPreorderLeadMinutes: 60,
  // Минимум времени на приготовление самовывоза
  pickupPreorderLeadMinutes: 30,
}

// Настройки доставки по умолчанию
export const DEFAULT_DELIVERY_SETTINGS = {
  // Идентификатор записи
  id: "default",
  // Адрес ресторана для расчёта расстояния
  restaurantAddress: "",
  // Широта ресторана
  latitude: null,
  // Долгота ресторана
  longitude: null,
  // Радиус бесплатной доставки, км
  radiusKm: "5.00",
  // Базовая стоимость доставки
  deliveryFee: "250.00",
  // Порог суммы для бесплатной доставки в зоне
  minimumOrder: "1000.00",
  // Минимальная сумма заказа для доставки в зоне
  minimumDeliveryOrder: "0.00",
  // Включена ли бесплатная доставка от суммы в зоне
  freeDeliveryThresholdEnabled: true,
  // Включена ли доставка
  deliveryEnabled: true,
  // Включён ли самовывоз
  pickupEnabled: true,
  // Процент скидки при самовывозе
  pickupDiscountPercent: 0,
}

// Настройки плагина оплаты по умолчанию
export const DEFAULT_PAYMENT_SETTINGS = {
  id: "default",
  enabled: true,
  deliveryCashEnabled: false,
  deliveryTransferEnabled: true,
  pickupCashEnabled: true,
  pickupTransferEnabled: true,
  bankName: "",
  recipientName: "",
  transferPhone: "",
  transferCardNumber: "",
  // Старые реквизиты сохраняются для совместимости с существующими магазинами.
  transferDetails: "",
  instructions: "Оплата переводом после подтверждения заказа.",
  showInstructions: true,
  qrCodeImage: null,
}

// Главный баннер по умолчанию
export const DEFAULT_BANNER = {
  id: "default-banner",
  imageUrl: "/images/nami-editorial-hero.png",
  tabletImageUrl: null,
  mobileImageUrl: null,
  overlayColor: "#000000",
  overlayOpacity: 0,
  theme: "BOTH" as const,
  isActive: true,
  sortOrder: 0,
  ctaSettings: DEFAULT_BANNER_CTA_SETTINGS,
}

// Секции главной страницы по умолчанию и их порядок
export const DEFAULT_HOME_SECTIONS = [
  // Категории
  { key: "categories", label: "Категории", isActive: true, sortOrder: 0, spacingBefore: 24, spacingAfter: 24 },
  // Популярное
  { key: "popular", label: "Часто выбирают", isActive: true, sortOrder: 1, spacingBefore: 24, spacingAfter: 24 },
  // Новинки
  { key: "new", label: "Новинки", isActive: true, sortOrder: 2, spacingBefore: 24, spacingAfter: 24 },
  // Акции
  { key: "promotions", label: "Специальные предложения", isActive: true, sortOrder: 3, spacingBefore: 24, spacingAfter: 24 },
  // О компании
  { key: "about", label: "О компании", isActive: true, sortOrder: 4, spacingBefore: 24, spacingAfter: 24 },
]

// Адрес сайта без завершающего слэша (берётся из NEXT_PUBLIC_SITE_URL)
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")
