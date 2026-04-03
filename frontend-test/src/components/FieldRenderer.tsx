import type { Answer, Condition } from '@/types/template'
import { FormInput, FormTextarea, FormRadioGroup, FormCheckboxGroup, FormSelect } from '@/components/form'

export function checkConditions(conditions: Condition[] | null, formData: Record<string, unknown>): boolean {
  if (!conditions || conditions.length === 0) return true
  return conditions.every((condition) => {
    const fieldValue = formData[condition.field]
    switch (condition.operator) {
      case '==':
        return String(fieldValue) === String(condition.value)
      case '!=':
        return String(fieldValue) !== String(condition.value)
      case '>':
        return Number(fieldValue) > Number(condition.value)
      case '<':
        return Number(fieldValue) < Number(condition.value)
      case '>=':
        return Number(fieldValue) >= Number(condition.value)
      case '<=':
        return Number(fieldValue) <= Number(condition.value)
      case 'contains':
        if (Array.isArray(fieldValue)) {
          return fieldValue.some((v) => String(v) === String(condition.value))
        }
        return String(fieldValue ?? '').includes(String(condition.value))
      case 'not_contains':
        if (Array.isArray(fieldValue)) {
          return !fieldValue.some((v) => String(v) === String(condition.value))
        }
        return !String(fieldValue ?? '').includes(String(condition.value))
      default:
        return true
    }
  })
}

interface FieldRendererProps {
  answer: Answer
  value: unknown
  onChange: (value: unknown) => void
  error?: string
  formData?: Record<string, unknown>
  disabled?: boolean
}

export function FieldRenderer({
  answer,
  value,
  onChange,
  error,
  formData = {},
  disabled = false,
}: FieldRendererProps) {
  const shouldShow = checkConditions(answer.conditions ?? null, formData)
  if (!shouldShow) return null

  switch (answer.type) {
    case 'input':
    case 'text':
    case 'email':
      return (
        <FormInput
          name={answer.name}
          type={answer.type === 'email' ? 'email' : 'text'}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={answer.placeholder}
          required={answer.required}
          disabled={disabled}
          label={answer.label}
          error={error}
        />
      )

    case 'textarea':
      return (
        <FormTextarea
          name={answer.name}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={answer.placeholder}
          required={answer.required}
          disabled={disabled}
          label={answer.label}
          error={error}
        />
      )

    case 'radio':
      if (answer.options && answer.options.length > 0) {
        return (
          <FormRadioGroup
            name={answer.name}
            options={answer.options.map((o) => ({ value: o.value, label: o.label }))}
            value={value != null ? String(value) : undefined}
            onChange={(v) => onChange(v)}
            label={answer.label}
            required={answer.required}
            error={error}
          />
        )
      }
      return (
        <FormRadioGroup
          name={answer.name}
          options={[{ value: answer.value, label: answer.label }]}
          value={value != null ? String(value) : undefined}
          onChange={(v) => onChange(v)}
          label={answer.label}
          required={answer.required}
          error={error}
        />
      )

    case 'checkbox':
      if (answer.options && answer.options.length > 0) {
        const checkboxValue = Array.isArray(value) ? (value as (string | number)[]) : []
        return (
          <FormCheckboxGroup
            name={answer.name}
            options={answer.options.map((o) => ({ value: o.value, label: o.label }))}
            value={checkboxValue}
            onChange={(v) => onChange(v)}
            label={answer.label}
            required={answer.required}
            error={error}
          />
        )
      }
      const singleValue = Array.isArray(value) ? value : []
      const isChecked = singleValue.includes(answer.value)
      return (
        <FormCheckboxGroup
          name={answer.name}
          options={[{ value: answer.value, label: answer.label }]}
          value={isChecked ? [answer.value] : []}
          onChange={(v) => onChange(v)}
          label={answer.label}
          required={answer.required}
          error={error}
        />
      )

    case 'number':
      return (
        <FormInput
          name={answer.name}
          type="number"
          value={typeof value === 'number' ? value : value === '' || value === undefined ? '' : Number(value) || ''}
          onChange={(e) => {
            const v = e.target.value
            if (v === '') onChange('')
            else {
              const n = Number(v)
              if (!isNaN(n) && n >= 0) onChange(n)
            }
          }}
          placeholder={answer.placeholder}
          required={answer.required}
          disabled={disabled}
          label={answer.label}
          error={error}
        />
      )

    case 'date':
      return (
        <FormInput
          name={answer.name}
          type="date"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          required={answer.required}
          disabled={disabled}
          label={answer.label}
          error={error}
        />
      )

    case 'select':
      const selectOptions = answer.options?.map((o) => ({ value: o.value, label: o.label })) ?? []
      return (
        <FormSelect
          name={answer.name}
          options={selectOptions}
          value={value != null ? String(value) : undefined}
          onChange={(v) => onChange(v)}
          label={answer.label}
          placeholder={`Select ${answer.label}`}
          required={answer.required}
          disabled={disabled}
          error={error}
        />
      )

    case 'fieldset':
      return (
        <div className="mb-4">
          <h4 className="text-base font-medium text-[var(--color-text-dark)]">
            {answer.label}
            {answer.required && <span className="text-[var(--color-text-warning)] ml-1">*</span>}
          </h4>
          {answer.description && (
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">{answer.description}</p>
          )}
        </div>
      )

    default:
      return (
        <FormInput
          name={answer.name}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={answer.placeholder}
          required={answer.required}
          disabled={disabled}
          label={answer.label}
          error={error}
        />
      )
  }
}
