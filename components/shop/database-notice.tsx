// Блок-сообщение
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
// Иконка базы данных
import { Database } from "lucide-react"

// Уведомление для витрины, когда база данных ещё не подключена; compact — короткий вариант текста
export function DatabaseNotice({ compact = false }: { compact?: boolean }) {
  return (
    <Alert className="border-accent/30 bg-accent/5">
      <Database aria-hidden="true" />
      <AlertTitle>Меню скоро появится</AlertTitle>
      <AlertDescription>
        {compact
          ? "Подключите базу данных и выполните миграцию и seed, чтобы включить меню и оформление заказов."
          : "Витрина работает в безопасном режиме настройки: товары и заказы не подменяются демо-данными. Добавьте DATABASE_URL, примените Prisma-миграции и запустите seed — инструкция находится в README."}
      </AlertDescription>
    </Alert>
  )
}
