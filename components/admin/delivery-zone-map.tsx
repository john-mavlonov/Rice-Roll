"use client"

import dynamic from "next/dynamic"
import { useMemo, useState } from "react"
import { LoaderCircle, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"

type Point = [number, number]

type DeliveryZoneMapCanvasProps = {
  center: Point
  position: Point | null
  radiusKm: number
  onPick: (latitude: number, longitude: number) => void
}

const defaultMapCenter: Point = [55.7512, 37.6176]
const DeliveryZoneMapCanvas = dynamic<DeliveryZoneMapCanvasProps>(
  () => import("@/components/admin/delivery-zone-map-canvas").then((module) => module.DeliveryZoneMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-72 items-center justify-center rounded-2xl border border-border bg-muted text-sm text-muted-foreground">
        <LoaderCircle className="mr-2 animate-spin" aria-hidden="true" />
        Загружаем карту…
      </div>
    ),
  },
)

export function DeliveryZoneMap({ initialLatitude, initialLongitude, initialRadiusKm }: {
  initialLatitude: number | null
  initialLongitude: number | null
  initialRadiusKm: number
}) {
  const [latitude, setLatitude] = useState(initialLatitude?.toString() ?? "")
  const [longitude, setLongitude] = useState(initialLongitude?.toString() ?? "")
  const [radiusInput, setRadiusInput] = useState(initialRadiusKm.toString())
  const latitudeValue = Number(latitude)
  const longitudeValue = Number(longitude)
  const hasPosition = latitude.trim() !== "" && longitude.trim() !== ""
    && Number.isFinite(latitudeValue) && latitudeValue >= -90 && latitudeValue <= 90
    && Number.isFinite(longitudeValue) && longitudeValue >= -180 && longitudeValue <= 180
  const position = hasPosition ? [latitudeValue, longitudeValue] as Point : null
  const center = useMemo(() => position ?? defaultMapCenter, [position?.[0], position?.[1]])
  const parsedRadius = Number(radiusInput)
  const radiusKm = Number.isFinite(parsedRadius) ? Math.min(150, Math.max(0.1, parsedRadius)) : 0.1

  const selectPoint = (nextLatitude: number, nextLongitude: number) => {
    setLatitude(nextLatitude.toFixed(6))
    setLongitude(nextLongitude.toFixed(6))
  }

  return (
    <section aria-labelledby="delivery-zone-title" className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(17rem,0.65fr)]">
      <input type="hidden" name="latitude" value={latitude} />
      <input type="hidden" name="longitude" value={longitude} />
      <input type="hidden" name="radiusKm" value={radiusInput} />
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="delivery-zone-title" className="font-serif text-xl">Базовый радиус доставки</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Нажмите на карту, чтобы поставить центр и увидеть радиус.</p>
          </div>
          {hasPosition ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs text-secondary-foreground">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              Центр задан
            </span>
          ) : (
            <span className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">Точка не задана</span>
          )}
        </div>
        <div className="h-72 overflow-hidden rounded-2xl border border-border sm:h-80">
          <DeliveryZoneMapCanvas center={center} position={position} radiusKm={radiusKm} onPick={selectPoint} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Внутри радиуса применяется фиксированная стоимость. Если адрес вне зоны, покупатель сам вызывает курьера на адрес ресторана; стоимость курьера в заказ не входит.
        </p>
      </div>
      <FieldGroup className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
        <Field>
          <FieldLabel htmlFor="delivery-radius-number">Радиус, км</FieldLabel>
          <Input
            id="delivery-radius-number"
            type="number"
            min={0.1}
            max={150}
            step={0.1}
            required
            value={radiusInput}
            onChange={(event) => setRadiusInput(event.target.value)}
            aria-describedby="delivery-radius-help"
            className="h-10"
          />
          <Slider
            value={[radiusKm]}
            min={0.1}
            max={150}
            step={0.1}
            thumbAriaLabel="Базовый радиус доставки в километрах"
            onValueChange={(value) => {
              const nextValue = Array.isArray(value) ? value[0] : value
              if (Number.isFinite(nextValue)) setRadiusInput((Math.round(nextValue * 10) / 10).toFixed(1))
            }}
            className="mt-1"
          />
          <FieldDescription id="delivery-radius-help">Настройте ползунком или введите точное значение от 0,1 до 150 км.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="delivery-latitude">Широта центра</FieldLabel>
          <Input
            id="delivery-latitude"
            type="number"
            step="any"
            min={-90}
            max={90}
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
            placeholder="Выберите точку на карте"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="delivery-longitude">Долгота центра</FieldLabel>
          <Input
            id="delivery-longitude"
            type="number"
            step="any"
            min={-180}
            max={180}
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
            placeholder="Выберите точку на карте"
          />
        </Field>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit rounded-full"
          disabled={!hasPosition}
          onClick={() => { setLatitude(""); setLongitude("") }}
        >
          <RotateCcw data-icon="inline-start" aria-hidden="true" />
          Сбросить центр
        </Button>
      </FieldGroup>
    </section>
  )
}
