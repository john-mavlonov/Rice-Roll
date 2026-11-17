const allowedGridTokens = new Set([
  "auto",
  "auto-fill",
  "auto-fit",
  "calc",
  "ch",
  "clamp",
  "cm",
  "dvh",
  "dvw",
  "em",
  "ex",
  "fit-content",
  "fr",
  "in",
  "lh",
  "lvh",
  "lvw",
  "max",
  "max-content",
  "min",
  "min-content",
  "minmax",
  "mm",
  "masonry",
  "pc",
  "pt",
  "px",
  "q",
  "rem",
  "repeat",
  "rlh",
  "subgrid",
  "svh",
  "svw",
  "vmax",
  "vmin",
  "vh",
  "vw",
])

export function isSafeGridCssValue(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 160 || !/^[a-z\d\s.,%()+*/-]+$/i.test(trimmed)) return false

  let depth = 0
  for (const character of trimmed) {
    if (character === "(") depth += 1
    if (character === ")") {
      depth -= 1
      if (depth < 0) return false
    }
  }
  if (depth !== 0) return false

  const words = trimmed.match(/[a-z-]+/gi) ?? []
  return words.every((word) => allowedGridTokens.has(word.toLowerCase()))
}
