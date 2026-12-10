// Компонент интерактивный: работает в браузере
"use client"

// Хуки React и тип события формы
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
// Хук навигации
import { useRouter } from "next/navigation"
// SWR: запрос данных с кэшем
import useSWR from "swr"
// Иконки: ошибка, успех, загрузка, календарь, метка, магазин
import { AlertCircle, CalendarDays, CheckCircle2, LoaderCircle, MapPin, Store } from "lucide-react"
// Всплывающие уведомления
import { toast } from "sonner"
// Блок-сообщение
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Многострочное поле
import { Textarea } from "@/components/ui/textarea"
// Поле адреса с подсказками
import { AddressAutocomplete } from "@/components/shop/address-autocomplete"
// Корзина
import { useCart } from "@/components/shop/cart-context"
// Форматирование цен и перевод рублей в копейки и обратно
import { formatPrice, fromCents } from "@/lib/format"
// Проверка доступных интервалов предзаказа
import { getPreorderTimesAfterLeadTime } from "@/lib/schedule"
import { PickupExclusionNote } from "./pickup-exclusion-note"
import { priceCart } from "@/lib/delivery"
// Колесо выбора даты и времени
import { PreorderWheelPicker } from "@/components/shop/preorder-wheel-picker"
// Тип статуса «открыто/закрыто»
import type { RestaurantStatus } from "@/lib/schedule"
// Тип настроек доставки
import type { PublicDeliverySettings, PublicWorkingHours } from "@/lib/storefront"
import { getTwoGisSearchUrl } from "@/lib/map-links"

// Ответ сервера с расчётом доставки
 type DeliveryEstimate = { databaseReady: boolean; configured: boolean; distanceKm?: number; outOfZone?: boolean; radiusKm?: number; freeDeliveryByThreshold?: boolean; remainingToFree?: string; minimumDeliveryOrder?: string; belowMinimumDeliveryOrder?: boolean; remainingToMinimum?: string; deliveryFee?: string; error?: string }

// Ответ сервера на создание заказа
type OrderResult = { orderNumber?: string; total?: string; error?: string; outOfZone?: boolean; scheduledFor?: string | null }
type SavedCustomerProfile = { customerName?: string; phone?: string; address?: string; comment?: string; fulfillment?: "DELIVERY" | "PICKUP" }
// Загрузчик расчёта доставки для SWR
const fetcher = async (url: string): Promise<DeliveryEstimate> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<DeliveryEstimate>
}

