import { Prisma, PrismaClient } from "@prisma/client"
import { hash } from "bcryptjs"
import { seedCategories, seedProducts } from "./seed-data"

const prisma = new PrismaClient()

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const adminPassword = process.env.ADMIN_PASSWORD

  const existingAdmin = await prisma.admin.findFirst()

  if (adminEmail || adminPassword) {
    if (!adminEmail || !adminPassword) {
      throw new Error("Set both ADMIN_EMAIL and ADMIN_PASSWORD to create the first administrator.")
    }
    if (adminPassword.length < 12) {
      throw new Error("ADMIN_PASSWORD must contain at least 12 characters.")
    }

    if (!existingAdmin) {
      await prisma.admin.create({
        data: {
          email: adminEmail,
          name: process.env.ADMIN_NAME?.trim() || "Владелец",
          passwordHash: await hash(adminPassword, 12),
        },
      })
      console.info("Created the initial administrator account.")
    }
  } else if (!existingAdmin && process.env.NODE_ENV === "production") {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD before creating the first administrator.")
  } else if (!existingAdmin) {
    console.info("Skipped local administrator creation because ADMIN_EMAIL and ADMIN_PASSWORD are not set.")
  }

  const categoryIds = new Map<string, string>()
  for (const [sortOrder, category] of seedCategories.entries()) {
    const existing = await prisma.category.findUnique({ where: { slug: category.slug } })
    const saved = existing ?? await prisma.category.create({
      data: { ...category, sortOrder },
    })
    categoryIds.set(category.slug, saved.id)
  }

  for (const [sortOrder, product] of seedProducts.entries()) {
    const existing = await prisma.product.findUnique({ where: { slug: product.slug } })
    if (existing) continue

    const categoryId = categoryIds.get(product.categorySlug)
    if (!categoryId) throw new Error(`Missing category for seed product ${product.slug}`)

    await prisma.product.create({
      data: {
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        description: product.description,
        ingredients: product.ingredients,
        weightGrams: product.weightGrams,
        pieces: product.pieces,
        price: new Prisma.Decimal(product.price),
        oldPrice: product.oldPrice ? new Prisma.Decimal(product.oldPrice) : null,
        status: "ACTIVE",
        isNew: product.isNew,
        isPopular: product.isPopular,
        isPromotion: product.isPromotion,
        sortOrder,
        categoryId,
        images: {
          create: [{ url: product.imageUrl, alt: product.imageAlt, sortOrder: 0 }],
        },
      },
    })
  }

  if (!(await prisma.storeSettings.findUnique({ where: { id: "default" } }))) {
    await prisma.storeSettings.create({ data: { id: "default" } })
  }

  if (!(await prisma.deliverySettings.findUnique({ where: { id: "default" } }))) {
    await prisma.deliverySettings.create({ data: { id: "default" } })
  }

  if (!(await prisma.paymentSettings.findUnique({ where: { id: "default" } }))) {
    await prisma.paymentSettings.create({ data: { id: "default" } })
  }

  const weeklyHours = Array.from({ length: 7 }, (_, weekday) => weekday)
  for (const weekday of weeklyHours) {
    if (await prisma.workingHours.findUnique({ where: { weekday } })) continue
    await prisma.workingHours.create({
      data: {
        weekday,
        isClosed: false,
        intervals: [{ open: "11:00", close: "23:00" }] as Prisma.InputJsonValue,
      },
    })
  }

  const homeSections = [
    { key: "categories", label: "Категории", sortOrder: 0 },
    { key: "popular", label: "Часто выбирают", sortOrder: 1 },
    { key: "new", label: "Новинки", sortOrder: 2 },
    { key: "promotions", label: "Специальные предложения", sortOrder: 3 },
    { key: "about", label: "О NAMI", sortOrder: 4 },
  ]
  for (const section of homeSections) {
    if (!(await prisma.homeSection.findUnique({ where: { key: section.key } }))) {
      await prisma.homeSection.create({ data: section })
    }
  }

  if (!(await prisma.banner.findFirst())) {
    await prisma.banner.create({
      data: {
        title: "Вкус, к которому возвращаются",
        description: "Роллы и сеты из свежей рыбы и хорошего риса — собираем вручную, после вашего заказа.",
        buttonText: "Выбрать роллы",
        href: "/catalog",
        imageUrl: "/images/nami-editorial-hero.png",
        imageAlt: "Роллы и нигири NAMI на тёмном камне, готовые к подаче",
        sortOrder: 0,
      },
    })
  }

  console.info("Seeded the initial NAMI menu and store settings.")
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed.", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
