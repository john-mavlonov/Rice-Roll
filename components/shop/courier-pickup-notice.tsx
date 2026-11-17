"use client"

import { AlertCircle, Copy } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { getTwoGisSearchUrl } from "@/lib/map-links"
import { cn } from "@/lib/utils"

export function CourierPickupNotice({ restaurantAddress, className, distance }: { restaurantAddress: string; className?: string; distance?: string }) {
  const address = restaurantAddress.trim()

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address)
      toast.success("Адрес ресторана скопирован")
    } catch {
      toast.error("Не удалось скопировать адрес. Выделите его и скопируйте вручную.")
    }
  }

  return (
    <Alert className={cn("border-store-accent/50 bg-store-accent/10 text-foreground", className)}>
      <AlertCircle aria-hidden="true" />
      <AlertTitle>Доставка вне зоны обслуживания</AlertTitle>
      <AlertDescription>
        <p>{distance || "Ваш адрес находится за пределами нашей зоны доставки."} Закажите курьера самостоятельно, чтобы забрать заказ из ресторана. Стоимость курьера не входит в сумму заказа.</p>
        {address ? (
          <div className="flex min-w-0 flex-col items-start gap-2">
            <p>Адрес ресторана: <a href={getTwoGisSearchUrl(address)} target="_blank" rel="noopener noreferrer" className="select-text break-words font-medium underline underline-offset-4">{address}</a></p>
            <Button type="button" variant="outline" size="sm" onClick={copyAddress}><Copy data-icon="inline-start" aria-hidden="true" />Скопировать адрес</Button>
          </div>
        ) : <p>Уточните адрес для курьера у ресторана.</p>}
      </AlertDescription>
    </Alert>
  )
}
