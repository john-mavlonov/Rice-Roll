"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getAdminPath } from "@/lib/admin-path"
import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"

const retentionOptions = [7, 30, 90, 365] as const

async function refreshPluginPages(adminPath: string) {
  revalidatePath(`${adminPath}/plugins`)
  revalidatePath(`${adminPath}/plugins/customer-data`)
  revalidatePath("/checkout")
  revalidatePath("/history")
}

export async function toggleCustomerDataCookiePluginAction(formData: FormData) {
  await requireAdmin()

  const adminPath = await getAdminPath()
  const value = formData.get("enabled")
  if (value !== "true" && value !== "false") redirect(`${adminPath}/plugins?error=plugin-settings`)
  const enabled = value === "true"

  await prisma.customerDataCookiePlugin.upsert({
    where: { id: "default" },
    create: { id: "default", enabled },
    update: { enabled },
  })

  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins?saved=1`)
}

export async function saveCustomerDataCookiePluginSettingsAction(formData: FormData) {
  await requireAdmin()

  const rawRetention = formData.get("cookieMaxAgeDays")
  const cookieMaxAgeDays = rawRetention === "session" ? null : Number(rawRetention)
  const parsed = z.object({
    saveName: z.boolean(),
    savePhone: z.boolean(),
    saveAddress: z.boolean(),
    saveComment: z.boolean(),
    cookieMaxAgeDays: z.number().int().nullable(),
  }).safeParse({
    saveName: formData.get("saveName") === "on",
    savePhone: formData.get("savePhone") === "on",
    saveAddress: formData.get("saveAddress") === "on",
    saveComment: formData.get("saveComment") === "on",
    cookieMaxAgeDays,
  })

  if (!parsed.success || (parsed.data.cookieMaxAgeDays !== null && !retentionOptions.includes(parsed.data.cookieMaxAgeDays as typeof retentionOptions[number]))) {
    const adminPath = await getAdminPath()
    redirect(`${adminPath}/plugins/customer-data?error=plugin-settings`)
  }

  await prisma.customerDataCookiePlugin.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data },
    update: parsed.data,
  })

  const adminPath = await getAdminPath()
  await refreshPluginPages(adminPath)
  redirect(`${adminPath}/plugins/customer-data?saved=1`)
}
