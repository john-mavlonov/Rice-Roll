// Библиотека авторизации Auth.js (NextAuth)
import NextAuth from "next-auth"
import { getToken } from "next-auth/jwt"
import type { NextRequest } from "next/server"
// Провайдер входа по email и паролю
import Credentials from "next-auth/providers/credentials"
// Сравнение пароля с bcrypt-хешем
import { compare } from "bcryptjs"
// Клиент базы и проверка, что база настроена
import { prisma, isDatabaseConfigured } from "@/lib/db"
// Схема проверки данных формы входа
import { loginSchema } from "@/lib/schemas"
// Запись событий в журнал
import { logAppEvent } from "@/lib/app-logger"
// Ограничение числа попыток входа
import { consumeRateLimit, getClientAddress } from "@/lib/rate-limit"

const normalSession = 12 * 60 * 60
const rememberedSession = 30 * 24 * 60 * 60

async function sessionLifetime(request?: NextRequest) {
  if (!request) return normalSession
  const { pathname, searchParams } = request.nextUrl
  if (pathname.endsWith("/callback/credentials") && request.method === "POST") {
    return searchParams.get("remember") === "1" ? rememberedSession : normalSession
  }
  // Auth.js reissues the cookie on session reads. Keep its original deadline.
  if (pathname.endsWith("/session") && process.env.AUTH_SECRET) {
    const secureCookie = request.cookies.getAll().some(({ name }) => name.startsWith("__Secure-authjs.session-token"))
    const token = await getToken({ req: request, secret: process.env.AUTH_SECRET, secureCookie })
    const deadline = token?.loginExpiresAt ?? token?.exp
    if (typeof deadline === "number") return Math.max(1, deadline - Math.floor(Date.now() / 1000))
  }
  return normalSession
}

// Создаём настройки авторизации и экспортируем её функции
export const { handlers, auth, signIn, signOut } = NextAuth(async request => {
  const lifetime = await sessionLifetime(request)
  return {
    // Секрет для подписи сессий (из переменной AUTH_SECRET)
    secret: process.env.AUTH_SECRET,
    // Доверяем заголовкам хоста (нужно за прокси Nginx)
    trustHost: true,
    // Настройки сессии
    session: {
      // Сессия хранится в подписанном токене JWT, а не в базе
      strategy: "jwt",
      maxAge: lifetime,
    },
    // Способы входа
    providers: [
      // Вход по email и паролю
      Credentials({
        // Название способа входа
        name: "Администратор",
        // Поля формы
        credentials: {
          // Поле email
          email: { label: "Email", type: "email" },
          // Поле пароля
          password: { label: "Пароль", type: "password" },
        },
        // Проверка введённых данных
        async authorize(credentials, request) {
          // Не более 8 попыток входа за 15 минут с одного адреса
          const limit = consumeRateLimit(`admin-login:${getClientAddress(request.headers)}`, 8, 15 * 60_000)
          // Если лимит превышен — отказываем
          if (!limit.allowed) {
            // Записываем событие в журнал
            await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.rate_limited", message: "Administrator sign-in attempts were rate limited.", route: "/api/auth/callback/credentials", statusCode: 429 })
            // Вход не выполнен
            return null
          }
          // Проверяем формат введённых данных
          const parsed = loginSchema.safeParse(credentials)
          // Если формат неверный — отказываем
          if (!parsed.success) {
            // Записываем событие в журнал
            await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.invalid_input", message: "Administrator sign-in input failed validation.", route: "/api/auth/callback/credentials", statusCode: 400 })
            // Вход не выполнен
            return null
          }
          // Дополнительный лимит по email (защита от распределённого перебора)
          const normalizedEmail = parsed.data.email.toLowerCase()
          const emailLimit = consumeRateLimit(`admin-login-email:${normalizedEmail}`, 8, 15 * 60_000)
          if (!emailLimit.allowed) {
            await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.rate_limited", message: "Administrator sign-in attempts for this account were rate limited.", route: "/api/auth/callback/credentials", statusCode: 429 })
            return null
          }
          // Без базы войти нельзя
          if (!isDatabaseConfigured()) {
            // Записываем ошибку в журнал
            await logAppEvent({ level: "ERROR", category: "database", event: "admin.login.database_unconfigured", message: "Administrator sign-in was attempted without a configured database.", route: "/api/auth/callback/credentials", statusCode: 503 })
            // Вход не выполнен
            return null
          }

          // Защищаемся от ошибок базы
          try {
            // Ищем администратора по email (в нижнем регистре)
            const admin = await prisma.admin.findUnique({
              where: { email: normalizedEmail },
            })
            // Если администратора нет или пароль не совпал с хешем — отказ
            if (!admin || !(await compare(parsed.data.password, admin.passwordHash))) {
              // Записываем событие (пароль и email в журнал не попадают)
              await logAppEvent({ level: "WARN", category: "auth", event: "admin.login.rejected", message: "Administrator credentials were rejected.", route: "/api/auth/callback/credentials", statusCode: 401 })
              // Вход не выполнен
              return null
            }

            // Записываем успешный вход
            await logAppEvent({ level: "INFO", category: "auth", event: "admin.login.success", message: "Administrator signed in successfully.", route: "/api/auth/callback/credentials", statusCode: 200 })
            // Возвращаем данные пользователя для сессии
            return {
              // Идентификатор администратора
              id: admin.id,
              // Имя
              name: admin.name,
              // Email
              email: admin.email,
              // Роль
              role: "ADMIN" as const,
              // Версия сессии для отзыва токенов при смене учётных данных
              sessionVersion: admin.sessionVersion,
            }
          } catch (error) {
            // Записываем ошибку базы в журнал
            await logAppEvent({ level: "ERROR", category: "auth", event: "admin.login.server_error", message: "Administrator sign-in failed because the authentication database could not be queried.", route: "/api/auth/callback/credentials", statusCode: 503, metadata: { errorType: error instanceof Error ? error.name : "UnknownError" } })
            // Сообщаем, что сервис входа недоступен
            throw new Error("Administrator authentication service is unavailable.")
          }
        },
      }),
    ],
    // Обработчики, которые дополняют токен и сессию
    callbacks: {
      // Вызывается при создании и обновлении токена
      async jwt({ token, user }) {
        // При входе сохраняем идентификатор администратора и версию сессии в токен
        const now = Math.floor(Date.now() / 1000)
        if (user) {
          token.adminId = user.id
          token.sessionVersion = user.sessionVersion ?? 1
          token.loginExpiresAt = now + lifetime
        } else {
          token.loginExpiresAt ??= token.exp
          if (!token.adminId || !token.loginExpiresAt || token.loginExpiresAt <= now) return null
          if (isDatabaseConfigured()) {
            try {
              const admin = await prisma.admin.findUnique({
                where: { id: String(token.adminId) },
                select: { sessionVersion: true, email: true, name: true },
              })
              if (!admin || admin.sessionVersion !== (token.sessionVersion ?? 1)) return null
              token.email = admin.email
              token.name = admin.name
            } catch {
              return null
            }
          }
        }
        // Возвращаем токен
        return token
      },
      // Вызывается при чтении сессии
      session({ session, token }) {
        // Если в токене есть идентификатор администратора
        if (session.user && token.adminId) {
          // Передаём идентификатор в сессию
          session.user.id = String(token.adminId)
          // Назначаем роль
          session.user.role = "ADMIN"
        }
        // Возвращаем сессию
        return { ...session, expires: token.loginExpiresAt ? new Date(token.loginExpiresAt * 1000).toISOString() : session.expires }
      },
    },
  }
})
