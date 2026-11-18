"use client"

import { useState, type ChangeEvent } from "react"
import { MessageCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"

type ContactWidgetSvgControlsProps = {
  initialSvg: string | null
  initialColor: string
  initialColorMode: string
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
  initialColorMode,
  initialSize,
  initialOffsetX,
  initialOffsetY,
  hasStoredSvg,
}: ContactWidgetSvgControlsProps) {
  const [iconColor, setIconColor] = useState(initialColor)
  const [colorMode, setColorMode] = useState(initialColorMode === "PRIMARY_FOREGROUND" ? "PRIMARY_FOREGROUND" : "CUSTOM")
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
  const usePrimaryForeground = colorMode === "PRIMARY_FOREGROUND"
  const previewColor = usePrimaryForeground ? "var(--primary-foreground)" : /^#[0-9a-f]{6}$/i.test(iconColor) ? iconColor : "#ffffff"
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
      <FieldLegend>Иконка и цвет подписи</FieldLegend>
      <FieldDescription>Загрузите SVG до 24 КБ или выберите встроенную иконку выше. Настройки цвета применяются к иконке и подписи кнопки.</FieldDescription>
      <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="contact-widget-color-mode">Цвет иконки и подписи</FieldLabel>
          <select id="contact-widget-color-mode" name="contactWidgetColorMode" value={colorMode} onChange={(event) => setColorMode(event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
            <option value="CUSTOM">Указать свой цвет</option>
            <option value="PRIMARY_FOREGROUND">Использовать --primary-foreground</option>
          </select>
          <FieldDescription>{usePrimaryForeground ? "Цвет будет меняться вместе с переменной активной темы." : "Выбранный вручную цвет применяется к встроенной и своей иконке, а также к подписи."}</FieldDescription>
        </Field>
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
          {usePrimaryForeground ? <p className="text-sm font-medium">Ручной цвет</p> : <FieldLabel htmlFor="contact-widget-svg-color">Ручной цвет</FieldLabel>}
          {usePrimaryForeground ? (
            <input type="hidden" name="contactWidgetCustomSvgColor" value={iconColor} />
          ) : (
            <div className="flex items-center gap-3">
              <Input id="contact-widget-svg-color" name="contactWidgetCustomSvgColor" type="color" value={iconColor} onChange={(event) => setIconColor(event.target.value)} className="h-10 w-16 p-1" />
              <span className="text-sm font-mono text-muted-foreground">{iconColor.toUpperCase()}</span>
            </div>
          )}
          <FieldDescription>{usePrimaryForeground ? "Ручной цвет сохранён и вернётся при выборе своего цвета." : "Один цвет для встроенной или своей иконки и текста подписи."}</FieldDescription>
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
        <div aria-hidden="true" className="flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-4" style={{ color: previewColor }}>
          {maskImage ? <span className="block shrink-0" style={previewStyle} /> : <MessageCircle className="shrink-0" style={{ width: previewSize, height: previewSize, color: previewColor, transform: `translate(${previewOffsetX}px, ${previewOffsetY}px)` }} />}
          <span className="text-xs font-medium">Написать нам</span>
        </div>
        <div>
          <p className="text-sm font-medium">Предпросмотр кнопки</p>
          <p className="text-xs leading-5 text-muted-foreground">Цвет иконки и подписи обновляется сразу.</p>
        </div>
      </div>
    </FieldSet>
  )
}
