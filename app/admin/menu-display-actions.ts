"use server"

import { revalidatePath, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getAdminPath } from "@/lib/admin-path"
import { requireAdmin } from "@/lib/admin-auth"
import { MENU_GLOBAL_SORT_KEYS, MENU_PRODUCT_SORT_KEYS, orderMenuCategories, parseMenuDisplaySettings, type MenuProductSort } from "@/lib/menu-display-order"

const menuProductSortSchema = z.enum(MENU_PRODUCT_SORT_KEYS)
const menuDisplayFormSchema = z.object({
  categoryOrder: z.array(z.string().uuid()).max(500),
  categorySorts: z.record(z.string().uuid(), menuProductSortSchema),
  globalSort: z.enum(MENU_GLOBAL_SORT_KEYS),
})

function refreshMenuPages() {
  updateTag("nami-storefront")
  revalidatePath("/", "layout")
  revalidatePath("/catalog")
  revalidatePath("/admin", "layout")
}

export async function saveMenuDisplayOrderAction(formData: FormData) {
  await requireAdmin()
  const adminPath = await getAdminPath()
  let rawCategoryOrder: unknown
  let rawCategorySorts: unknown

  try {
    rawCategoryOrder = JSON.parse(String(formData.get("categoryOrder") ?? ""))
    rawCategorySorts = JSON.parse(String(formData.get("categorySorts") ?? ""))
  } catch {
    redirect(`${adminPath}/products/order?error=check-fields&_notice=${Date.now().toString(36)}`)
  }

  const parsed = menuDisplayFormSchema.safeParse({
    categoryOrder: rawCategoryOrder,
    categorySorts: rawCategorySorts,
    globalSort: String(formData.get("globalSort") ?? ""),
  })
  if (!parsed.success) redirect(`${adminPath}/products/order?error=check-fields&_notice=${Date.now().toString(36)}`)

  const [categories, existingSettings] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true, sortOrder: true } }),
    prisma.menuDisplaySettings.findUnique({ where: { id: "default" }, select: { categoryOrder: true, categorySorts: true, globalSort: true } }),
  ])
  const categoryIds = new Set(categories.map(({ id }) => id))
  const submittedIds = new Set(parsed.data.categoryOrder)
  const sortIds = Object.keys(parsed.data.categorySorts)
  if (
    submittedIds.size !== parsed.data.categoryOrder.length ||
    submittedIds.size !== categoryIds.size ||
    [...submittedIds].some((id) => !categoryIds.has(id)) ||
    sortIds.some((id) => !categoryIds.has(id))
  ) {
    redirect(`${adminPath}/products/order?error=check-fields&_notice=${Date.now().toString(36)}`)
  }

  const categorySorts = Object.fromEntries(categories.map(({ id }) => [id, parsed.data.categorySorts[id] ?? "newest"])) as Record<string, MenuProductSort>
  const currentSettings = parseMenuDisplaySettings(existingSettings)
  const currentCategoryOrder = orderMenuCategories(categories, currentSettings.categoryOrder).map(({ id }) => id)
  const currentCategorySorts = Object.fromEntries(categories.map(({ id }) => [id, currentSettings.categorySorts[id] ?? "newest"]))
  const categorySettingsChanged =
    JSON.stringify(parsed.data.categoryOrder) !== JSON.stringify(currentCategoryOrder) ||
    JSON.stringify(categorySorts) !== JSON.stringify(currentCategorySorts)
  const data = {
    categoryOrder: JSON.stringify(parsed.data.categoryOrder),
    categorySorts: JSON.stringify(categorySorts),
    globalSort: categorySettingsChanged ? "categories" : parsed.data.globalSort,
  }

  await prisma.menuDisplaySettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...data },
    update: data,
  })
  refreshMenuPages()
  redirect(`${adminPath}/products/order?saved=1&_notice=${Date.now().toString(36)}`)
}

export async function resetMenuDisplayOrderAction() {
  await requireAdmin()
  const adminPath = await getAdminPath()
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true },
  })
  const categoryOrder = categories.map(({ id }) => id)
  const categorySorts = Object.fromEntries(categories.map(({ id }) => [id, "newest" as const]))
  const data = {
    categoryOrder: JSON.stringify(categoryOrder),
    categorySorts: JSON.stringify(categorySorts),
    globalSort: "newest",
  }

  await prisma.menuDisplaySettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...data },
    update: data,
  })
  refreshMenuPages()
  redirect(`${adminPath}/products/order?saved=1&_notice=${Date.now().toString(36)}`)
}
