// Функция перевода рублей в копейки (деньги хранятся целыми числами)
import { toCents } from "@/lib/format"

// Результат расчёта доставки
export type DeliveryQuote = {
  // Находится ли адрес внутри зоны бесплатной доставки
  inZone: boolean
  // Сколько полных километров за пределами зоны
  extraKm: number
  // Стоимость доставки в копейках
  feeCents: number
}

/**
 * Inside the delivery radius delivery is free. Outside it, every started
 * kilometre beyond the radius is charged at `extraKmFee`.
 */
// Считает стоимость доставки: бесплатно внутри радиуса, дальше — за каждый доп. километр
export function quoteDelivery(input: { distanceKm: number; radiusKm: number | string; extraKmFee: number | string }): DeliveryQuote {
  // Радиус бесплатной зоны (может прийти строкой из базы)
  const radius = Number(input.radiusKm)
  // Расстояние от ресторана до адреса клиента
  const distance = Number(input.distanceKm)
  // Если данные некорректны или адрес внутри радиуса — доставка бесплатна
  if (!Number.isFinite(distance) || !Number.isFinite(radius) || distance <= radius) {
    // Возвращаем бесплатный результат
    return { inZone: true, extraKm: 0, feeCents: 0 }
  }
  // Округляем вверх каждый начатый километр сверх радиуса (с защитой от ошибок float)
  const extraKm = Math.ceil(Math.round((distance - radius) * 1000) / 1000)
  // Возвращаем адрес вне зоны и итоговую плату: километры * цена за километр
  return { inZone: false, extraKm, feeCents: extraKm * toCents(input.extraKmFee) }
}
