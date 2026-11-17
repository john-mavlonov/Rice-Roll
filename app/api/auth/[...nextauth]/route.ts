// Обработчики авторизации, созданные в файле auth.ts
import { handlers } from "@/auth"

// Подключаем GET и POST-запросы Auth.js (вход, выход, сессия)
export const { GET, POST } = handlers
