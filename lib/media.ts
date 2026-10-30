import { unlink } from "node:fs/promises"
import path from "node:path"
import { prisma } from "@/lib/db"

export function publicUploadDirectory() {
  const publicRoot = path.resolve(process.cwd(), "public")
  const uploadDirectory = path.join(publicRoot, "uploads")
  return { publicRoot, uploadDirectory, publicPrefix: "/uploads" }
}

export async function deleteUnusedUpload(url: string) {
  if (!url.startsWith("/uploads/") || url.includes("..")) return
  const references = await Promise.all([
    prisma.productImage.count({ where: { url } }),
    prisma.category.count({ where: { imageUrl: url } }),
    prisma.banner.count({ where: { imageUrl: url } }),
    prisma.storeSettings.count({ where: { logoUrl: url } }),
    prisma.paymentSettings.count({ where: { qrCodeImage: url } }),
  ])
  if (references.some(Boolean)) return

  try {
    const { publicRoot } = publicUploadDirectory()
    const filePath = path.resolve(publicRoot, `.${url}`)
    const relative = path.relative(publicRoot, filePath)
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return
    await unlink(filePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
  }
}
