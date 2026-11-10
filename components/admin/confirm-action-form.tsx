"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type ConfirmActionFormProps = {
  action: (formData: FormData) => void | Promise<void>
  children: ReactNode
  className?: string
  confirmation?: {
    title: string
    description: string
    confirmLabel: string
  }
}

export function ConfirmActionForm({ action, children, className, confirmation }: ConfirmActionFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const skipConfirmation = useRef(false)
  const [isOpen, setIsOpen] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!confirmation || skipConfirmation.current) {
      skipConfirmation.current = false
      return
    }

    event.preventDefault()
    setIsOpen(true)
  }

  function confirmSubmission() {
    if (!formRef.current) return

    skipConfirmation.current = true
    setIsOpen(false)
    formRef.current.requestSubmit()
  }

  return (
    <>
      <form ref={formRef} action={action} className={className} onSubmit={handleSubmit}>
        {children}
      </form>
      {confirmation ? (
        <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
          <AlertDialogContent size="sm" className="gap-5">
            <AlertDialogHeader className="place-items-start text-left">
              <AlertDialogTitle className="text-pretty">{confirmation.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirmation.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setIsOpen(false)}>Отмена</AlertDialogCancel>
              <AlertDialogAction type="button" variant="destructive" onClick={confirmSubmission}>
                {confirmation.confirmLabel}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  )
}
