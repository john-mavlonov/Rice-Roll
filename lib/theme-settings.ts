import "server-only"
import { cache } from "react"
import { createSupabaseAdminClient } from "@/lib/supabase-admin"
import { DEFAULT_THEME_PALETTES, normalizeThemePalettes } from "@/lib/theme-palettes"

export const getThemePalettes = cache(async () => {
  try {
    const { data, error } = await createSupabaseAdminClient()
      .from("site_theme_settings")
      .select("palettes")
      .eq("id", "default")
      .maybeSingle()

    if (error) return DEFAULT_THEME_PALETTES
    return normalizeThemePalettes(data?.palettes)
  } catch {
    return DEFAULT_THEME_PALETTES
  }
})
