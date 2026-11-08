"use client"

import { useState, type ChangeEvent } from "react"
import { MessageCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"

type ContactWidgetSvgControlsProps = {
  initialSvg: string | null
  initialColor: string
  initialSize: number
  initialOffsetX: number
  initialOffsetY: number
  hasStoredSvg: boolean
}

const maxSvgBytes = 24 * 1024
const minIconSize = 12
const maxIconSize = 40
const circleSize = 56

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function toSvgDataUri(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function ContactWidgetSvgControls({
  initialSvg,
  initialColor,
  initialSize,
  initialOffsetX,
  initialOffsetY,
  hasStoredSvg,
}: ContactWidgetSvgControlsProps) {
  const [iconColor, setIconColor] = useState(initialColor)
  const [iconSize, setIconSize] = useState(String(initialSize))
  const [offsetX, setOffsetX] = useState(String(initialOffsetX))
  const [offsetY, setOffsetY] = useState(String(initialOffsetY))
  const [uploadedSvg, setUploadedSvg] = useState<string | null>(null)
  const [clearStoredSvg, setClearStoredSvg] = useState(false)
  const [fileError, setFileError] = useState("")

  const previewSvg = uploadedSvg ?? (clearStoredSvg ? null : initialSvg)
  const parsedSize = Number(iconSize)
  const previewSize = Number.isInteger(parsedSize) ? clamp(parsedSize, minIconSize, maxIconSize) : 24
  const maxOffset = Math.max(0, Math.floor(circleSize / (2 * Math.SQRT2) - previewSize / 2))
  const parsedOffsetX = Number(offsetX)
  const parsedOffsetY = Number(offsetY)
  const previewOffsetX = Number.isInteger(parsedOffsetX) ? clamp(parsedOffsetX, -maxOffset, maxOffset) : 0
  const previewOffsetY = Number.isInteger(parsedOffsetY) ? clamp(parsedOffsetY, -maxOffset, maxOffset) : 0
  const previewColor = /^#[0-9a-f]{6}$/i.test(iconColor) ? iconColor : "#ffffff"
  const maskImage = previewSvg ? `url("${toSvgDataUri(previewSvg)}")` : undefined
  const previewStyle = {
    width: `${previewSize}px`,
    height: `${previewSize}px`,
    backgroundColor: previewColor,
    transform: `translate(${previewOffsetX}px, ${previewOffsetY}px)`,
    maskImage,
    WebkitMaskImage: maskImage,
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskPosition: "center",
    WebkitMaskPosition: "center",
    maskSize: "contain",
    WebkitMaskSize: "contain",
  }

  async function handleSvgChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) {
      setUploadedSvg(null)
      setFileError("")
      return
    }

    if (file.size === 0 || file.size > maxSvgBytes || (file.type !== "image/svg+xml" && !file.name.toLowerCase().endsWith(".svg"))) {
      setFileError("Выберите SVG-файл размером не более 24 КБ.")
      return
    }

    setUploadedSvg(await file.text())
    setClearStoredSvg(false)
    setFileError("")
  }

  function updateSize(value: string) {
    setIconSize(value)
    const size = Number(value)
    if (!Number.isInteger(size) || size < minIconSize || size > maxIconSize) return

    const maxOffset = Math.max(0, Math.floor(circleSize / (2 * Math.SQRT2) - size / 2))
    setOffsetX((current) => String(clamp(Number(current) || 0, -maxOffset, maxOffset)))
    setOffsetY((current) => String(clamp(Number(current) || 0, -maxOffset, maxOffset)))
  }

  return (
    <FieldSet className="sm:col-span-2 rounded-2xl border border-border/70 p-4">
      <FieldLegend>Своя SVG-иконка</FieldLegend>
      <FieldDescription>Загрузите SVG до 24 КБ. Цвет, размер и положение можно настроить ниже; ссылка чата останется прежней.</FieldDescription>
      <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="contact-widget-svg-file">Файл SVG</FieldLabel>
          <Input id="contact-widget-svg-file" name="contactWidgetSvgFile" type="file" accept=".svg,image/svg+xml" onChange={handleSvgChange} />
          {fileError && <FieldError>{fileError}</FieldError>}
        </Field>
        {hasStoredSvg && (
          <Field orientation="horizontal" className="sm:col-span-2 items-start">
            <input id="contact-widget-clear-svg" name="clearContactWidgetCustomSvg" type="checkbox" checked={clearStoredSvg} onChange={(event) => setClearStoredSvg(event.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" />
            <FieldContent>
              <FieldLabel htmlFor="contact-widget-clear-svg">Удалить сохранённую SVG-иконку</FieldLabel>
              <FieldDescription>Тогда будет использоваться выбранная выше встроенная иконка.</FieldDescription>
            </FieldContent>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="contact-widget-svg-color">Цвет иконки</FieldLabel>
          <div className="flex items-center gap-3">
            <Input id="contact-widget-svg-color" name="contactWidgetCustomSvgColor" type="color" value={iconColor} onChange={(event) => setIconColor(event.target.value)} className="h-10 w-16 p-1" />
            <span className="text-sm font-mono text-muted-foreground">{previewColor.toUpperCase()}</span>
          </div>
          <FieldDescription>Иконка станет одноцветной; исходные заливки и подпись кнопки будут использовать выбранный цвет.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="contact-widget-svg-size">Размер, px</FieldLabel>
          <Input id="contact-widget-svg-size" name="contactWidgetCustomSvgSize" type="number" min={minIconSize} max={maxIconSize} step={1} value={iconSize} onChange={(event) => updateSize(event.target.value)} />
          <FieldDescription>От {minIconSize} до {maxIconSize} px.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="contact-widget-svg-offset-x">Смещение по X, px</FieldLabel>
          <Input id="contact-widget-svg-offset-x" name="contactWidgetCustomSvgOffsetX" type="number" min={-maxOffset} max={maxOffset} step={1} value={offsetX} onChange={(event) => setOffsetX(event.target.value)} />
          <FieldDescription>Положительное значение сдвигает вправо.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="contact-widget-svg-offset-y">Смещение по Y, px</FieldLabel>
          <Input id="contact-widget-svg-offset-y" name="contactWidgetCustomSvgOffsetY" type="number" min={-maxOffset} max={maxOffset} step={1} value={offsetY} onChange={(event) => setOffsetY(event.target.value)} />
          <FieldDescription>Положительное значение сдвигает вниз.</FieldDescription>
        </Field>
      </FieldGroup>
      <div className="flex items-center gap-4 rounded-xl bg-secondary/40 p-4">
        <div aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary">
          {maskImage ? <span className="block shrink-0" style={previewStyle} /> : <MessageCircle className="shrink-0" style={{ width: previewSize, height: previewSize, color: previewColor, transform: `translate(${previewOffsetX}px, ${previewOffsetY}px)` }} />}
        </div>
        <div>
          <p className="text-sm font-medium">Предпросмотр кнопки</p>
          <p className="text-xs leading-5 text-muted-foreground">{previewSvg ? "Цвет, размер и положение обновляются сразу." : "Загрузите SVG, чтобы увидеть итоговый значок."}</p>
        </div>
      </div>
    </FieldSet>
  )
}
