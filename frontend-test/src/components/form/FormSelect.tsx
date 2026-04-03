interface SelectOption {
  value: string | number
  label: string
}

interface FormSelectProps {
  name: string
  options: SelectOption[]
  value?: string | number
  onChange?: (value: string | number) => void
  label?: string
  placeholder?: string
  error?: string
  required?: boolean
  disabled?: boolean
}

export function FormSelect({
  name,
  options,
  value,
  onChange,
  label,
  placeholder = 'Select...',
  error,
  required = false,
  disabled = false,
}: FormSelectProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-[var(--color-form-label)] mb-1.5">
          {label}
          {required && <span className="text-[var(--color-text-warning)] ml-0.5">*</span>}
        </label>
      )}
      <select
        name={name}
        value={value ?? ''}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={disabled}
        className={`w-full px-4 py-3 rounded-xl border bg-[var(--color-input-bg)] text-[var(--color-text-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--color-input-active)] focus:border-transparent transition-colors ${
          error ? 'border-[var(--color-text-warning)]' : 'border-[var(--color-input-border)]'
        }`}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-sm text-[var(--color-text-warning)]">{error}</p>}
    </div>
  )
}
