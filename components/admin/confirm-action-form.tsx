"use client"

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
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

function preserveListQuery(params: URLSearchParams) {
  const kept = new URLSearchParams()
  for (const key of ["q", "sort", "page", "perPage"]) {
    const value = params.get(key)
    if (value) kept.set(key, value)
  }
  return kept.toString()
}

export function ConfirmActionForm({ action, children, className, confirmation }: ConfirmActionFormProps) {
  const searchParams = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [pending, startSubmit] = useTransition()
  const returnQuery = preserveListQuery(searchParams)

  function runAction(form: HTMLFormElement) {
    if (pending) return
    const data = new FormData(form)
    startSubmit(async () => {
      await action(data)
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!confirmation) {
      runAction(event.currentTarget)
      return
    }
    setIsOpen(true)
  }

  function confirmSubmission() {
    if (pending || !formRef.current) return
    setIsOpen(false)
    runAction(formRef.current)
  }

  return (
    <>
      <form ref={formRef} className={className} onSubmit={handleSubmit}>
        <input type="hidden" name="returnQuery" value={returnQuery} />
        <fieldset disabled={pending} className="contents">
          {children}
        </fieldset>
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
              <AlertDialogAction type="button" variant="destructive" disabled={pending} onClick={confirmSubmission}>
                {confirmation.confirmLabel}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  )
}
