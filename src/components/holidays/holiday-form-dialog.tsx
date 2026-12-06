"use client"

import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { ModalDialog } from "@/components/employees/employee-modal"
import {
  holidayCategories,
  holidayScopes,
  type Holiday,
  type HolidayCategory,
  type HolidayScope,
} from "@/lib/mock-holidays"

export interface HolidayFormValues {
  name: string
  date: string
  category: HolidayCategory
  scope: HolidayScope
  excludeFromAbsence: boolean
  description: string
}

interface HolidayFormDialogProps {
  open: boolean
  holiday: Holiday | null
  defaultDate: string
  onClose: () => void
  onSubmit: (values: HolidayFormValues) => void
}

type FormErrors = Partial<Record<keyof HolidayFormValues, string>>

function HolidayFormBody({
  holiday,
  defaultDate,
  onClose,
  onSubmit,
}: {
  holiday: Holiday | null
  defaultDate: string
  onClose: () => void
  onSubmit: (values: HolidayFormValues) => void
}) {
  const isEditing = holiday !== null

  const [values, setValues] = useState<HolidayFormValues>(() => ({
    name: holiday?.name ?? "",
    date: holiday?.date ?? defaultDate,
    category: holiday?.category ?? "Company Holiday",
    scope: holiday?.scope ?? "All Staff",
    excludeFromAbsence: holiday?.excludeFromAbsence ?? true,
    description: holiday?.description ?? "",
  }))
  const [errors, setErrors] = useState<FormErrors>({})

  function updateField<K extends keyof HolidayFormValues>(
    key: K,
    value: HolidayFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }))
    }
  }

  function validate(): FormErrors {
    const next: FormErrors = {}
    if (!values.name.trim()) {
      next.name = "Holiday name is required."
    }
    if (!values.date) {
      next.date = "Date is required."
    }
    return next
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validate()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    onSubmit({
      ...values,
      name: values.name.trim(),
      description: values.description.trim(),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <Field label="Holiday name" htmlFor="holiday-name" error={errors.name}>
        <Input
          id="holiday-name"
          placeholder="e.g. Unduvap Full Moon Poya Day"
          value={values.name}
          onChange={(e) => updateField("name", e.target.value)}
          aria-invalid={Boolean(errors.name)}
        />
      </Field>

      <FormGrid>
        <Field label="Date" htmlFor="holiday-date" error={errors.date}>
          <Input
            id="holiday-date"
            type="date"
            value={values.date}
            onChange={(e) => updateField("date", e.target.value)}
            aria-invalid={Boolean(errors.date)}
          />
        </Field>

        <Field label="Category" htmlFor="holiday-category">
          <NativeSelect
            id="holiday-category"
            value={values.category}
            onChange={(e) =>
              updateField("category", e.target.value as HolidayCategory)
            }
          >
            {holidayCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FormGrid>

      <Field label="Applies to" htmlFor="holiday-scope">
        <NativeSelect
          id="holiday-scope"
          value={values.scope}
          onChange={(e) => updateField("scope", e.target.value as HolidayScope)}
        >
          {holidayScopes.map((scope) => (
            <option key={scope} value={scope}>
              {scope}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <label
        htmlFor="holiday-exclude-absence"
        className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-canvas/60 px-3.5 py-2.5 text-sm"
      >
        <input
          id="holiday-exclude-absence"
          type="checkbox"
          checked={values.excludeFromAbsence}
          onChange={(e) => updateField("excludeFromAbsence", e.target.checked)}
          className="mt-0.5 size-4 rounded border-input accent-emerald"
        />
        <div>
          <span className="font-medium text-navy-900">
            Exclude from absence calculations
          </span>
          <p className="text-xs text-muted-foreground">
            Employees will not be marked absent on this date.
          </p>
        </div>
      </label>

      <Field
        label="Notes (optional)"
        htmlFor="holiday-description"
        hint="Shown in the holiday directory and calendar details."
      >
        <Textarea
          id="holiday-description"
          rows={3}
          placeholder="Optional observance details or office closure notes"
          value={values.description}
          onChange={(e) => updateField("description", e.target.value)}
        />
      </Field>

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          {isEditing ? "Save changes" : "Add holiday"}
        </Button>
      </div>
    </form>
  )
}

export function HolidayFormDialog({
  open,
  holiday,
  defaultDate,
  onClose,
  onSubmit,
}: HolidayFormDialogProps) {
  const isEditing = holiday !== null

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit holiday" : "Add holiday"}
      description={
        isEditing
          ? "Update holiday details, category, or absence exclusion rules."
          : "Add a Sri Lankan public holiday, Poya day, festival, or company closure."
      }
      maxWidthClassName="max-w-lg"
    >
      <HolidayFormBody
        key={holiday?.id ?? `new-${defaultDate}`}
        holiday={holiday}
        defaultDate={defaultDate}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </ModalDialog>
  )
}
