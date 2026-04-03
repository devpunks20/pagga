interface RadioOption {
  value: string | number
  label: string
  disabled?: boolean
}

interface FormRadioGroupProps {
  name: string
  options: RadioOption[]
  value?: string | number
  onChange?: (value: string | number) => void
  label?: string
  error?: string
  required?: boolean
}

export function FormRadioGroup({
  name,
  options,
  value,
  onChange,
  label,
  error,
  required = false,
}: FormRadioGroupProps) {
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
          const isSelected = String(value) === String(option.value)
          return (
            <label
              key={option.value}
              className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                isSelected
                  ? 'border-[var(--color-step-active)] bg-[var(--color-bg-secondary)]'
                  : 'border-[var(--color-input-border)] bg-[var(--color-input-bg)] hover:border-[var(--color-border)]'
              } ${option.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={isSelected}
                onChange={(e) => onChange?.(e.target.value)}
                disabled={option.disabled}
                className="sr-only"
              />
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  isSelected ? 'border-[var(--color-step-active)]' : 'border-[var(--color-border)]'
                }`}
              >
                {isSelected && (
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--color-step-active)' }}
                  />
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
