import type { TextareaHTMLAttributes } from 'react'

interface FormTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export function FormTextarea({ label, error, id, className = '', ...props }: FormTextareaProps) {
  const inputId = id || (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[var(--color-form-label)] mb-1.5">
          {label}
          {props.required && <span className="text-[var(--color-text-warning)] ml-0.5">*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        className={`w-full px-4 py-3 rounded-xl border bg-[var(--color-input-bg)] text-[var(--color-text-dark)] placeholder-[var(--color-input-placeholder)] focus:outline-none focus:ring-2 focus:ring-[var(--color-input-active)] focus:border-transparent transition-colors min-h-[100px] ${
          error ? 'border-[var(--color-text-warning)]' : 'border-[var(--color-input-border)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-sm text-[var(--color-text-warning)]">{error}</p>}
    </div>
  )
}
