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
  // Тема по умолчанию и переключатель
  defaultTheme: "light",
  themeToggleEnabled: true,
  // Принимает ли магазин заказы сейчас
  acceptingOrders: true,
  // Часовой пояс магазина
  timeZone: "Europe/Moscow",
  // Режим показа плашки статуса
  statusBannerMode: "ALWAYS",
  // Текст плашки статуса
  statusBannerText: "",
  // Настройки видимости футера (JSON)
  footerVisibility: "{}",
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
  // Цена за каждый километр полного расстояния
  extraKmFee: "50.00",
  // Порог суммы для бесплатной доставки
  minimumOrder: "1000.00",
  // Включён ли тариф по километражу
  deliveryPerKmEnabled: true,
  // Включена ли бесплатная доставка от суммы
  freeDeliveryThresholdEnabled: true,
  calculationMode: "DISTANCE",
  yandexGoPricingMode: "PASS_THROUGH",
  yandexGoSubsidyPercent: 5,
  yandexGoSubsidyMinimumOrder: "0.00",
  yandexGoTaxiClass: "courier",
  yandexGoCargoType: "van",
  yandexGoCargoLoaders: 0,
  yandexGoProCourier: false,
  yandexGoThermobag: false,
  yandexGoAutoCourier: false,
  yandexGoSkipDoorToDoor: false,
  yandexGoPackageLength: "0.30",
  yandexGoPackageWidth: "0.20",
  yandexGoPackageHeight: "0.10",
  yandexGoPackageWeight: "1.00",
  // Включена ли доставка
  deliveryEnabled: true,
  // Включён ли самовывоз
  pickupEnabled: true,
}

// Настройки оплаты по умолчанию
export const DEFAULT_PAYMENT_SETTINGS = {
  // Идентификатор записи
  id: "default",
  // Название банка
  bankName: "",
  // Получатель перевода
  recipientName: "",
  // Реквизиты для перевода
  transferDetails: "",
  // Инструкция клиенту
  instructions: "Оплата переводом после подтверждения заказа.",
  // Показывать инструкцию клиенту после заказа
  showInstructions: true,
  // QR-код оплаты (пока не загружен)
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
  isActive: true,
  sortOrder: 0,
}

// Секции главной страницы по умолчанию и их порядок
export const DEFAULT_HOME_SECTIONS = [
  // Категории
  { key: "categories", label: "Категории", isActive: true, sortOrder: 0 },
  // Популярное
  { key: "popular", label: "Часто выбирают", isActive: true, sortOrder: 1 },
  // Новинки
  { key: "new", label: "Новинки", isActive: true, sortOrder: 2 },
  // Акции
  { key: "promotions", label: "Специальные предложения", isActive: true, sortOrder: 3 },
  // О компании
  { key: "about", label: "О компании", isActive: true, sortOrder: 4 },
]

// Адрес сайта без завершающего слэша (берётся из NEXT_PUBLIC_SITE_URL)
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")
