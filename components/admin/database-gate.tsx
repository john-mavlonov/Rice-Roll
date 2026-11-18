// Ссылки между страницами
import Link from "next/link"
// Блок-предупреждение
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

// Заглушка админки, когда база данных недоступна; данные не подменяются
export function AdminDatabaseGate({ adminPath }: { adminPath: string }) {
  return <main className="mx-auto flex min-h-dvh max-w-xl items-center px-5"><Alert><AlertTitle>База данных временно недоступна</AlertTitle><AlertDescription>Проверьте путь SQLite в DATABASE_URL и права доступа к файлу базы. Панель не загружает и не подменяет данные, пока соединение не восстановится. <Link href={`${adminPath}/login`} className="mt-3 inline-block underline">Вернуться ко входу</Link></AlertDescription></Alert></main>
}
