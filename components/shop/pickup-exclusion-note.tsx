"use client"

import { Info } from "lucide-react"
import { useId, useState } from "react"

export function PickupExclusionNote() {
  const id = useId()
  const [open, setOpen] = useState(false)
  return <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
    <button type="button" aria-label="Условия скидки" aria-describedby={open ? id : undefined}
      className="rounded-full p-1 text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
      onKeyDown={event => { if (event.key === "Escape") setOpen(false) }}>
      <Info className="size-4" aria-hidden="true" />
    </button>
    {open && <span role="tooltip" id={id} className="absolute bottom-full left-1/2 z-20 w-40 -translate-x-1/2 rounded-lg border border-border bg-popover p-2 text-xs text-popover-foreground shadow">
      На этот товар не действует скидка на самовывоз
    </span>}
  </span>
}
