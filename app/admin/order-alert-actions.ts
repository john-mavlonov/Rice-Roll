"use server"

import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/db"

export async function acceptOrder(id: string) {
  await requireAdmin()
  await prisma.order.updateMany({ where: { id, acceptedAt: null }, data: { acceptedAt: new Date() } })
}
