import type { Question } from '@/types/template'
import { FieldRenderer } from './FieldRenderer'
import { FormRadioGroup, FormCheckboxGroup } from '@/components/form'

interface QuestionRendererProps {
  question: Question
  value: Record<string, unknown>
  onChange: (fieldName: string, fieldValue: unknown) => void
  errors?: Record<string, string>
}

export function QuestionRenderer({ question, value, onChange, errors = {} }: QuestionRendererProps) {
  const handleFieldChange = (fieldName: string, fieldValue: unknown) => {
    onChange(fieldName, fieldValue)
  }

  const checkboxGroups: Record<string, typeof question.answers> = {}
  const otherAnswers: typeof question.answers = []

  question.answers.forEach((answer) => {
    if (answer.type === 'radio' && (!answer.options || answer.options.length === 0)) {
      if (!checkboxGroups[answer.name]) checkboxGroups[answer.name] = []
      checkboxGroups[answer.name].push(answer)
    } else if (answer.type === 'checkbox' && (!answer.options || answer.options.length <= 1)) {
      if (!checkboxGroups[answer.name]) checkboxGroups[answer.name] = []
      checkboxGroups[answer.name].push(answer)
    } else {
      otherAnswers.push(answer)
    }
  })

  return (
    <div className="w-full">
      <div className="mb-6">
        <h3 className="text-lg font-medium text-[var(--color-text-dark)] mb-2">{question.title}</h3>
        {question.description && (
          <p className="text-sm text-[var(--color-text-secondary)]">{question.description}</p>
        )}
      </div>

      <div className="space-y-4">
        {Object.entries(checkboxGroups).map(([groupName, answers]) => {
          const first = answers[0]
          if (first.type === 'radio') {
            const options = answers.map((a) => ({
              value: String(a.value),
              label: a.label,
            }))
            return (
              <FormRadioGroup
                key={groupName}
                name={groupName}
                options={options}
                value={value[groupName] != null ? String(value[groupName]) : undefined}
                onChange={(v) => handleFieldChange(groupName, v)}
                required={first.required}
                error={errors[groupName]}
              />
            )
          }
          if (first.type === 'checkbox') {
            const options = answers.map((a) => ({ value: a.value, label: a.label }))
            const arrValue = Array.isArray(value[groupName]) ? (value[groupName] as (string | number)[]) : []
            return (
              <FormCheckboxGroup
                key={groupName}
                name={groupName}
                options={options}
                value={arrValue}
                onChange={(v) => handleFieldChange(groupName, v)}
                required={first.required}
                error={errors[groupName]}
              />
            )
          }
          return null
        })}

        {otherAnswers.map((answer) => (
          <FieldRenderer
            key={answer.id}
            answer={answer}
            value={value[answer.name]}
            onChange={(v) => handleFieldChange(answer.name, v)}
            error={errors[answer.name]}
            formData={value}
          />
        ))}
      </div>

      {question.immutable && (
        <div className="mt-6 p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
          <p className="text-sm text-[var(--color-text-secondary)]">
            This field cannot be changed after contract creation
          </p>
        </div>
      )}
    </div>
  )
}
