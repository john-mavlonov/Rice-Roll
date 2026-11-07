"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireAdmin } from "@/lib/admin-auth"
import { createSupabaseAdminClient } from "@/lib/supabase-admin"
import { normalizeThemeColor, THEME_COLOR_TOKENS } from "@/lib/theme-palettes"

export type ThemePaletteActionState = {
  status: "idle" | "success" | "error"
  message: string
}

const colorSchema = z.string().refine((color) => normalizeThemeColor(color) !== null).transform((color) => normalizeThemeColor(color)!)
const paletteSchema = z.record(z.enum(THEME_COLOR_TOKENS), colorSchema)
const palettesSchema = z.object({ light: paletteSchema, dark: paletteSchema }).strict()

export async function saveThemePalettesAction(
  _previousState: ThemePaletteActionState,
  formData: FormData,
): Promise<ThemePaletteActionState> {
  await requireAdmin()

  const serializedPalettes = formData.get("palettes")
  if (typeof serializedPalettes !== "string") {
    return { status: "error", message: "Не удалось прочитать цвета темы. Обновите страницу и попробуйте ещё раз." }
  }

  let submittedPalettes: unknown
  try {
    submittedPalettes = JSON.parse(serializedPalettes)
  } catch {
    return { status: "error", message: "Цвета темы переданы в неверном формате." }
  }

  const parsedPalettes = palettesSchema.safeParse(submittedPalettes)
  if (!parsedPalettes.success) {
    return { status: "error", message: "Проверьте цвета: укажите HEX (#RGB или #RRGGBB) либо RGB(r, g, b)." }
  }

  try {
    const { error } = await createSupabaseAdminClient()
      .from("site_theme_settings")
      .upsert(
        {
          id: "default",
          palettes: parsedPalettes.data,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      )

    if (error) {
      return { status: "error", message: "Не удалось сохранить цвета. Попробуйте ещё раз." }
    }

    revalidatePath("/", "layout")
    return { status: "success", message: "Палитры сохранены отдельно для светлой и тёмной темы." }
  } catch {
    return { status: "error", message: "Не удалось сохранить цвета. Проверьте соединение и попробуйте ещё раз." }
  }
}
