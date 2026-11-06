export const CONTACT_WIDGET_ICON_OPTIONS = [
  { value: "message-circle", label: "Сообщение" },
  { value: "message-square", label: "Облачко" },
  { value: "messages-square", label: "Два сообщения" },
  { value: "send", label: "Отправить" },
  { value: "headset", label: "Поддержка" },
  { value: "phone", label: "Телефон" },
  { value: "telegram", label: "Telegram" },
] as const

export type ContactWidgetIcon = (typeof CONTACT_WIDGET_ICON_OPTIONS)[number]["value"]

export function isContactWidgetIcon(value: string): value is ContactWidgetIcon {
  return CONTACT_WIDGET_ICON_OPTIONS.some((option) => option.value === value)
}
