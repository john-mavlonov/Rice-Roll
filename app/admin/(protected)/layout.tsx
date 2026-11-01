import { redirect } from "next/navigation"
import { AdminShell } from "@/components/admin/admin-shell"
import { auth } from "@/auth"
import { AdminDatabaseGate } from "@/components/admin/database-gate"
import { Toaster } from "@/components/ui/sonner"
import { logAppEvent } from "@/lib/app-logger"
import { getBrandStyle } from "@/lib/brand-style"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    await logAppEvent({ level: "WARN", category: "auth", event: "admin.page_access_denied", message: "Protected admin page redirected to the sign-in screen.", route: "/admin/*", statusCode: 401 })
    redirect("/admin/login")
  }
  const context = await getStoreContext()
  if (!context.databaseReady) return <AdminDatabaseGate />
  const brandStyle = getBrandStyle(context.settings)
  return <div style={brandStyle}><AdminShell storeName={context.settings.name} logoUrl={context.settings.logoUrl} adminName={session.user.name ?? session.user.email ?? "Администратор"}>{children}</AdminShell><Toaster position="top-right" richColors style={brandStyle} /></div>
}
