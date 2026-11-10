"use client"

import { useRef, useState } from "react"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import ImageExtension from "@tiptap/extension-image"
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style"
import { Bold, Heading2, Heading3, ImagePlus, Italic, List, ListOrdered, LoaderCircle, Underline as UnderlineIcon, Unlink, Link as LinkIcon, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { uploadAdminImage } from "@/components/admin/image-fields"
import { toInfoPageEditorHtml } from "@/lib/info-page-content"

const maxTextLength = 20000
const imageWidths = ["25", "50", "75", "100"]
const imageAlignments = ["left", "center", "right"]
const ResponsiveImage = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      imageWidth: {
        default: "100",
        parseHTML: (element) => element.getAttribute("data-image-width") ?? "100",
        renderHTML: (attributes) => ({ "data-image-width": attributes.imageWidth }),
      },
      imageAlignment: {
        default: "center",
        parseHTML: (element) => element.getAttribute("data-image-align") ?? "center",
        renderHTML: (attributes) => ({ "data-image-align": attributes.imageAlignment }),
      },
    }
  },
})

function ToolbarButton({ label, active = false, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" size="icon-sm" variant={active ? "secondary" : "ghost"} aria-label={label} aria-pressed={active} title={label} onClick={onClick}>
      {children}
    </Button>
  )
}

