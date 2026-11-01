export const DEFAULT_STORE_SETTINGS = {
  id: "default",
  name: "NAMI",
  brandSubtitle: "SUSHI ATELIER",
  tagline: "Роллы, которые собираем с уважением к продукту",
  aboutTitle: "Маленький повод сделать вечер лучше.",
  aboutText: "Собираем каждый заказ после подтверждения — внимательно к продукту, вкусу и деталям.",
  phone: "",
  address: "",
  instagramUrl: "",
  vkUrl: "",
  telegramUrl: "",
  whatsappUrl: "",
  youtubeUrl: "",
  email: "",
  footerNote: "",
  logoUrl: null,
  primaryColor: "#183B32",
  secondaryColor: "#F3EEE5",
  accentColor: "#D87958",
  acceptingOrders: true,
  timeZone: "Europe/Moscow",
  statusBannerMode: "ALWAYS",
  statusBannerText: "",
  footerVisibility: "{}",
}

export const DEFAULT_DELIVERY_SETTINGS = {
  id: "default",
  restaurantAddress: "",
  latitude: null,
  longitude: null,
  radiusKm: "5.00",
  deliveryFee: "250.00",
  extraKmFee: "50.00",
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
  title: "Вкус, к которому возвращаются",
  description: "Роллы и сеты из свежей рыбы и хорошего риса — собираем вручную, после вашего заказа.",
  buttonText: "Выбрать роллы",
  href: "/catalog",
  imageUrl: "/images/nami-editorial-hero.png",
  imageAlt: "Роллы и нигири NAMI на тёмном камне, готовые к подаче",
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
