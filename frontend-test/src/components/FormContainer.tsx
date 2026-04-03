import type { ReactNode } from 'react'

interface FormContainerProps {
  children: ReactNode
  title?: string
  steps?: string
  currentStep?: number
  totalSteps?: number
  onBack?: () => void
  onNext?: () => void
  showBackButton?: boolean
  showNextButton?: boolean
  backButtonText?: string
  nextButtonText?: string
  isNextDisabled?: boolean
}

export function FormContainer({
  children,
  title,
  steps,
  currentStep = 0,
  totalSteps = 0,
  onBack,
  onNext,
  showBackButton = true,
  showNextButton = true,
  backButtonText = 'Back',
  nextButtonText = 'Next',
  isNextDisabled = false,
}: FormContainerProps) {
  const stepsArray = Array.from({ length: totalSteps }, (_, i) => {
    if (i < currentStep) return 'passed'
    if (i === currentStep) return 'active'
    return 'inactive'
  })

  return (
    <div className="w-full rounded-xl border border-[var(--color-border)] p-6 flex flex-col bg-[var(--color-bg-block)]">
      {(title || steps) && (
        <div className="flex justify-between items-start mb-6">
          {title && <h2 className="text-lg font-medium text-[var(--color-text-dark)]">{title}</h2>}
          {steps && (
            <span className="text-sm font-medium text-[var(--color-text-secondary)]">{steps}</span>
          )}
        </div>
      )}

      {totalSteps > 0 && (
        <div className="flex gap-1 mb-6">
          {stepsArray.map((status, i) => (
            <div
              key={i}
              className={`h-0.5 rounded flex-1 ${
                status === 'passed'
                  ? 'bg-[var(--color-step-passed)]'
                  : status === 'active'
                    ? 'bg-[var(--color-step-active)]'
                    : 'bg-[var(--color-step-inactive)]'
              }`}
            />
          ))}
        </div>
      )}

      <div className="flex-1">{children}</div>

      {(showBackButton || showNextButton) && (
        <div className="flex gap-2 mt-6 pt-4">
          {showBackButton && (
            <button
              type="button"
              onClick={onBack}
              className="flex-1 h-11 text-base font-semibold text-[var(--color-text-purple)] border-none bg-transparent hover:opacity-80 transition-opacity cursor-pointer"
            >
              {backButtonText}
            </button>
          )}
          {showNextButton && (
            <button
              type="button"
              onClick={onNext}
              disabled={isNextDisabled}
              className="flex-1 h-11 text-base font-semibold text-[var(--color-text-purple)] bg-[var(--color-button)] border border-[var(--color-button-border)] rounded hover:opacity-80 transition-opacity disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {nextButtonText}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
