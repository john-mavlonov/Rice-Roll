export const DEFAULT_STORE_SETTINGS = {
  id: "default",
  name: "NAMI",
  tagline: "Суши, приготовленные с уважением к продукту",
  aboutTitle: "Мы верим, что хороший ролл не нуждается в лишнем.",
  aboutText: "Выбираем продукты, которые хочется есть самим, и собираем каждый заказ перед отправкой.",
  phone: "",
  address: "",
  instagramUrl: "",
  vkUrl: "",
  logoUrl: null,
  primaryColor: "#183B32",
  secondaryColor: "#F3EEE5",
  accentColor: "#D87958",
  acceptingOrders: true,
  timeZone: "Europe/Moscow",
}

export const DEFAULT_DELIVERY_SETTINGS = {
  id: "default",
  restaurantAddress: "",
  latitude: null,
  longitude: null,
  radiusKm: "5.00",
  deliveryFee: "250.00",
  minimumOrder: "1000.00",
  deliveryEnabled: true,
  pickupEnabled: true,
}

export const DEFAULT_PAYMENT_SETTINGS = {
  id: "default",
  bankName: "",
  recipientName: "",
  transferDetails: "",
  instructions: "Оплата переводом после подтверждения заказа.",
  qrCodeImage: null,
}

export const DEFAULT_BANNER = {
  id: "default-banner",
  title: "Море вкуса. Ничего лишнего.",
  description: "Роллы и сеты, которые собираем вручную — из свежей рыбы и хорошего риса.",
  buttonText: "Выбрать роллы",
  href: "/catalog",
  imageUrl: "/images/nami-hero.png",
  imageAlt: "Суши и роллы, приготовленные вручную",
  isActive: true,
  sortOrder: 0,
}

export const DEFAULT_HOME_SECTIONS = [
  { key: "categories", label: "Категории", isActive: true, sortOrder: 0 },
  { key: "popular", label: "Часто выбирают", isActive: true, sortOrder: 1 },
  { key: "new", label: "Новинки", isActive: true, sortOrder: 2 },
  { key: "promotions", label: "Специальные предложения", isActive: true, sortOrder: 3 },
  { key: "about", label: "О NAMI", isActive: true, sortOrder: 4 },
]

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")
