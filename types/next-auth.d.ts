// Базовый тип сессии из библиотеки Auth.js
import type { DefaultSession } from "next-auth"


// Расширяем типы модуля next-auth
declare module "next-auth" {
  // Сессия пользователя
  interface Session {
    // Данные пользователя в сессии
    user: {
      // Идентификатор администратора
      id: string
      // Единственная роль в проекте — администратор
      role: "ADMIN"
      // Добавляем стандартные поля (имя, email)
    } & DefaultSession["user"]
  }

  // Пользователь, которого возвращает проверка пароля
  interface User {
    // Роль администратора
    role?: "ADMIN"
  }
}

// Расширяем типы JWT-токена
declare module "next-auth/jwt" {
  // Содержимое токена
  interface JWT {
    // Идентификатор администратора в токене
    loginExpiresAt?: number
    adminId?: string
  }
}
