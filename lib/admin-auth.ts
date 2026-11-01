import { auth } from "@/auth"
import { logAppEvent } from "@/lib/app-logger"

export async function requireAdmin() {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    await logAppEvent({ level: "WARN", category: "auth", event: "admin.access_denied", message: "Protected admin operation rejected a request without an administrator session.", route: "admin.protected", statusCode: 401 })
    throw new Error("UNAUTHORIZED")
  }
  return session.user
}
