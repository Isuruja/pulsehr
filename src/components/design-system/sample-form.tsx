"use client"

import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"

function SampleForm() {
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    if (!name.trim()) {
      setError("Enter a name to preview validation.")
      return
    }
    setError(null)
    setNotice("Preview only. Nothing was saved.")
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormGrid>
        <Field label="Full name" htmlFor="sample-name" error={error}>
          <Input
            id="sample-name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "sample-name-message" : undefined}
            placeholder="Sample name"
            autoComplete="off"
          />
        </Field>
        <Field
          label="Work email"
          htmlFor="sample-email"
          hint="Shown beside the name on a record."
        >
          <Input
            id="sample-email"
            type="email"
            placeholder="name@company.com"
            autoComplete="off"
            aria-describedby="sample-email-message"
          />
        </Field>
        <Field label="Department" htmlFor="sample-department">
          <NativeSelect id="sample-department" defaultValue="people">
            <option value="people">People</option>
            <option value="finance">Finance</option>
            <option value="operations">Operations</option>
          </NativeSelect>
        </Field>
        <Field label="Start date" htmlFor="sample-start">
          <Input id="sample-start" type="date" />
        </Field>
        <Field label="Notes" htmlFor="sample-notes" className="md:col-span-2">
          <Textarea id="sample-notes" rows={3} placeholder="Optional context" />
        </Field>
      </FormGrid>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Check form</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setName("")
              setError(null)
              setNotice(null)
            }}
          >
            Clear
          </Button>
        </div>
        {notice ? (
          <p className="text-sm text-muted-foreground">{notice}</p>
        ) : null}
      </div>
    </form>
  )
}

export { SampleForm }
