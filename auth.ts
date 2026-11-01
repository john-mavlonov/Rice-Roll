import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { compare } from "bcryptjs"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { loginSchema } from "@/lib/schemas"
import { logAppEvent } from "@/lib/app-logger"
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 12,
  },
  pages: {
    signIn: "/admin/login",
  },
  providers: [
    Credentials({
      name: "Администратор",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Пароль", type: "password" },
      },
      async authorize(credentials, request) {
        const limit = consumeRateLimit(`admin-login:${getClientAddress(request.headers)}`, 8, 15 * 60_000)
        if (!limit.allowed) {
          await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.rate_limited", message: "Administrator sign-in attempts were rate limited.", route: "/api/auth/callback/credentials", statusCode: 429 })
          return null
        }
        const parsed = loginSchema.safeParse(credentials)
        if (!parsed.success) {
          await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.invalid_input", message: "Administrator sign-in input failed validation.", route: "/api/auth/callback/credentials", statusCode: 400 })
          return null
        }
        if (!isDatabaseConfigured()) {
          await logAppEvent({ level: "ERROR", category: "database", event: "admin.login.database_unconfigured", message: "Administrator sign-in was attempted without a configured database.", route: "/api/auth/callback/credentials", statusCode: 503 })
          return null
        }

        try {
          const admin = await prisma.admin.findUnique({
            where: { email: parsed.data.email.toLowerCase() },
          })
          if (!admin || !(await compare(parsed.data.password, admin.passwordHash))) {
            await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.rejected", message: "Administrator credentials were rejected.", route: "/api/auth/callback/credentials", statusCode: 401 })
            return null
          }

          await logAppEvent({ level: "INFO", category: "auth", event: "admin.login.success", message: "Administrator signed in successfully.", route: "/api/auth/callback/credentials", statusCode: 200 })
          return {
            id: admin.id,
            name: admin.name,
            email: admin.email,
            role: "ADMIN" as const,
          }
        } catch (error) {
          await logAppEvent({ level: "ERROR", category: "auth", event: "admin.login.server_error", message: "Administrator sign-in failed because the authentication database could not be queried.", route: "/api/auth/callback/credentials", statusCode: 503, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
          throw new Error("Administrator authentication service is unavailable.")
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.adminId = user.id
      return token
    },
    session({ session, token }) {
      if (session.user && token.adminId) {
        session.user.id = String(token.adminId)
        session.user.role = "ADMIN"
      }
      return session
    },
  },
})
