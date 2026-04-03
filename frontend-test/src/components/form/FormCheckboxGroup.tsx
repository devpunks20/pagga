interface CheckboxOption {
  value: string | number
  label: string
  disabled?: boolean
}

interface FormCheckboxGroupProps {
  name: string
  options: CheckboxOption[]
  value?: (string | number)[]
  onChange?: (value: (string | number)[]) => void
  label?: string
  error?: string
  required?: boolean
}

export function FormCheckboxGroup({
  name,
  options,
  value = [],
  onChange,
  label,
  error,
  required = false,
}: FormCheckboxGroupProps) {
  const handleChange = (optionValue: string | number, checked: boolean) => {
    if (!onChange) return
    if (checked) {
      onChange([...value, optionValue])
    } else {
      onChange(value.filter((v) => v !== optionValue))
    }
  }

  return (
    <div className="w-full">
      {label && (
        <div className="block text-sm font-medium text-[var(--color-form-label)] mb-2">
          {label}
          {required && <span className="text-[var(--color-text-warning)] ml-0.5">*</span>}
        </div>
      )}
      <div className="space-y-2">
        {options.map((option) => {
          const isChecked = value.includes(option.value)
          return (
            <label
              key={option.value}
              className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                isChecked
                  ? 'border-[var(--color-step-active)] bg-[var(--color-bg-secondary)]'
                  : 'border-[var(--color-input-border)] bg-[var(--color-input-bg)] hover:border-[var(--color-border)]'
              } ${option.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <input
                type="checkbox"
                name={name}
                value={option.value}
                checked={isChecked}
                onChange={(e) => handleChange(option.value, e.target.checked)}
                disabled={option.disabled}
                className="sr-only"
              />
              <div
                className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border-2 ${
                  isChecked ? 'border-[var(--color-step-active)]' : 'border-[var(--color-border)]'
                }`}
              >
                {isChecked && (
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </div>
              <span className="text-sm font-medium text-[var(--color-text-dark)]">{option.label}</span>
            </label>
          )
        })}
      </div>
      {error && <p className="mt-1.5 text-sm text-[var(--color-text-warning)]">{error}</p>}
    </div>
  )
}
