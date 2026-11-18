import { cn } from "@/lib/utils"

type SvgMaskIconProps = {
  svg: string
  className?: string
}

export function SvgMaskIcon({ svg, className }: SvgMaskIconProps) {
  if (!svg) return null

  const maskImage = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`

  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0 bg-current", className)}
      style={{
        maskImage,
        WebkitMaskImage: maskImage,
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
        maskSize: "contain",
        WebkitMaskSize: "contain",
      }}
    />
  )
}
