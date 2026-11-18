// Импортируем функцию auth, которая читает текущую сессию из cookie Auth.js
import { auth } from "@/auth"
// Импортируем запись событий в журнал приложения (таблица логов в админке)
import { logAppEvent } from "@/lib/app-logger"

// Проверка прав: вызывается в начале каждого защищённого серверного действия админки
export async function requireAdmin() {
  // Получаем сессию текущего пользователя (или null, если он не вошёл)
  const session = await auth()
  // Если нет сессии, нет id пользователя или роль не ADMIN — доступ запрещён
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    // Записываем попытку несанкционированного доступа в журнал с уровнем WARN
    await logAppEvent({ level: "WARN", category: "auth", event: "admin.access_denied", message: "Protected admin operation rejected a request without an administrator session.", route: "admin.protected", statusCode: 401 })
    // Прерываем выполнение: вызывающий код получит ошибку UNAUTHORIZED
    throw new Error("UNAUTHORIZED")
  }
  // Возвращаем данные администратора для дальнейшего использования
  return session.user
}
