// Библиотека авторизации Auth.js (NextAuth)
import NextAuth from "next-auth"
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

// Создаём настройки авторизации и экспортируем её функции
export const { handlers, auth, signIn, signOut } = NextAuth({
  // Секрет для подписи сессий (из переменной AUTH_SECRET)
  secret: process.env.AUTH_SECRET,
  // Доверяем заголовкам хоста (нужно за прокси Nginx)
  trustHost: true,
  // Настройки сессии
  session: {
    // Сессия хранится в подписанном токене JWT, а не в базе
    strategy: "jwt",
    // Срок жизни сессии — 12 часов
    maxAge: 60 * 60 * 12,
  },
  // Свои страницы
  pages: {
    // Страница входа в админку
    signIn: "/admin/login",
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
            where: { email: parsed.data.email.toLowerCase() },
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
    jwt({ token, user }) {
      // При входе сохраняем идентификатор администратора в токен
      if (user) token.adminId = user.id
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
      return session
    },
  },
})
