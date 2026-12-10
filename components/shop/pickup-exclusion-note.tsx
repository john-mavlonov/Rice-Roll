"use client"

import { Info } from "lucide-react"
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

export function PickupExclusionNote() {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ left: 0, top: 0 })

  useLayoutEffect(() => {
    if (!open) return
    function positionPopup() {
      if (!button.current || !popup.current) return
      const anchor = button.current.getBoundingClientRect()
      const box = popup.current.getBoundingClientRect()
      setPosition({
        left: Math.max(8, Math.min(anchor.left, document.documentElement.clientWidth - box.width - 8)),
        top: anchor.top >= box.height + 8 ? anchor.top - box.height - 6 : anchor.bottom + 6,
      })
    }
    positionPopup()
    window.addEventListener("scroll", positionPopup, true)
    window.addEventListener("resize", positionPopup)
    return () => {
      window.removeEventListener("scroll", positionPopup, true)
      window.removeEventListener("resize", positionPopup)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => {
      if (!button.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false) }
    document.addEventListener("pointerdown", dismiss)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", dismiss)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  return <>
    <button ref={button} type="button" aria-label="Условия скидки" aria-describedby={open ? id : undefined}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      onPointerEnter={event => { if (event.pointerType === "mouse") setOpen(true) }}
      onPointerLeave={event => { if (event.pointerType === "mouse") setOpen(false) }}
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}>
      <Info className="size-4" aria-hidden="true" />
    </button>
    {open && createPortal(<span ref={popup} id={id} role="tooltip" style={position}
      className="pointer-events-none fixed z-50 w-max max-w-[min(16rem,calc(100vw-1rem))] rounded-lg border border-border bg-popover px-3 py-2 text-sm leading-5 text-popover-foreground shadow-lg">
      На этот товар не действует скидка на самовывоз
    </span>, document.body)}
  </>
}
