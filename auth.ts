import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { compare } from "bcryptjs"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { loginSchema } from "@/lib/schemas"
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
        if (!limit.allowed) return null
        const parsed = loginSchema.safeParse(credentials)
        if (!parsed.success || !isDatabaseConfigured()) return null

        const admin = await prisma.admin.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        })
        if (!admin || !(await compare(parsed.data.password, admin.passwordHash))) return null

        return {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: "ADMIN" as const,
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