function createLink(editor: NonNullable<ReturnType<typeof useEditor>>) {
  const value = window.prompt("Введите адрес ссылки (https://…)")?.trim()
  if (!value) return
  const candidate = value.startsWith("/") ? value : /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`

  try {
    const parsed = new URL(candidate, window.location.origin)
    if (!["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) return
    editor.chain().focus().extendMarkRange("link").setLink({ href: candidate }).run()
  } catch {
    return
  }
}

export function InfoPageRichEditor({ initialContent, initialHtml }: { initialContent: string; initialHtml?: string }) {
  const [content, setContent] = useState(() => toInfoPageEditorHtml(initialHtml ?? initialContent))
  const [imageError, setImageError] = useState("")
  const [imagePending, setImagePending] = useState(false)
  const [selectedImage, setSelectedImage] = useState<{ width: string; alignment: string; alt: string } | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const editor = useEditor({
    immediatelyRender: false,
    content,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      TextStyle,
      Color,
      FontSize,
      ResponsiveImage,
    ],
    editorProps: {
      attributes: {
        class: "rich-page-content min-h-48 p-3 text-sm leading-6 outline-none",
        "aria-label": "Текст информационной страницы",
      },
      handleTextInput(view, from, to, text) {
        const before = view.state.doc.textBetween(0, from, "\n", "\n")
        const after = view.state.doc.textBetween(to, view.state.doc.content.size, "\n", "\n")
        return before.length + text.length + after.length > maxTextLength
      },
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      if (!currentEditor.isActive("image")) {
        setSelectedImage(null)
        return
      }
      const attributes = currentEditor.getAttributes("image")
      setSelectedImage({
        width: String(attributes.imageWidth ?? "100"),
        alignment: String(attributes.imageAlignment ?? "center"),
        alt: String(attributes.alt ?? ""),
      })
    },
    onUpdate: ({ editor: currentEditor }) => {
      setContent(currentEditor.getHTML())
    },
  })

  const handleImageFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ""
    if (!file || !editor) return

    setImagePending(true)
    setImageError("")
    try {
      const src = await uploadAdminImage(file)
      editor.chain().focus().insertContent({ type: "image", attrs: { src, alt: "", imageWidth: "100", imageAlignment: "center" } }).run()
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Не удалось загрузить изображение.")
    } finally {
      setImagePending(false)
    }
  }

  if (!editor) return <input type="hidden" name="content" value={content} />

  return (
    <div className="overflow-hidden rounded-xl border border-input bg-background">
      <div className="flex flex-wrap items-center gap-1 border-b border-border/70 p-2" role="toolbar" aria-label="Форматирование текста">
        <ToolbarButton label="Полужирный" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><Bold aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Курсив" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Подчёркнутый" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Подзаголовок" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Малый подзаголовок" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Маркированный список" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><List aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Нумерованный список" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Добавить ссылку" active={editor.isActive("link")} onClick={() => createLink(editor)}><LinkIcon aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label="Убрать ссылку" onClick={() => editor.chain().focus().unsetLink().run()}><Unlink aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label={imagePending ? "Загружаем изображение" : "Добавить изображение"} onClick={() => imageInputRef.current?.click()}>
          {imagePending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <ImagePlus aria-hidden="true" />}
        </ToolbarButton>
        <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" disabled={imagePending} onChange={handleImageFile} className="sr-only" aria-label="Выбрать изображение для страницы" />
        <label className="flex h-8 items-center gap-2 rounded-lg px-2 text-xs text-muted-foreground">
          <span>Цвет</span>
          <input type="color" aria-label="Цвет выделенного текста" defaultValue="#183b32" onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} className="size-6 cursor-pointer rounded border border-input bg-background p-0.5" />
        </label>
        <label className="flex h-8 items-center gap-2 rounded-lg px-2 text-xs text-muted-foreground">
          <span className="sr-only">Размер шрифта</span>
          <select aria-label="Размер шрифта" defaultValue="" onChange={(event) => event.target.value && editor.chain().focus().setFontSize(event.target.value).run()} className="h-8 rounded-lg border border-input bg-background px-2 text-xs text-foreground">
            <option value="" disabled>Размер</option>
            <option value="12px">12 px</option>
            <option value="14px">14 px</option>
            <option value="16px">16 px</option>
            <option value="18px">18 px</option>
            <option value="24px">24 px</option>
            <option value="32px">32 px</option>
            <option value="48px">48 px</option>
          </select>
        </label>
      </div>

      {selectedImage && <div className="grid gap-3 border-b border-border/70 bg-secondary/30 p-3 sm:grid-cols-3 sm:items-end">
        <div><Label htmlFor="page-image-width">Ширина изображения</Label><select id="page-image-width" value={selectedImage.width} onChange={(event) => { const width = event.target.value; setSelectedImage((current) => current ? { ...current, width } : current); editor.commands.updateAttributes("image", { imageWidth: width }) }} className="mt-1.5 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs text-foreground">{imageWidths.map((width) => <option key={width} value={width}>{width}%</option>)}</select></div>
        <div><Label htmlFor="page-image-align">Расположение</Label><select id="page-image-align" value={selectedImage.alignment} onChange={(event) => { const alignment = event.target.value; setSelectedImage((current) => current ? { ...current, alignment } : current); editor.commands.updateAttributes("image", { imageAlignment: alignment }) }} className="mt-1.5 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs text-foreground">{imageAlignments.map((alignment) => <option key={alignment} value={alignment}>{alignment === "left" ? "Слева" : alignment === "right" ? "Справа" : "По центру"}</option>)}</select></div>
        <div className="sm:col-span-3"><Label htmlFor="page-image-alt">Описание изображения (для скринридеров)</Label><div className="mt-1.5 flex gap-2"><Input id="page-image-alt" maxLength={180} value={selectedImage.alt} onChange={(event) => { const alt = event.target.value; setSelectedImage((current) => current ? { ...current, alt } : current); editor.commands.updateAttributes("image", { alt }) }} placeholder="Кратко опишите, что изображено" /><Button type="button" variant="ghost" size="icon-sm" aria-label="Удалить выбранное изображение" onClick={() => editor.chain().focus().deleteSelection().run()} className="shrink-0 text-destructive hover:text-destructive"><Trash2 aria-hidden="true" /></Button></div></div>
      </div>}

      {imageError && <p role="alert" className="border-b border-border/70 px-3 py-2 text-xs text-destructive">{imageError}</p>}
      <EditorContent editor={editor} className="rich-page-content max-h-[50dvh] min-h-48 overflow-y-auto overscroll-contain [&_.tiptap_blockquote]:border-l-2 [&_.tiptap_blockquote]:pl-4 [&_.tiptap_h2]:my-4 [&_.tiptap_h2]:text-xl [&_.tiptap_h3]:my-3 [&_.tiptap_h3]:text-lg [&_.tiptap_ol]:my-3 [&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-6 [&_.tiptap_p]:my-3 [&_.tiptap_ul]:my-3 [&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-6 [&_.tiptap_a]:text-primary [&_.tiptap_a]:underline" />
      <input type="hidden" name="content" value={content} />
      <p className="border-t border-border/70 px-3 py-2 text-[11px] text-muted-foreground">Форматирование, ссылки, списки, изображения и их расположение. До {maxTextLength.toLocaleString("ru-RU")} символов.</p>
    </div>
  )
}
