"use client"

import { useState } from "react"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style"
import { Bold, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Underline as UnderlineIcon, Unlink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toInfoPageEditorHtml } from "@/lib/info-page-content"

const maxTextLength = 20000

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
  const editor = useEditor({
    immediatelyRender: false,
    content,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      TextStyle,
      Color,
      FontSize,
    ],
    editorProps: {
      attributes: {
        class: "min-h-48 p-3 text-sm leading-6 outline-none",
        "aria-label": "Текст информационной страницы",
      },
      handleTextInput(view, from, to, text) {
        const before = view.state.doc.textBetween(0, from, "\n", "\n")
        const after = view.state.doc.textBetween(to, view.state.doc.content.size, "\n", "\n")
        return before.length + text.length + after.length > maxTextLength
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      setContent(currentEditor.getHTML())
    },
  })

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
      <EditorContent editor={editor} className="max-h-[50dvh] min-h-48 overflow-y-auto overscroll-contain [&_.tiptap_blockquote]:border-l-2 [&_.tiptap_blockquote]:pl-4 [&_.tiptap_h2]:my-4 [&_.tiptap_h2]:text-xl [&_.tiptap_h3]:my-3 [&_.tiptap_h3]:text-lg [&_.tiptap_ol]:my-3 [&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-6 [&_.tiptap_p]:my-3 [&_.tiptap_ul]:my-3 [&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-6 [&_.tiptap_a]:text-primary [&_.tiptap_a]:underline" />
      <input type="hidden" name="content" value={content} />
      <p className="border-t border-border/70 px-3 py-2 text-[11px] text-muted-foreground">Форматирование, ссылки, списки, цвет и размер шрифта. До {maxTextLength.toLocaleString("ru-RU")} символов.</p>
    </div>
  )
}