function createIdempotencyKey() {
  const cryptoApi = globalThis.crypto
  if (typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID()

  // randomUUID is restricted to secure contexts; getRandomValues also works on HTTP origins.
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// Находит ближайший доступный слот с учётом минимального времени подготовки.
function findFirstPreorderSlot(
  minDate: string,
  maxDate: string,
  schedule: PublicWorkingHours[],
  intervalMinutes: number,
  timeZone: string,
  now: Date,
  minimumLeadTimeMinutes: number,
) {
  const cursor = new Date(`${minDate}T12:00:00.000Z`)
  const end = new Date(`${maxDate}T12:00:00.000Z`)

  while (cursor <= end) {
    const date = cursor.toISOString().slice(0, 10)
    const time = getPreorderTimesAfterLeadTime(date, schedule, intervalMinutes, timeZone, now, minimumLeadTimeMinutes)[0]
    if (time) return { date, time }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return { date: "", time: "" }
}

// Форма оформления заказа: способ получения, контакты, оплата и сводка
export function CheckoutForm({ status, delivery, restaurantAddress, geocoderConfigured, customerDataCookieEnabled, customerProfile, preordersEnabled, preorderIntervalMinutes, deliveryPreorderLeadMinutes, pickupPreorderLeadMinutes, timeZone, nowIso, workingHours, minPreorderDate, maxPreorderDate }: {
  status: RestaurantStatus
  delivery: PublicDeliverySettings
  restaurantAddress: string
  geocoderConfigured: boolean
  customerDataCookieEnabled: boolean
  customerProfile: SavedCustomerProfile | null
  preordersEnabled: boolean
  preorderIntervalMinutes: number
  deliveryPreorderLeadMinutes: number
  pickupPreorderLeadMinutes: number
  timeZone: string
  nowIso: string
  workingHours: PublicWorkingHours[]
  minPreorderDate: string
  maxPreorderDate: string
}) {
  const router = useRouter()
  const { items: storedItems, clearCart, isHydrated } = useCart()
  const key = storedItems.length ? "/api/checkout/prices?" + new URLSearchParams(storedItems.map(line => ["id", line.productId])) : null
  const { data: quote, mutate: refreshPrices, error: priceError } = useSWR<{ products: { id: string; price: string; excludeFromPickupDiscount: boolean }[]; percent: number }>(key, async (url: string) => {
    const response = await fetch(url, { cache: "no-store" })
    if (!response.ok) throw new Error("Не удалось обновить цены")
    return response.json()
  })
  const items = storedItems.map(line => {
    const product = quote?.products.find(product => product.id === line.productId)
    return { ...line, price: product?.price ?? line.price, excludeFromPickupDiscount: product?.excludeFromPickupDiscount ?? false }
  })
  const pricesReady = Boolean(quote && !priceError && quote.products.length === items.length)
  const percent = quote?.percent ?? 0
  const { subtotalCents, discountCents } = priceCart(items, percent)
  // За основу берём время сервера, чтобы локальные слоты совпадали с проверкой заказа.
  const preorderNow = useMemo(() => new Date(nowIso), [nowIso])
  // Берём сохранённый способ, только если соответствующий плагин всё ещё включён.
  const savedFulfillment = customerDataCookieEnabled ? customerProfile?.fulfillment : undefined
  const savedMethodAvailable = savedFulfillment === "DELIVERY" ? delivery.deliveryEnabled : savedFulfillment === "PICKUP" ? delivery.pickupEnabled : false
  const initialFulfillment = savedMethodAvailable ? savedFulfillment! : delivery.deliveryEnabled ? "DELIVERY" : "PICKUP"
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">(initialFulfillment)
  const preorderLeadTimeMinutes = fulfillment === "DELIVERY" ? deliveryPreorderLeadMinutes : pickupPreorderLeadMinutes
  const initialPreorderSelection = useMemo(
    () => findFirstPreorderSlot(minPreorderDate, maxPreorderDate, workingHours, preorderIntervalMinutes, timeZone, preorderNow, preorderLeadTimeMinutes),
    [minPreorderDate, maxPreorderDate, workingHours, preorderIntervalMinutes, timeZone, preorderNow, preorderLeadTimeMinutes],
  )
  // Способ оплаты: перевод или наличные
  const [paymentMethod, setPaymentMethod] = useState<"TRANSFER" | "CASH">("TRANSFER")
  // Предзаказ обязателен, когда магазин закрыт по расписанию
  const [isPreorder, setIsPreorder] = useState(preordersEnabled && !status.isOpen)
  const [scheduledDate, setScheduledDate] = useState(initialPreorderSelection.date)
  const [scheduledTime, setScheduledTime] = useState(initialPreorderSelection.time)
  const updatePreorderSelection = (nextFulfillment: "DELIVERY" | "PICKUP") => {
    const leadTime = nextFulfillment === "DELIVERY" ? deliveryPreorderLeadMinutes : pickupPreorderLeadMinutes
    const nextSelection = findFirstPreorderSlot(minPreorderDate, maxPreorderDate, workingHours, preorderIntervalMinutes, timeZone, preorderNow, leadTime)
    setScheduledDate(nextSelection.date)
    setScheduledTime(nextSelection.time)
  }
  const preorderRequired = preordersEnabled && !status.isOpen
  const preorderSelected = preorderRequired || isPreorder
  // Поля формы
  const [customerName, setCustomerName] = useState(customerProfile?.customerName ?? "")
  const [phone, setPhone] = useState(customerProfile?.phone ?? "")
  const [address, setAddress] = useState(customerProfile?.address ?? "")
  const [comment, setComment] = useState(customerProfile?.comment ?? "")
  // Адрес с задержкой: по нему считаем доставку, чтобы не слать запрос на каждую букву
  const [debouncedAddress, setDebouncedAddress] = useState("")
  // Идёт ли отправка заказа
  const [pending, setPending] = useState(false)
  // Текст ошибки отправки
  const [error, setError] = useState("")
  // Ключ идемпотентности: защищает от дубля заказа при повторной отправке
  const idempotencyKey = useRef("")
  const profileSaveQueue = useRef<Promise<void>>(Promise.resolve())

  const saveCustomerProfileField = (profile: SavedCustomerProfile) => {
    if (!customerDataCookieEnabled) return

    const save = async () => {
      await fetch("/api/customer-profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(profile),
        cache: "no-store",
      }).then(() => undefined).catch(() => undefined)
    }

    profileSaveQueue.current = profileSaveQueue.current.then(save, save)
  }

  // Debounce адреса: ждём 450 мс после последнего символа
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedAddress(address.trim()), 450)
    return () => window.clearTimeout(timeout)
  }, [address])

  // Оценка адреса учитывает текущую сумму корзины, но окончательный тариф сервер пересчитает по ценам из базы
  const estimateKey = fulfillment === "DELIVERY" && debouncedAddress.length >= 6 && geocoderConfigured
    ? `/api/delivery/estimate?address=${encodeURIComponent(debouncedAddress)}&subtotalCents=${subtotalCents}`
    : null
  const { data: estimate, isLoading: estimateLoading } = useSWR<DeliveryEstimate>(estimateKey, fetcher)
  // Стоимость блюд в рублях
  const subtotal = fromCents(subtotalCents)
  // Расчёт считается достоверным, только если сервер вернул расстояние
  const verifiedEstimate = estimate?.configured && typeof estimate.distanceKm === "number" ? estimate : null
  const deliveryOrderBelowMinimum = Boolean(fulfillment === "DELIVERY" && verifiedEstimate?.belowMinimumDeliveryOrder)
  const minimumCents = Math.round(Number(delivery.minimumOrder) * 100)
  const freeDeliveryThresholdMet = Boolean(verifiedEstimate && !verifiedEstimate.outOfZone && delivery.freeDeliveryThresholdEnabled && subtotalCents >= minimumCents)
  const remainingToFreeCents = verifiedEstimate && !verifiedEstimate.outOfZone && delivery.freeDeliveryThresholdEnabled ? Math.max(0, minimumCents - subtotalCents) : 0
  const estimatedDeliveryFee = Number(verifiedEstimate?.deliveryFee ?? "0")
  const deliveryFeeCents = fulfillment === "DELIVERY" && verifiedEstimate && Number.isFinite(estimatedDeliveryFee)
    ? Math.max(0, Math.round(estimatedDeliveryFee * 100))
    : 0
  // Скидка действует только для самовывоза и рассчитывается от суммы блюд
  const pickupDiscountCents = fulfillment === "PICKUP" ? discountCents : 0
  // Итого в копейках
  const totalCents = subtotalCents - pickupDiscountCents + deliveryFeeCents
  const canDeliver = delivery.deliveryEnabled
  const canPickup = delivery.pickupEnabled
  // Корзина корректна: есть позиции, у каждой есть id и целое положительное количество
  const validCart = useMemo(() => items.length > 0 && items.every((item) => item.productId && Number.isInteger(item.quantity) && item.quantity > 0), [items])

  // Отправка заказа на сервер
  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    // Отменяем перезагрузку страницы
    event.preventDefault()
    setError("")
    // Предварительные проверки на стороне браузера (сервер проверит всё повторно)
    if (!pricesReady) { setError("Проверьте доступность блюд и обновите цены."); return }
    if (!isHydrated || !items.length) {
      setError("Добавьте блюда в корзину перед оформлением")
      return
    }
    if (!status.isOpen && !preordersEnabled) {
      setError(status.label)
      return
    }
    if (preorderSelected && (!scheduledDate || !scheduledTime)) {
      setError("Выберите дату и время предзаказа")
      return
    }
    if (!canDeliver && !canPickup) {
      setError("Сейчас нет доступных способов получения заказа.")
      return
    }
    if (fulfillment === "DELIVERY" && !canDeliver) {
      setError("Доставка отключена. Обновите страницу и выберите доступный способ получения.")
      return
    }
    if (fulfillment === "PICKUP" && !canPickup) {
      setError("Самовывоз отключён. Обновите страницу и выберите доступный способ получения.")
      return
    }

    // Читаем скрытое поле-ловушку для ботов (honeypot)
    const formValues = new FormData(event.currentTarget)
    const website = String(formValues.get("website") ?? "")
    setPending(true)
    try {
      // Один ключ на попытку оформления; при повторном нажатии он тот же
      if (!idempotencyKey.current) idempotencyKey.current = createIdempotencyKey()
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          expectedSubtotalCents: subtotalCents, expectedDiscountCents: pickupDiscountCents,
          customerName,
          phone,
          fulfillment,
          // Для доставки оплата всегда переводом
          paymentMethod: fulfillment === "DELIVERY" ? "TRANSFER" : paymentMethod,
          // Для самовывоза адрес не нужен
          address: fulfillment === "DELIVERY" ? address : "",
          comment,
          customerProfile: customerDataCookieEnabled ? { customerName, phone, address, comment, fulfillment } : undefined,
          website,
          scheduledDate: preorderSelected ? scheduledDate : "",
          scheduledTime: preorderSelected ? scheduledTime : "",
          // Цены не отправляем: сервер возьмёт их из базы
          items: items.map(({ productId, quantity }) => ({ productId, quantity })),
        }),
      })
      const result = await response.json() as OrderResult
      // Сервер отказал или не вернул номер заказа
      if (!response.ok || !result.orderNumber) {
        if (response.status === 409) await refreshPrices()
        setError(result.error || "Не удалось оформить заказ. Проверьте данные и попробуйте ещё раз.")
        return
      }

      // Сохраняем заказ в историю на этом устройстве (до 30 последних)
      try {
        const historyKey = "nami-order-history-v1"
        const existing = JSON.parse(window.localStorage.getItem(historyKey) ?? "[]") as Array<{ orderNumber?: string }>
        const historyRecord = {
          orderNumber: result.orderNumber,
          createdAt: new Date().toISOString(),
          fulfillment,
          scheduledFor: result.scheduledFor ?? null,
          total: result.total ?? fromCents(totalCents),
          items: items.map((item) => ({ productId: item.productId, name: item.name, imageUrl: item.imageUrl, imageAlt: item.imageAlt, quantity: item.quantity, price: item.price })),
        }
        // Новая запись идёт первой; дубль с тем же номером убираем
        window.localStorage.setItem(historyKey, JSON.stringify([historyRecord, ...existing.filter((record) => record.orderNumber !== result.orderNumber)].slice(0, 30)))
      } catch {
        toast.warning("Заказ оформлен, но историю не удалось сохранить на этом устройстве")
      }
      // Заказ принят: очищаем корзину и открываем страницу успеха
      clearCart()
      router.push(`/checkout/success/${encodeURIComponent(result.orderNumber)}`)
    } catch {
      // Сеть недоступна
      setError("Не удалось связаться с сервером. Проверьте соединение и повторите попытку.")
    } finally {
      setPending(false)
    }
  }

  // Пока корзина не загрузилась — индикатор
  if (!isHydrated) return <div className="flex min-h-52 items-center justify-center text-muted-foreground"><LoaderCircle className="animate-spin" aria-label="Загружаем корзину" /></div>
  // Корзина пуста — предлагаем перейти в меню
  if (!items.length) return <div className="rounded-3xl border border-dashed border-border px-6 py-12 text-center"><h2 className="font-display text-2xl">Корзина пуста</h2><p className="mt-2 text-sm text-muted-foreground">Выберите блюда из меню, и мы подготовим заказ.</p><Button nativeButton={false} render={<a href="/catalog" />} className="mt-5 rounded-full">Перейти в меню</Button></div>

  return (
    // Две колонки: слева форма, справа сводка заказа
    <form onSubmit={submitOrder} className="grid gap-8 lg:grid-cols-[1fr_390px] lg:items-start">
      <div className="space-y-6">
        {/* Предупреждение, если ресторан сейчас закрыт */}
        {!status.isOpen && <Alert><AlertCircle aria-hidden="true" /><AlertTitle>{preordersEnabled ? "Ресторан сейчас закрыт" : "Сейчас заказы не принимаются"}</AlertTitle><AlertDescription>{preordersEnabled ? "Можно оформить предзаказ на дату и время в рабочем графике." : status.label}{!preordersEnabled && status.nextOpening ? ` · ${status.nextOpening}` : ""}</AlertDescription></Alert>}
        {/* Шаг 1: способ получения */}
        <section className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground">01</span><div><h2 className="font-display text-2xl">Как получить заказ</h2><p className="mt-1 text-xs text-muted-foreground">Выберите удобный вариант</p></div></div>
          <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Способ получения</legend>
            {canDeliver && (
              <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${fulfillment === "DELIVERY" ? "border-primary bg-primary/5" : "border-border"}`}>
                <input type="radio" name="fulfillment" value="DELIVERY" checked={fulfillment === "DELIVERY"} onChange={() => { setFulfillment("DELIVERY"); setPaymentMethod("TRANSFER"); updatePreorderSelection("DELIVERY"); saveCustomerProfileField({ fulfillment: "DELIVERY" }) }} className="mt-1 accent-[var(--store-primary)]" />
                <span><span className="flex items-center gap-2 text-sm font-semibold"><MapPin aria-hidden="true" />Доставка</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">В пределах {delivery.radiusKm} км · {formatPrice(delivery.deliveryFee)}; вне зоны — курьер за ваш счёт</span></span>
              </label>
            )}
            {canPickup && (
              <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${fulfillment === "PICKUP" ? "border-primary bg-primary/5" : "border-border"}`}>
                <input type="radio" name="fulfillment" value="PICKUP" checked={fulfillment === "PICKUP"} onChange={() => { setFulfillment("PICKUP"); updatePreorderSelection("PICKUP"); saveCustomerProfileField({ fulfillment: "PICKUP" }) }} className="mt-1 accent-[var(--store-primary)]" />
                <span><span className="flex items-center gap-2 text-sm font-semibold"><Store aria-hidden="true" />Самовывоз</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{percent > 0 ? `Скидка ${percent}% при самовывозе · без платы за доставку` : "Получение в ресторане без платы за доставку"}</span></span>
              </label>
            )}
            {!canDeliver && !canPickup && <Alert className="sm:col-span-2"><AlertCircle aria-hidden="true" /><AlertTitle>Способы получения временно недоступны</AlertTitle><AlertDescription>Владелец магазина ещё не включил доставку или самовывоз.</AlertDescription></Alert>}
          </fieldset>
          {fulfillment === "PICKUP" && restaurantAddress && (
            <p className="mt-5 text-sm leading-6 text-muted-foreground">Самовывоз: <a href={getTwoGisSearchUrl(restaurantAddress)} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">{restaurantAddress}</a></p>
          )}
          {/* Блок адреса показываем только для доставки */}
          {fulfillment === "DELIVERY" && (
            <div className="mt-5">
              <Label htmlFor="address">Адрес доставки</Label>
              <div className="mt-2"><AddressAutocomplete id="address" value={address} onChange={setAddress} onBlur={(value) => saveCustomerProfileField({ address: value })} /></div>
              <p className="mt-2 text-[11px] text-muted-foreground">Адрес проверяется по радиусу доставки. Вне зоны вы сами заказываете курьера на адрес ресторана.</p>
              {estimateLoading && <p className="mt-2 text-xs text-muted-foreground">Проверяем расстояние…</p>}
              {estimate?.configured && typeof estimate.distanceKm === "number" && (
                <Alert className={`mt-3 ${estimate.outOfZone ? "border-store-accent/50 bg-store-accent/10" : "border-primary/25 bg-secondary/40"}`}>
                  {estimate.outOfZone ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                  <AlertTitle>{estimate.belowMinimumDeliveryOrder ? "Минимальная сумма заказа не достигнута" : estimate.outOfZone ? "Адрес вне зоны доставки" : freeDeliveryThresholdMet ? "Бесплатная доставка от суммы" : deliveryFeeCents > 0 ? "Фиксированная стоимость в зоне" : "Доставка в зоне бесплатная"}</AlertTitle>
                  <AlertDescription>
                    {estimate.belowMinimumDeliveryOrder ? (
                      <>Минимальная сумма для доставки в зоне — {formatPrice(estimate.minimumDeliveryOrder ?? delivery.minimumDeliveryOrder)}. Добавьте в заказ товаров ещё на {formatPrice(estimate.remainingToMinimum ?? "0")} или выберите самовывоз.</>
                    ) : estimate.outOfZone ? (
                      <>Адрес находится в {estimate.distanceKm.toFixed(1)} км от ресторана, за пределами радиуса {estimate.radiusKm} км. Закажите курьера самостоятельно{restaurantAddress ? <> на адрес ресторана: <a href={getTwoGisSearchUrl(restaurantAddress)} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">{restaurantAddress}</a></> : "; адрес ресторана нужно уточнить у магазина"}. Стоимость курьера оплачивается отдельно.</>
                    ) : (
                      <>{estimate.distanceKm.toFixed(1)} км от ресторана · в радиусе {estimate.radiusKm} км{freeDeliveryThresholdMet ? " · бесплатная доставка по сумме заказа" : deliveryFeeCents > 0 ? ` · доставка ${formatPrice(estimate.deliveryFee ?? "0")}` : " · доставка бесплатная"}.</>
                    )}
                  </AlertDescription>
                </Alert>
              )}
              {(!geocoderConfigured || estimate?.configured === false) && (
                <Alert className="mt-3 border-accent/40 bg-accent/10">
                  <AlertCircle aria-hidden="true" />
                  <AlertTitle>Адрес проверим вручную</AlertTitle>
                  <AlertDescription>{estimate?.error ?? "Автоматическая проверка зоны недоступна. Сотрудник уточнит адрес при подтверждении заказа."}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
          {preordersEnabled && (canDeliver || canPickup) && (
            <fieldset className="mt-5 rounded-2xl border border-border/70 p-4 sm:p-5">
              <legend className="px-1 text-sm font-semibold">Время получения заказа</legend>
              {preorderRequired ? (
                <p className="text-xs leading-5 text-muted-foreground">Ресторан закрыт. Выбран ближайший доступный слот с учётом времени приготовления; нажмите кнопку, если хотите изменить дату или время.</p>
              ) : (
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-secondary/35 p-3 text-sm">
                  <input type="checkbox" checked={isPreorder} onChange={(event) => setIsPreorder(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--store-primary)]" />
                  <span><span className="flex items-center gap-2 font-medium"><CalendarDays className="size-4" aria-hidden="true" />Заказать к определённому времени</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Выберите дату и время. Без отметки заказ оформится на ближайшее время.</span></span>
                </label>
              )}
              {preorderSelected && (
                <div className="mt-4">
                  <PreorderWheelPicker
                    minDate={minPreorderDate}
                    maxDate={maxPreorderDate}
                    intervalMinutes={preorderIntervalMinutes}
                    minimumLeadTimeMinutes={preorderLeadTimeMinutes}
                    timeZone={timeZone}
                    nowIso={nowIso}
                    workingHours={workingHours}
                    selectedDate={scheduledDate}
                    selectedTime={scheduledTime}
                    onDateChange={setScheduledDate}
                    onTimeChange={setScheduledTime}
                  />
                </div>
              )}
            </fieldset>
          )}
        </section>

        {/* Шаг 2: контактные данные */}
        <section className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground">02</span><div><h2 className="font-display text-2xl">Контактные данные</h2><p className="mt-1 text-xs text-muted-foreground">Чтобы подтвердить детали заказа</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="customerName">Ваше имя</Label><Input id="customerName" autoComplete="name" required minLength={2} maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} onBlur={(event) => saveCustomerProfileField({ customerName: event.currentTarget.value })} className="mt-2" placeholder="Например, Анна" /></div>
            <div className="sm:col-span-2"><Label htmlFor="phone">Телефон</Label><Input id="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} onBlur={(event) => saveCustomerProfileField({ phone: event.currentTarget.value })} className="mt-2" placeholder="+7 900 000-00-00" /></div>
            <div className="sm:col-span-2"><Label htmlFor="comment">Комментарий к заказу <span className="font-normal text-muted-foreground">(необязательно)</span></Label><Textarea id="comment" maxLength={600} value={comment} onChange={(event) => setComment(event.target.value)} onBlur={(event) => saveCustomerProfileField({ comment: event.currentTarget.value })} className="mt-2 min-h-24" placeholder="Домофон, пожелания или аллергии" /></div>
          </div>
          {/* Скрытое поле-ловушка: люди его не видят, а боты заполняют; такие заказы сервер отклоняет */}
          <div className="absolute -left-[10000px] top-auto size-px overflow-hidden" aria-hidden="true"><label htmlFor="website">Не заполняйте это поле</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
        </section>

        {/* Шаг 3: оплата */}
        <section className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground">03</span><div><h2 className="font-display text-2xl">Оплата</h2><p className="mt-1 text-xs text-muted-foreground">Без онлайн-эквайринга</p></div></div>
          {/* Для доставки перевод показан как явно выбранный способ оплаты; для самовывоза доступны оба варианта. */}
          {fulfillment === "DELIVERY" ? (
            <div className="rounded-2xl border border-primary bg-primary/5 p-4 text-card-foreground">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <CheckCircle2 aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Перевод на карту или по QR</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">Единственный доступный способ оплаты для доставки.</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">Выбрано</span>
              </div>
              <p className="mt-3 border-t border-border/60 pt-3 text-xs leading-5 text-muted-foreground">Реквизиты появятся на следующем шаге. Сначала проверим ваш заказ.</p>
            </div>
          ) : (
            <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Способ оплаты</legend>
              <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${paymentMethod === "TRANSFER" ? "border-primary bg-primary/5" : "border-border"}`}><input type="radio" name="paymentMethod" value="TRANSFER" checked={paymentMethod === "TRANSFER"} onChange={() => setPaymentMethod("TRANSFER")} className="mt-1 accent-[var(--store-primary)]" /><span><span className="block text-sm font-semibold">Перевод</span><span className="mt-1 block text-xs text-muted-foreground">Реквизиты после заказа</span></span></label>
              <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${paymentMethod === "CASH" ? "border-primary bg-primary/5" : "border-border"}`}><input type="radio" name="paymentMethod" value="CASH" checked={paymentMethod === "CASH"} onChange={() => setPaymentMethod("CASH")} className="mt-1 accent-[var(--store-primary)]" /><span><span className="block text-sm font-semibold">Наличные</span><span className="mt-1 block text-xs text-muted-foreground">При получении в ресторане</span></span></label>
            </fieldset>
          )}
        </section>
        {/* Ошибка отправки заказа */}
        {error && <Alert variant="destructive"><AlertCircle aria-hidden="true" /><AlertTitle>Не удалось оформить заказ</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
      </div>

      {/* Правая колонка: сводка заказа; на широких экранах прилипает при прокрутке */}
      <aside className="sticky top-6 rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-6">
        <h2 className="font-display text-2xl">Ваш заказ</h2>
        {/* Список позиций корзины */}
        <ul className="mt-5 max-h-72 space-y-3 overflow-auto pr-1">
          {items.map(item => (
            <li key={item.productId} className="flex justify-between gap-3 text-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="min-w-0 truncate font-medium">{item.name}</span>
                  {fulfillment === "PICKUP" && canPickup && percent > 0 && item.excludeFromPickupDiscount && <PickupExclusionNote />}
                </div>
                <span className="text-xs text-muted-foreground">{item.quantity} × {formatPrice(item.price)}</span>
              </div>
              <span className="shrink-0 tabular-nums">{formatPrice(Number(item.price) * item.quantity)}</span>
            </li>
          ))}
        </ul>
        {/* Блюда и доставка */}
        <div className="mt-5 space-y-3 border-t border-border/70 pt-4 text-sm">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Блюда</span><span className="tabular-nums">{formatPrice(subtotal)}</span></div>
          {pickupDiscountCents > 0 && <div className="flex justify-between gap-3"><span className="text-muted-foreground">Скидка при самовывозе ({percent}%)</span><span className="tabular-nums">−{formatPrice(fromCents(pickupDiscountCents))}</span></div>}
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Доставка</span><span className="text-right tabular-nums">{fulfillment === "PICKUP" ? "Самовывоз" : verifiedEstimate?.outOfZone ? "Курьер оплачивается отдельно" : verifiedEstimate ? (deliveryFeeCents === 0 ? "Бесплатно" : formatPrice(verifiedEstimate.deliveryFee ?? "0")) : estimate?.configured === false || !geocoderConfigured ? "Уточним вручную" : "Рассчитаем по адресу"}</span></div>
          {fulfillment === "DELIVERY" && <p className="text-[11px] leading-5 text-muted-foreground">В пределах {delivery.radiusKm} км действует фиксированная стоимость {formatPrice(delivery.deliveryFee)}{Number(delivery.minimumDeliveryOrder) > 0 ? ` · минимальная сумма заказа ${formatPrice(delivery.minimumDeliveryOrder)}` : ""}{delivery.freeDeliveryThresholdEnabled ? ` · бесплатно от ${formatPrice(delivery.minimumOrder)}` : ""}. Вне зоны курьера заказываете и оплачиваете самостоятельно; его цена не входит в этот заказ.</p>}
          {fulfillment === "DELIVERY" && delivery.freeDeliveryThresholdEnabled && remainingToFreeCents > 0 && (
            <div className="rounded-xl border border-primary/15 bg-secondary/35 p-3 text-xs leading-relaxed">
              <p className="font-semibold">До бесплатной доставки в зоне осталось {formatPrice(fromCents(remainingToFreeCents))}</p>
              <p className="mt-1 text-muted-foreground">Добавьте блюда на эту сумму — фиксированная доставка в радиусе станет бесплатной.</p>
            </div>
          )}
        </div>
        {/* Итоговая сумма */}
        <div className="mt-5 flex items-end justify-between border-t border-border/70 pt-4"><span className="text-sm font-medium">Итого</span><span className="font-display text-3xl font-semibold tabular-nums">{formatPrice(fromCents(totalCents))}</span></div>
        {deliveryOrderBelowMinimum && <Alert variant="destructive" className="mt-4"><AlertCircle aria-hidden="true" /><AlertTitle>Сумма меньше минимальной</AlertTitle><AlertDescription>Добавьте в заказ товаров ещё на {formatPrice(verifiedEstimate?.remainingToMinimum ?? "0")} или выберите самовывоз.</AlertDescription></Alert>}
        {!pricesReady && items.length > 0 && <p role="status" className="text-sm text-muted-foreground">{priceError ? "Не удалось обновить цены." : quote ? "В корзине есть недоступные блюда." : "Обновляем цены…"}</p>}
        <Button type="submit" disabled={!pricesReady || pending || (!canDeliver && !canPickup) || (!status.isOpen && !preorderSelected) || (preorderSelected && (!scheduledDate || !scheduledTime)) || !validCart || (fulfillment === "DELIVERY" && !canDeliver) || (fulfillment === "PICKUP" && !canPickup) || deliveryOrderBelowMinimum} className="mt-5 h-12 w-full rounded-full">
          {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : null}{pending ? "Оформляем…" : "Подтвердить заказ"}
        </Button>
        <p className="mt-3 text-center text-[10px] leading-4 text-muted-foreground">Нажимая кнопку, вы соглашаетесь на обработку данных для выполнения заказа.</p>
      </aside>
    </form>
  )
}
