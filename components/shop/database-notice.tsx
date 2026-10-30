import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Database } from "lucide-react"

export function DatabaseNotice({ compact = false }: { compact?: boolean }) {
  return (
    <Alert className="border-accent/30 bg-accent/5">
      <Database aria-hidden="true" />
      <AlertTitle>Каталог появится после подключения PostgreSQL</AlertTitle>
      <AlertDescription>
        {compact
          ? "Подключите базу данных и выполните миграцию и seed, чтобы включить меню и оформление заказов."
          : "Витрина работает в безопасном режиме настройки: товары и заказы не подменяются демо-данными. Добавьте DATABASE_URL, примените Prisma-миграции и запустите seed — инструкция находится в README."}
      </AlertDescription>
    </Alert>
  )
}
