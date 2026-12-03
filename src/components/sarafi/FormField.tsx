import type { ReactNode } from "react"
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export interface FormFieldProps<TFieldValues extends FieldValues> {
  control?: Control<TFieldValues>
  name?: FieldPath<TFieldValues>
  label: string
  hint?: string
  error?: string
  required?: boolean
  htmlFor?: string
  className?: string
  children?: ReactNode
  render?: (field: {
    value: unknown
    onChange: (...event: unknown[]) => void
    onBlur: () => void
    name: string
  }) => ReactNode
}

export function FormField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  hint,
  error,
  required = false,
  htmlFor,
  className,
  children,
  render,
}: FormFieldProps<TFieldValues>) {
  const fieldId = htmlFor ?? (name ? String(name) : undefined)

  if (control && name && render) {
    return (
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => {
          const message = error ?? fieldState.error?.message
          return (
            <div className={cn("space-y-1.5", className)}>
              <Label htmlFor={fieldId} className="text-xs font-medium text-slate-800">
                {label}
                {required ? <span className="ml-0.5 text-red-600">*</span> : null}
              </Label>
              {render({
                value: field.value,
                onChange: field.onChange,
                onBlur: field.onBlur,
                name: field.name,
              })}
              {hint && !message ? <p className="text-xs text-slate-500">{hint}</p> : null}
              {message ? (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {message}
                </p>
              ) : null}
            </div>
          )
        }}
      />
    )
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={fieldId} className="text-xs font-medium text-slate-800">
        {label}
        {required ? <span className="ml-0.5 text-red-600">*</span> : null}
      </Label>
      {children}
      {hint && !error ? <p className="text-xs text-slate-500">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}
