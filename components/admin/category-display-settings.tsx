import { Settings2, X } from "lucide-react"
import { saveCategoryDisplaySettingsAction } from "@/app/admin/actions"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"

export function CategoryDisplaySettings({ initialRows }: { initialRows: number }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" size="icon-lg" aria-label="Настройки категорий на главной" className="size-10 rounded-full" />}>
        <Settings2 aria-hidden="true" />
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader className="relative pr-9">
          <DialogTitle className="text-lg">Настройки категорий</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Выберите количество рядов на главной странице. Остальные категории можно будет просматривать горизонтальной прокруткой.
          </DialogDescription>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Закрыть настройки" className="absolute right-0 top-0" />}>
            <X aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <form action={saveCategoryDisplaySettingsAction} className="flex flex-col gap-5">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="home-category-rows">Количество рядов</FieldLabel>
              <select
                id="home-category-rows"
                name="homeCategoryRows"
                defaultValue={String(initialRows)}
                required
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="1">1 ряд</option>
                <option value="2">2 ряда</option>
                <option value="3">3 ряда</option>
              </select>
              <FieldDescription>Настройка применяется к блоку категорий на главной странице.</FieldDescription>
            </Field>
          </FieldGroup>
          <Button type="submit" className="rounded-full">Сохранить</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
