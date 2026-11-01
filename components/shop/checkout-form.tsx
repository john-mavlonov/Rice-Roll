"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { AlertCircle, CheckCircle2, LoaderCircle, MapPin, Store } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AddressAutocomplete } from "@/components/shop/address-autocomplete"
import { useCart } from "@/components/shop/cart-context"
import { formatPrice, fromCents } from "@/lib/format"
import type { RestaurantStatus } from "@/lib/schedule"
import type { PublicDeliverySettings } from "@/lib/storefront"

type DeliveryEstimate = { databaseReady: boolean; configured: boolean; distanceKm?: number; outOfZone?: boolean; radiusKm?: number; extraKm?: number; deliveryFee?: string; error?: string }
type OrderResult = { orderNumber?: string; total?: string; error?: string; outOfZone?: boolean }
const fetcher = async (url: string): Promise<DeliveryEstimate> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<DeliveryEstimate>
}

export function CheckoutForm({ status, delivery, geocoderConfigured }: { status: RestaurantStatus; delivery: PublicDeliverySettings; geocoderConfigured: boolean }) {
  const router = useRouter()
  const { items, subtotalCents, clearCart, isHydrated } = useCart()
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">(delivery.deliveryEnabled && delivery.pickupEnabled ? "DELIVERY" : delivery.pickupEnabled ? "PICKUP" : "DELIVERY")
  const [paymentMethod, setPaymentMethod] = useState<"TRANSFER" | "CASH">("TRANSFER")
  const [customerName, setCustomerName] = useState("")
  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [comment, setComment] = useState("")
  const [debouncedAddress, setDebouncedAddress] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const idempotencyKey = useRef("")

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedAddress(address.trim()), 450)
    return () => window.clearTimeout(timeout)
  }, [address])

  const estimateKey = fulfillment === "DELIVERY" && debouncedAddress.length >= 6 && geocoderConfigured
    ? `/api/delivery/estimate?address=${encodeURIComponent(debouncedAddress)}`
    : null
  const { data: estimate, isLoading: estimateLoading } = useSWR<DeliveryEstimate>(estimateKey, fetcher)
  const subtotal = fromCents(subtotalCents)
  const verifiedEstimate = estimate?.configured && typeof estimate.distanceKm === "number" ? estimate : null
  const deliveryFeeCents = fulfillment === "DELIVERY" && verifiedEstimate?.deliveryFee ? Math.round(Number(verifiedEstimate.deliveryFee) * 100) : 0
  const totalCents = subtotalCents + deliveryFeeCents
  const minimumCents = Math.round(Number(delivery.minimumOrder) * 100)
  const canDeliver = delivery.deliveryEnabled
  const canPickup = delivery.pickupEnabled
  const minimumNotMet = fulfillment === "DELIVERY" && subtotalCents < minimumCents
  const validCart = useMemo(() => items.length > 0 && items.every((item) => item.productId && Number.isInteger(item.quantity) && item.quantity > 0), [items])

  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    if (!isHydrated || !items.length) {
      setError("Добавьте блюда в корзину перед оформлением")
      return
    }
    if (!status.isOpen) {
      setError(status.label)
      return
    }
    if (minimumNotMet) {
      setError(`Минимальная сумма доставки — ${formatPrice(delivery.minimumOrder)}`)
      return
    }
    if (fulfillment === "DELIVERY" && !canDeliver) {
      setError("Доставка временно отключена. Выберите самовывоз или свяжитесь с магазином.")
      return
    }

    const formValues = new FormData(event.currentTarget)
    const website = String(formValues.get("website") ?? "")
    setPending(true)
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID()
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          customerName,
          phone,
          fulfillment,
          paymentMethod: fulfillment === "DELIVERY" ? "TRANSFER" : paymentMethod,
          address: fulfillment === "DELIVERY" ? address : "",
          comment,
          website,
          items: items.map(({ productId, quantity }) => ({ productId, quantity })),
        }),
      })
      const result = await response.json() as OrderResult
      if (!response.ok || !result.orderNumber) {
        setError(result.error || "Не удалось оформить заказ. Проверьте данные и попробуйте ещё раз.")
        return
      }

      try {
        const historyKey = "nami-order-history-v1"
        const existing = JSON.parse(window.localStorage.getItem(historyKey) ?? "[]") as Array<{ orderNumber?: string }>
        const historyRecord = {
          orderNumber: result.orderNumber,
          createdAt: new Date().toISOString(),
          fulfillment,
          total: result.total ?? fromCents(totalCents),
          items: items.map((item) => ({ productId: item.productId, name: item.name, imageUrl: item.imageUrl, imageAlt: item.imageAlt, quantity: item.quantity, price: item.price })),
        }
        window.localStorage.setItem(historyKey, JSON.stringify([historyRecord, ...existing.filter((record) => record.orderNumber !== result.orderNumber)].slice(0, 30)))
      } catch {
        toast.warning("Заказ оформлен, но историю не удалось сохранить на этом устройстве")
      }
      clearCart()
      router.push(`/checkout/success/${encodeURIComponent(result.orderNumber)}`)
    } catch {
      setError("Не удалось связаться с сервером. Проверьте соединение и повторите попытку.")
    } finally {
      setPending(false)
    }
  }

  if (!isHydrated) return <div className="flex min-h-52 items-center justify-center text-muted-foreground"><LoaderCircle className="animate-spin" aria-label="Загружаем корзину" /></div>
  if (!items.length) return <div className="rounded-3xl border border-dashed border-border px-6 py-12 text-center"><h2 className="font-display text-2xl">Корзина пуста</h2><p className="mt-2 text-sm text-muted-foreground">Выберите блюда из меню, и мы подготовим заказ.</p><Button nativeButton={false} render={<a href="/catalog" />} className="mt-5 rounded-full">Перейти в меню</Button></div>

  return (
    <form onSubmit={submitOrder} className="grid gap-8 lg:grid-cols-[1fr_390px] lg:items-start">
      <div className="space-y-6">
        {!status.isOpen && <Alert><AlertCircle aria-hidden="true" /><AlertTitle>Сейчас заказы не принимаются</AlertTitle><AlertDescription>{status.label}{status.nextOpening ? ` · ${status.nextOpening}` : ""}</AlertDescription></Alert>}
        <section className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground">01</span><div><h2 className="font-display text-2xl">Как получить заказ</h2><p className="mt-1 text-xs text-muted-foreground">Выберите удобный вариант</p></div></div>
          <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Способ получения</legend>
            <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${fulfillment === "DELIVERY" ? "border-primary bg-primary/5" : "border-border"} ${!canDeliver ? "cursor-not-allowed opacity-55" : ""}`}>
              <input type="radio" name="fulfillment" value="DELIVERY" checked={fulfillment === "DELIVERY"} disabled={!canDeliver} onChange={() => { setFulfillment("DELIVERY"); setPaymentMethod("TRANSFER") }} className="mt-1 accent-[var(--store-primary)]" />
              <span><span className="flex items-center gap-2 text-sm font-semibold"><MapPin aria-hidden="true" />Доставка</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{canDeliver ? `Бесплатно в радиусе ${delivery.radiusKm} км${Number(delivery.extraKmFee) > 0 ? ` · далее ${formatPrice(delivery.extraKmFee)} за км` : ""}` : "Сервис доставки настраивается"}</span></span>
            </label>
            <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${fulfillment === "PICKUP" ? "border-primary bg-primary/5" : "border-border"} ${!canPickup ? "cursor-not-allowed opacity-55" : ""}`}>
              <input type="radio" name="fulfillment" value="PICKUP" checked={fulfillment === "PICKUP"} disabled={!canPickup} onChange={() => setFulfillment("PICKUP")} className="mt-1 accent-[var(--store-primary)]" />
              <span><span className="flex items-center gap-2 text-sm font-semibold"><Store aria-hidden="true" />Самовывоз</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Без платы за доставку</span></span>
            </label>
          </fieldset>
          {fulfillment === "DELIVERY" && (
            <div className="mt-5">
              <Label htmlFor="address">Адрес доставки</Label>
              <div className="mt-2"><AddressAutocomplete id="address" value={address} onChange={setAddress} /></div>
              <p className="mt-2 text-[11px] text-muted-foreground">Выберите вариант из подсказок — расстояние рассчитается по адресу ресторана.</p>
              {estimateLoading && <p className="mt-2 text-xs text-muted-foreground">Проверяем расстояние…</p>}
              {estimate?.configured && typeof estimate.distanceKm === "number" && (
                <Alert className={`mt-3 ${estimate.outOfZone ? "border-store-accent/50 bg-store-accent/10" : "border-primary/25 bg-secondary/40"}`}>
                  {estimate.outOfZone ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                  <AlertTitle>{estimate.outOfZone ? "Адрес за пределами бесплатной зоны" : "Адрес в зоне доставки — бесплатно"}</AlertTitle>
                  <AlertDescription>{estimate.distanceKm.toFixed(1)} км от ресторана{estimate.outOfZone ? ` · сверх радиуса ${estimate.radiusKm} км: ${estimate.extraKm?.toFixed(1)} км, доставка ${formatPrice(estimate.deliveryFee ?? "0")}.` : ` · радиус ${estimate.radiusKm} км`}</AlertDescription>
                </Alert>
              )}
              {(!geocoderConfigured || estimate?.configured === false) && (
                <Alert className="mt-3 border-accent/40 bg-accent/10">
                  <AlertCircle aria-hidden="true" />
                  <AlertTitle>Адрес проверим вручную</AlertTitle>
                  <AlertDescription>{estimate?.error ?? "Автоматическая проверка сейчас недоступна. Заказ можно оформить, менеджер уточнит доставку."}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </section>

        <section className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground">02</span><div><h2 className="font-display text-2xl">Контактные данные</h2><p className="mt-1 text-xs text-muted-foreground">Чтобы подтвердить детали заказа</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="customerName">Ваше имя</Label><Input id="customerName" autoComplete="name" required minLength={2} maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="mt-2" placeholder="Например, Анна" /></div>
            <div className="sm:col-span-2"><Label htmlFor="phone">Телефон</Label><Input id="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-2" placeholder="+7 900 000-00-00" /></div>
            <div className="sm:col-span-2"><Label htmlFor="comment">Комментарий к заказу <span className="font-normal text-muted-foreground">(необязательно)</span></Label><Textarea id="comment" maxLength={600} value={comment} onChange={(event) => setComment(event.target.value)} className="mt-2 min-h-24" placeholder="Домофон, пожелания или аллергии" /></div>
          </div>
          <div className="absolute -left-[10000px] top-auto size-px overflow-hidden" aria-hidden="true"><label htmlFor="website">Не заполняйте это поле</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
        </section>

        <section className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground">03</span><div><h2 className="font-display text-2xl">Оплата</h2><p className="mt-1 text-xs text-muted-foreground">Без онлайн-эквайринга</p></div></div>
          {fulfillment === "DELIVERY" ? <div className="rounded-2xl bg-secondary/20 p-4"><p className="text-sm font-semibold">Перевод на карту или по QR</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Реквизиты появятся на следующем шаге. Сначала проверим ваш заказ.</p></div> : (
            <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Способ оплаты</legend>
              <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${paymentMethod === "TRANSFER" ? "border-primary bg-primary/5" : "border-border"}`}><input type="radio" name="paymentMethod" value="TRANSFER" checked={paymentMethod === "TRANSFER"} onChange={() => setPaymentMethod("TRANSFER")} className="mt-1 accent-[var(--store-primary)]" /><span><span className="block text-sm font-semibold">Перевод</span><span className="mt-1 block text-xs text-muted-foreground">Реквизиты после заказа</span></span></label>
              <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${paymentMethod === "CASH" ? "border-primary bg-primary/5" : "border-border"}`}><input type="radio" name="paymentMethod" value="CASH" checked={paymentMethod === "CASH"} onChange={() => setPaymentMethod("CASH")} className="mt-1 accent-[var(--store-primary)]" /><span><span className="block text-sm font-semibold">Наличные</span><span className="mt-1 block text-xs text-muted-foreground">При получении в ресторане</span></span></label>
            </fieldset>
          )}
        </section>
        {error && <Alert variant="destructive"><AlertCircle aria-hidden="true" /><AlertTitle>Не удалось оформить заказ</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
      </div>

      <aside className="sticky top-6 rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-6">
        <h2 className="font-display text-2xl">Ваш заказ</h2>
        <ul className="mt-5 max-h-72 space-y-3 overflow-auto pr-1">
          {items.map((item) => <li key={item.productId} className="flex justify-between gap-3 text-sm"><span className="min-w-0"><span className="block truncate font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{item.quantity} × {formatPrice(item.price)}</span></span><span className="shrink-0 tabular-nums">{formatPrice(Number(item.price) * item.quantity)}</span></li>)}
        </ul>
        <div className="mt-5 space-y-3 border-t border-border/70 pt-4 text-sm"><div className="flex justify-between gap-3"><span className="text-muted-foreground">Блюда</span><span className="tabular-nums">{formatPrice(subtotal)}</span></div><div className="flex justify-between gap-3"><span className="text-muted-foreground">Доставка</span><span className="tabular-nums">{fulfillment === "PICKUP" ? "Бесплатно" : verifiedEstimate ? (deliveryFeeCents === 0 ? "Бесплатно" : formatPrice(verifiedEstimate.deliveryFee ?? "0")) : "Рассчитаем по адресу"}</span></div>{fulfillment === "DELIVERY" && <p className="text-[11px] leading-5 text-muted-foreground">Минимальный заказ для доставки — {formatPrice(delivery.minimumOrder)}. В радиусе {delivery.radiusKm} км доставка бесплатная{Number(delivery.extraKmFee) > 0 ? `, за каждый дополнительный километр — ${formatPrice(delivery.extraKmFee)}` : ""}.</p>}</div>
        {minimumNotMet && <p className="mt-3 text-xs font-medium text-foreground">Добавьте ещё на {formatPrice(fromCents(minimumCents - subtotalCents))}</p>}
        <div className="mt-5 flex items-end justify-between border-t border-border/70 pt-4"><span className="text-sm font-medium">Итого</span><span className="font-display text-3xl font-semibold tabular-nums">{formatPrice(fromCents(totalCents))}</span></div>
        <Button type="submit" disabled={pending || !status.isOpen || !validCart || minimumNotMet || (fulfillment === "DELIVERY" && !canDeliver)} className="mt-5 h-12 w-full rounded-full">
          {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : null}{pending ? "Оформляем…" : "Подтвердить заказ"}
        </Button>
        <p className="mt-3 text-center text-[10px] leading-4 text-muted-foreground">Нажимая кнопку, вы соглашаетесь на обработку данных для выполнения заказа.</p>
      </aside>
    </form>
  )
}
