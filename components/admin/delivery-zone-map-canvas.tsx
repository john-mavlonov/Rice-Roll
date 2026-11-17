"use client"

import { useEffect } from "react"
import { Circle, CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet"

type Point = [number, number]

type DeliveryZoneMapCanvasProps = {
  center: Point
  position: Point | null
  radiusKm: number
  onPick: (latitude: number, longitude: number) => void
}

function MapViewport({ center }: { center: Point }) {
  const map = useMap()

  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true })
  }, [center, map])

  return null
}

function MapPointPicker({ onPick }: { onPick: DeliveryZoneMapCanvasProps["onPick"] }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng)
    },
  })

  return null
}

export function DeliveryZoneMapCanvas({ center, position, radiusKm, onPick }: DeliveryZoneMapCanvasProps) {
  return (
    <MapContainer center={center} zoom={position ? 12 : 10} scrollWheelZoom={false} className="h-full w-full bg-muted">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapViewport center={center} />
      <MapPointPicker onPick={onPick} />
      {position ? (
        <>
          <Circle
            center={position}
            radius={radiusKm * 1000}
            pathOptions={{ color: "var(--store-primary)", fillColor: "var(--store-primary)", fillOpacity: 0.14, weight: 2 }}
          />
          <CircleMarker
            center={position}
            radius={6}
            pathOptions={{ color: "var(--card)", fillColor: "var(--store-primary)", fillOpacity: 1, weight: 2 }}
          />
        </>
      ) : null}
    </MapContainer>
  )
}
