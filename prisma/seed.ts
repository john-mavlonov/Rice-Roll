// Prisma-клиент и тип Decimal для цен
import { Prisma, PrismaClient } from "@prisma/client"
// Хеширование пароля администратора
import { hash } from "bcryptjs"
// Начальные категории и блюда меню
import { seedCategories, seedProducts } from "./seed-data"

// Клиент базы данных для этого скрипта
const prisma = new PrismaClient()

// Главная функция начального наполнения базы (можно запускать повторно без дублей)
async function main() {
  // Email первого администратора из переменной ADMIN_EMAIL
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  // Пароль первого администратора из переменной ADMIN_PASSWORD
  const adminPassword = process.env.ADMIN_PASSWORD

  // Есть ли уже хотя бы один администратор
  const existingAdmin = await prisma.admin.findFirst()

  // Если заданы данные администратора
  if (adminEmail || adminPassword) {
    // Нужны обе переменные сразу
    if (!adminEmail || !adminPassword) {
      throw new Error("Set both ADMIN_EMAIL and ADMIN_PASSWORD to create the first administrator.")
    }
    // Пароль должен быть не короче 12 символов
    if (adminPassword.length < 12) {
      throw new Error("ADMIN_PASSWORD must contain at least 12 characters.")
    }

    // Создаём администратора только если его ещё нет
    if (!existingAdmin) {
      await prisma.admin.create({
        data: {
          // Email для входа
          email: adminEmail,
          // Имя (по умолчанию «Владелец»)
          name: process.env.ADMIN_NAME?.trim() || "Владелец",
          // Пароль хранится только в виде хеша
          passwordHash: await hash(adminPassword, 12),
        },
      })
      // Сообщение в консоль
      console.info("Created the initial administrator account.")
    }
  } else if (!existingAdmin && process.env.NODE_ENV === "production") {
    // В продакшене без администратора запуск невозможен
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD before creating the first administrator.")
  } else if (!existingAdmin) {
    // В разработке просто пропускаем создание
    console.info("Skipped local administrator creation because ADMIN_EMAIL and ADMIN_PASSWORD are not set.")
  }

  // Соответствие slug категории и её идентификатора
  const categoryIds = new Map<string, string>()
  // Создаём категории
  for (const [sortOrder, category] of seedCategories.entries()) {
    // Ищем категорию по slug
    const existing = await prisma.category.findUnique({ where: { slug: category.slug } })
    // Если нет — создаём
    const saved = existing ?? await prisma.category.create({
      data: { ...category, sortOrder },
    })
    // Запоминаем идентификатор
    categoryIds.set(category.slug, saved.id)
  }

  // Создаём товары
  for (const [sortOrder, product] of seedProducts.entries()) {
    // Если товар уже есть — пропускаем, чтобы не затирать правки владельца
    const existing = await prisma.product.findUnique({ where: { slug: product.slug } })
    if (existing) continue

    // Находим категорию товара
    const categoryId = categoryIds.get(product.categorySlug)
    // Без категории создать товар нельзя
    if (!categoryId) throw new Error(`Missing category for seed product ${product.slug}`)

    // Создаём товар вместе с фотографией
    await prisma.product.create({
      data: {
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        description: product.description,
        ingredients: product.ingredients,
        weightGrams: product.weightGrams,
        pieces: product.pieces,
        // Цена как Decimal
        price: new Prisma.Decimal(product.price),
        // Старая цена, если есть
        oldPrice: product.oldPrice ? new Prisma.Decimal(product.oldPrice) : null,
        // Все стартовые товары в продаже
        status: "ACTIVE",
        isNew: product.isNew,
        isPopular: product.isPopular,
        isPromotion: product.isPromotion,
        sortOrder,
        categoryId,
        images: {
          // Одна фотография товара
          create: [{ url: product.imageUrl, alt: product.imageAlt, sortOrder: 0 }],
        },
      },
    })
  }

  // Настройки магазина со значениями по умолчанию (если ещё нет)
  if (!(await prisma.storeSettings.findUnique({ where: { id: "default" } }))) {
    await prisma.storeSettings.create({ data: { id: "default" } })
  }

  // Настройки доставки со значениями по умолчанию
  if (!(await prisma.deliverySettings.findUnique({ where: { id: "default" } }))) {
    await prisma.deliverySettings.create({ data: { id: "default" } })
  }

  // Настройки оплаты со значениями по умолчанию
  if (!(await prisma.paymentSettings.findUnique({ where: { id: "default" } }))) {
    await prisma.paymentSettings.create({ data: { id: "default" } })
  }

  // Номера дней недели 0–6
  const weeklyHours = Array.from({ length: 7 }, (_, weekday) => weekday)
  // Создаём график работы на каждый день
  for (const weekday of weeklyHours) {
    // Пропускаем уже существующие дни
    if (await prisma.workingHours.findUnique({ where: { weekday } })) continue
    await prisma.workingHours.create({
      data: {
        weekday,
        // День рабочий
        isClosed: false,
        // С 11:00 до 23:00
        intervals: [{ open: "11:00", close: "23:00" }] as Prisma.InputJsonValue,
      },
    })
  }

  // Секции главной страницы в порядке показа
  const homeSections = [
    { key: "categories", label: "Категории", sortOrder: 0 },
    { key: "popular", label: "Часто выбирают", sortOrder: 1 },
    { key: "new", label: "Новинки", sortOrder: 2 },
    { key: "promotions", label: "Специальные предложения", sortOrder: 3 },
    { key: "about", label: "О NAMI", sortOrder: 4 },
  ]
  // Создаём отсутствующие секции
  for (const section of homeSections) {
    if (!(await prisma.homeSection.findUnique({ where: { key: section.key } }))) {
      await prisma.homeSection.create({ data: section })
    }
  }

  // Первый баннер главной страницы (если баннеров ещё нет)
  if (!(await prisma.banner.findFirst())) {
    await prisma.banner.create({
      data: {
        // Заголовок
        title: "Вкус, к которому возвращаются",
        // Описание
        description: "Роллы и сеты из свежей рыбы и хорошего риса — собираем вручную, после вашего заказа.",
        // Текст кнопки
        buttonText: "Выбрать роллы",
        // Ссылка кнопки
        href: "/catalog",
        // Картинка баннера
        imageUrl: "/images/nami-editorial-hero.png",
        // Описание картинки
        imageAlt: "Роллы и нигири NAMI на тёмном камне, готовые к подаче",
        sortOrder: 0,
      },
    })
  }

  // Сообщение об успехе
  console.info("Seeded the initial NAMI menu and store settings.")
}

// Запускаем наполнение
main()
  // При ошибке выводим её и завершаем с кодом ошибки
  .catch((error: unknown) => {
    console.error("Database seed failed.", error)
    process.exitCode = 1
  })
  // В любом случае закрываем соединение с базой
  .finally(async () => {
    await prisma.$disconnect()
  })
