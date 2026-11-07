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
// Колесо выбора даты и времени
import { PreorderWheelPicker } from "@/components/shop/preorder-wheel-picker"
// Тип статуса «открыто/закрыто»
import type { RestaurantStatus } from "@/lib/schedule"
// Тип настроек доставки
import type { PublicDeliverySettings, PublicWorkingHours } from "@/lib/storefront"

// Ответ сервера с расчётом доставки
 type DeliveryEstimate = { databaseReady: boolean; configured: boolean; calculationMode?: string; distanceKm?: number; outOfZone?: boolean; radiusKm?: number; extraKm?: number; chargedKm?: number; freeDeliveryByThreshold?: boolean; freeDeliveryByZone?: boolean; remainingToFree?: string; providerFee?: string; storeSubsidy?: string; subsidyPercent?: number; deliveryFee?: string; eta?: string | null; error?: string }

// Ответ сервера на создание заказа
type OrderResult = { orderNumber?: string; total?: string; error?: string; outOfZone?: boolean; scheduledFor?: string | null }
type SavedCustomerProfile = { customerName?: string; phone?: string; address?: string; comment?: string }
// Загрузчик расчёта доставки для SWR
const fetcher = async (url: string): Promise<DeliveryEstimate> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<DeliveryEstimate>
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
export function CheckoutForm({ status, delivery, geocoderConfigured, customerDataCookieEnabled, customerProfile, preordersEnabled, preorderIntervalMinutes, deliveryPreorderLeadMinutes, pickupPreorderLeadMinutes, timeZone, nowIso, workingHours, minPreorderDate, maxPreorderDate }: {
  status: RestaurantStatus
  delivery: PublicDeliverySettings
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
  const { items, subtotalCents, clearCart, isHydrated } = useCart()
  // За основу берём время сервера, чтобы локальные слоты совпадали с проверкой заказа.
  const preorderNow = useMemo(() => new Date(nowIso), [nowIso])
  // Способ получения: по умолчанию доставка, если доступны оба варианта; иначе тот, что включён.
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">(delivery.deliveryEnabled && delivery.pickupEnabled ? "DELIVERY" : delivery.pickupEnabled ? "PICKUP" : "DELIVERY")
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
  const yandexGoDelivery = delivery.calculationMode === "YANDEX_GO"
  const minimumCents = Math.round(Number(delivery.minimumOrder) * 100)
  const freeDeliveryThresholdMet = !yandexGoDelivery && delivery.freeDeliveryThresholdEnabled && subtotalCents >= minimumCents
  const remainingToFreeCents = !yandexGoDelivery && delivery.freeDeliveryThresholdEnabled ? Math.max(0, minimumCents - subtotalCents) : 0
  const estimatedDeliveryFee = Number(verifiedEstimate?.deliveryFee ?? "0")
  const deliveryFeeCents = fulfillment === "DELIVERY" && verifiedEstimate && Number.isFinite(estimatedDeliveryFee)
    ? Math.max(0, Math.round(estimatedDeliveryFee * 100))
    : 0
  // Итого в копейках
  const totalCents = subtotalCents + deliveryFeeCents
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
    if (fulfillment === "DELIVERY" && !canDeliver) {
      setError("Доставка временно отключена. Выберите самовывоз или свяжитесь с магазином.")
      return
    }
    if (fulfillment === "DELIVERY" && yandexGoDelivery && (!verifiedEstimate || estimateLoading)) {
      setError("Сначала дождитесь расчёта цены Яндекс Go по адресу доставки.")
      return
    }

    // Читаем скрытое поле-ловушку для ботов (honeypot)
    const formValues = new FormData(event.currentTarget)
    const website = String(formValues.get("website") ?? "")
    setPending(true)
    // Один ключ на попытку оформления; при повторном нажатии он тот же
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
          // Для доставки оплата всегда переводом
          paymentMethod: fulfillment === "DELIVERY" ? "TRANSFER" : paymentMethod,
          // Для самовывоза адрес не нужен
          address: fulfillment === "DELIVERY" ? address : "",
          comment,
          customerProfile: customerDataCookieEnabled ? { customerName, phone, address, comment } : undefined,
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
        <section className="rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-muted font-semibold text-foreground">01</span><div><h2 className="font-display text-2xl">Как получить заказ</h2><p className="mt-1 text-xs text-muted-foreground">Выберите удобный вариант</p></div></div>
          <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Способ получения</legend>
            {/* Вариант «Доставка» */}
            <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${fulfillment === "DELIVERY" ? "border-primary bg-primary/5" : "border-border"} ${!canDeliver ? "cursor-not-allowed opacity-55" : ""}`}>
              {/* При выборе доставки оплата принудительно переводом */}
              <input type="radio" name="fulfillment" value="DELIVERY" checked={fulfillment === "DELIVERY"} disabled={!canDeliver} onChange={() => { setFulfillment("DELIVERY"); setPaymentMethod("TRANSFER"); updatePreorderSelection("DELIVERY") }} className="mt-1 accent-[var(--store-primary)]" />
              <span><span className="flex items-center gap-2 text-sm font-semibold"><MapPin aria-hidden="true" />Доставка</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{canDeliver ? yandexGoDelivery ? `Бесплатно в радиусе ${delivery.radiusKm} км · за пределами — по тарифу Яндекс Go` : delivery.deliveryPerKmEnabled ? `Тариф ${formatPrice(delivery.extraKmFee)} за км${delivery.freeDeliveryThresholdEnabled ? ` · бесплатно от ${formatPrice(delivery.minimumOrder)}` : ""}` : "Доставка бесплатная" : "Сервис доставки настраивается"}</span></span>
            </label>
            {/* Вариант «Самовывоз» */}
            <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${fulfillment === "PICKUP" ? "border-primary bg-primary/5" : "border-border"} ${!canPickup ? "cursor-not-allowed opacity-55" : ""}`}>
              <input type="radio" name="fulfillment" value="PICKUP" checked={fulfillment === "PICKUP"} disabled={!canPickup} onChange={() => { setFulfillment("PICKUP"); updatePreorderSelection("PICKUP") }} className="mt-1 accent-[var(--store-primary)]" />
              <span><span className="flex items-center gap-2 text-sm font-semibold"><Store aria-hidden="true" />Самовывоз</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Без платы за доставку</span></span>
            </label>
          </fieldset>
          {/* Блок адреса показываем только для доставки */}
          {fulfillment === "DELIVERY" && (
            <div className="mt-5">
              <Label htmlFor="address">Адрес доставки</Label>
              <div className="mt-2"><AddressAutocomplete id="address" value={address} onChange={setAddress} onBlur={(value) => saveCustomerProfileField({ address: value })} /></div>
              <p className="mt-2 text-[11px] text-muted-foreground">Выберите вариант из подсказок — адрес проверится относительно зоны ресторана{yandexGoDelivery ? ", а вне зоны тариф рассчитает Яндекс Go." : "."}</p>
              {estimateLoading && <p className="mt-2 text-xs text-muted-foreground">Проверяем расстояние…</p>}
              {/* Результат расчёта: в зоне бесплатной доставки или за её пределами */}
              {estimate?.configured && typeof estimate.distanceKm === "number" && (
                <Alert className={`mt-3 ${estimate.outOfZone ? "border-store-accent/50 bg-store-accent/10" : "border-primary/25 bg-secondary/40"}`}>
                  {estimate.outOfZone ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                  <AlertTitle>{yandexGoDelivery ? estimate.outOfZone ? Number(estimate.storeSubsidy ?? "0") > 0 ? "Яндекс Go с компенсацией магазина" : "Цена Яндекс Go" : "Бесплатная доставка в зоне" : deliveryFeeCents > 0 ? "Доставка рассчитана по расстоянию" : freeDeliveryThresholdMet ? "Бесплатно от суммы заказа" : !delivery.deliveryPerKmEnabled ? "Доставка бесплатная" : "Доставка без доплаты"}</AlertTitle>
                  <AlertDescription>{yandexGoDelivery
                    ? `${estimate.distanceKm.toFixed(1)} км от ресторана${estimate.outOfZone ? ` · за пределами радиуса ${estimate.radiusKm} км · тариф Яндекс Go ${formatPrice(estimate.providerFee ?? "0")}${Number(estimate.storeSubsidy ?? "0") > 0 ? ` · магазин покрывает ${formatPrice(estimate.storeSubsidy ?? "0")}` : ""} · доставка для вас ${formatPrice(estimate.deliveryFee ?? "0")}` : ` · внутри зоны ${estimate.radiusKm} км доставка бесплатная`}`
                    : `${estimate.distanceKm.toFixed(1)} км от ресторана${estimate.outOfZone ? ` · за пределами базового радиуса ${estimate.radiusKm} км` : ` · в базовом радиусе ${estimate.radiusKm} км`}${deliveryFeeCents > 0 ? ` · ${estimate.chargedKm ?? Math.ceil(estimate.distanceKm)} км × ${formatPrice(delivery.extraKmFee)} = ${formatPrice(estimate.deliveryFee ?? "0")}.` : freeDeliveryThresholdMet ? " · порог бесплатной доставки достигнут, даже если адрес дальше радиуса." : delivery.deliveryPerKmEnabled ? " · выбранный тариф за километр равен 0 ₽." : " · расчёт по километражу отключён."}`}</AlertDescription>
                </Alert>
              )}
              {/* Если автоматический расчёт недоступен — адрес проверит менеджер */}
              {(!geocoderConfigured || estimate?.configured === false) && (
                <Alert className="mt-3 border-accent/40 bg-accent/10">
                  <AlertCircle aria-hidden="true" />
                  <AlertTitle>{yandexGoDelivery ? "Не удалось рассчитать доставку" : "Адрес проверим вручную"}</AlertTitle>
                  <AlertDescription>{estimate?.error ?? (yandexGoDelivery ? "Для тарифа Яндекс Go требуются ключ геокодера и токен доставки." : "Автоматическая проверка сейчас недоступна. Заказ можно оформить, менеджер уточнит доставку.")}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
          {preordersEnabled && (
            <fieldset className="mt-5 rounded-2xl border border-border/70 p-4 sm:p-5">
              <legend className="px-1 text-sm font-semibold">Время получения заказа</legend>
              {preorderRequired ? (
                <p className="text-xs leading-5 text-muted-foreground">Ресторан закрыт. Выбран ближайший доступный слот с учётом времени приготовления; нажмите кнопку, если хотите изменить дату или время.</p>
              ) : (
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-secondary/35 p-3 text-sm">
                  <input type="checkbox" checked={isPreorder} onChange={(event) => { const checked = event.target.checked; setIsPreorder(checked); if (checked) updatePreorderSelection(fulfillment) }} className="mt-0.5 size-4 shrink-0 accent-[var(--store-primary)]" />
                  <span><span className="flex items-center gap-2 font-medium"><CalendarDays className="size-4" aria-hidden="true" />Заказать к определённому времени</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Выберите дату и время. Без отметки заказ оформится на ближайшее время.</span></span>
                </label>
              )}
              {preorderSelected && (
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
                  onDateChange={(date) => {
                    setScheduledDate(date)
                    const nextTime = getPreorderTimesAfterLeadTime(date, workingHours, preorderIntervalMinutes, timeZone, preorderNow, preorderLeadTimeMinutes)[0]
                    setScheduledTime(nextTime ?? "")
                  }}
                  onTimeChange={setScheduledTime}
                />
              )}
            </fieldset>
          )}
        </section>

        {/* Шаг 2: контактные данные */}
        <section className="rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-muted font-semibold text-foreground">02</span><div><h2 className="font-display text-2xl">Контактные данные</h2><p className="mt-1 text-xs text-muted-foreground">Чтобы подтвердить детали заказа</p></div></div>
          {customerDataCookieEnabled && <p className="mb-4 rounded-xl bg-secondary/35 p-3 text-xs leading-5 text-muted-foreground">Выбранные администратором поля сохраняются в зашифрованной cookie этого браузера и будут подставлены при следующем заказе.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="customerName">Ваше имя</Label><Input id="customerName" autoComplete="name" required minLength={2} maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} onBlur={(event) => saveCustomerProfileField({ customerName: event.currentTarget.value })} className="mt-2" placeholder="Например, Анна" /></div>
            <div className="sm:col-span-2"><Label htmlFor="phone">Телефон</Label><Input id="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} onBlur={(event) => saveCustomerProfileField({ phone: event.currentTarget.value })} className="mt-2" placeholder="+7 900 000-00-00" /></div>
            <div className="sm:col-span-2"><Label htmlFor="comment">Комментарий к заказу <span className="font-normal text-muted-foreground">(необязательно)</span></Label><Textarea id="comment" maxLength={600} value={comment} onChange={(event) => setComment(event.target.value)} onBlur={(event) => saveCustomerProfileField({ comment: event.currentTarget.value })} className="mt-2 min-h-24" placeholder="Домофон, пожелания или аллергии" /></div>
          </div>
          {/* Скрытое поле-ловушка: люди его не видят, а боты заполняют; такие заказы сервер отклоняет */}
          <div className="absolute -left-[10000px] top-auto size-px overflow-hidden" aria-hidden="true"><label htmlFor="website">Не заполняйте это поле</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
        </section>

        {/* Шаг 3: оплата */}
        <section className="rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-start gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-muted font-semibold text-foreground">03</span><div><h2 className="font-display text-2xl">Оплата</h2><p className="mt-1 text-xs text-muted-foreground">Без онлайн-эквайринга</p></div></div>
          {/* Для доставки выбора нет: только перевод; для самовывоза — перевод или наличные */}
          {fulfillment === "DELIVERY" ? <div className="rounded-2xl bg-secondary/20 p-4"><p className="text-sm font-semibold">Перевод на карту или по QR</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Реквизиты появятся на следующем шаге. Сначала проверим ваш заказ.</p></div> : (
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
      <aside className="sticky top-6 rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-6">
        <h2 className="font-display text-2xl">Ваш заказ</h2>
        {/* Список позиций корзины */}
        <ul className="mt-5 max-h-72 space-y-3 overflow-auto pr-1">
          {items.map((item) => <li key={item.productId} className="flex justify-between gap-3 text-sm"><span className="min-w-0"><span className="block truncate font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{item.quantity} × {formatPrice(item.price)}</span></span><span className="shrink-0 tabular-nums">{formatPrice(Number(item.price) * item.quantity)}</span></li>)}
        </ul>
        {/* Блюда и доставка */}
        <div className="mt-5 space-y-3 border-t border-border/70 pt-4 text-sm">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Блюда</span><span className="tabular-nums">{formatPrice(subtotal)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Доставка</span><span className="tabular-nums">{fulfillment === "PICKUP" || (!yandexGoDelivery && (!delivery.deliveryPerKmEnabled || freeDeliveryThresholdMet)) ? "Бесплатно" : verifiedEstimate ? (deliveryFeeCents === 0 ? "Бесплатно" : formatPrice(verifiedEstimate.deliveryFee ?? "0")) : estimate?.configured === false ? yandexGoDelivery ? "Тариф не получен" : "Уточним вручную" : "Рассчитаем по адресу"}</span></div>
          {fulfillment === "DELIVERY" && <p className="text-[11px] leading-5 text-muted-foreground">{yandexGoDelivery ? `В радиусе ${delivery.radiusKm} км бесплатно; дальше — тариф Яндекс Go${delivery.yandexGoPricingMode === "PERCENT_SUBSIDY" ? `, магазин покрывает ${delivery.yandexGoSubsidyPercent}% от суммы заказа от ${formatPrice(delivery.yandexGoSubsidyMinimumOrder)}.` : "."}` : delivery.deliveryPerKmEnabled ? `Тариф ${formatPrice(delivery.extraKmFee)} за полный километр${delivery.freeDeliveryThresholdEnabled ? ` · от ${formatPrice(delivery.minimumOrder)} бесплатно даже за пределами радиуса` : ""}.` : "Расчёт платы за километраж отключён — доставка бесплатная."}</p>}
          {fulfillment === "DELIVERY" && !yandexGoDelivery && delivery.freeDeliveryThresholdEnabled && remainingToFreeCents > 0 && (
            <div className="rounded-xl border border-primary/15 bg-secondary/35 p-3 text-xs leading-relaxed">
              <p className="font-semibold">До бесплатной доставки осталось {formatPrice(fromCents(remainingToFreeCents))}</p>
              <p className="mt-1 text-muted-foreground">Добавьте блюда на эту сумму — доставка станет бесплатной даже за пределами базового радиуса.</p>
            </div>
          )}
        </div>
        {/* Итоговая сумма */}
        <div className="mt-5 flex items-end justify-between border-t border-border/70 pt-4"><span className="text-sm font-medium">Итого</span><span className="font-display text-3xl font-semibold tabular-nums">{formatPrice(fromCents(totalCents))}</span></div>
        {/* Маленький заказ не блокируется: сервер добавит стоимость доставки по километражу */}
        <Button type="submit" disabled={pending || (!status.isOpen && !preorderSelected) || (preorderSelected && (!scheduledDate || !scheduledTime)) || !validCart || (fulfillment === "DELIVERY" && !canDeliver) || (fulfillment === "DELIVERY" && yandexGoDelivery && (!verifiedEstimate || estimateLoading))} className="mt-5 h-12 w-full rounded-2xl bg-store-accent font-semibold text-accent-foreground hover:bg-store-accent/90">
          {pending ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : null}{pending ? "Оформляем…" : "Подтвердить заказ"}
        </Button>
        <p className="mt-3 text-center text-[10px] leading-4 text-muted-foreground">Нажимая кнопку, вы соглашаетесь на обработку данных для выполнения заказа.</p>
      </aside>
    </form>
  )
}
