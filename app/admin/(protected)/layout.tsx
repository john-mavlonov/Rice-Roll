import { redirect } from "next/navigation"
import { AdminShell } from "@/components/admin/admin-shell"
import { auth } from "@/auth"
import { AdminDatabaseGate } from "@/components/admin/database-gate"
import { getBrandStyle } from "@/lib/brand-style"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== "ADMIN") redirect("/admin/login")
  const context = await getStoreContext()
  if (!context.databaseReady) return <AdminDatabaseGate />
  return <div style={getBrandStyle(context.settings)}><AdminShell storeName={context.settings.name} logoUrl={context.settings.logoUrl} adminName={session.user.name ?? session.user.email ?? "Администратор"}>{children}</AdminShell></div>
}
