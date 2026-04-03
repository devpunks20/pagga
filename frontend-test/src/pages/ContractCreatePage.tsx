import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/app/providers/AuthProvider'
import * as templatesApi from '@/api/templates'
import type { Template } from '@/types/template'
import type { PartyQuestions } from '@/types/template'
import { createFormSteps } from '@/lib/formSteps'
import type { PartiesFormData } from '@/lib/contractConverters'
import { ContractPartiesForm } from '@/components/ContractPartiesForm'
import { QuestionRenderer } from '@/components/QuestionRenderer'
import { FormContainer } from '@/components/FormContainer'
import { checkConditions } from '@/components/FieldRenderer'
import type { Answer } from '@/types/template'

export default function ContractCreatePage() {
  const { templateId } = useParams<{ templateId: string }>()
  const navigate = useNavigate()
  const { backendUser, user } = useAuth()
  const [template, setTemplate] = useState<Template | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const steps = createFormSteps(template?.questions as PartyQuestions | undefined)
  const [currentStep, setCurrentStep] = useState(0)
  const [partiesData, setPartiesData] = useState<PartiesFormData>({})
  const [quizAnswers, setQuizAnswers] = useState<Record<string, unknown>>({})
  const [quizErrors, setQuizErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!templateId) return
    templatesApi
      .getById(templateId)
      .then(setTemplate)
      .catch(() => setTemplate(null))
      .finally(() => setLoading(false))
  }, [templateId])

  const currentStepData = steps[currentStep]
  const totalSteps = steps.length
  const isLastStep = currentStep === totalSteps - 1
  const canGoPrev = currentStep > 0

  const validateCurrentStep = (): boolean => {
    if (!currentStepData) return true
    if (currentStepData.type === 'parties') {
      const hasParty1 = !!(partiesData.party1Name && partiesData.party1Email)
      const hasParty2 = !!(partiesData.party2Name && partiesData.party2Email)
      if (!hasParty1 || !hasParty2) {
        setError('Please fill in all party fields')
        return false
      }
    }
    if (currentStepData.type === 'question' && currentStepData.question) {
      const q = currentStepData.question
      const errs: Record<string, string> = {}
      let valid = true

      const getValue = (name: string): unknown => {
        const direct = quizAnswers[name]
        if (direct !== undefined) return direct
        const parts = name.split('.')
        if (parts.length <= 1) return undefined
        let obj: unknown = quizAnswers
        for (const p of parts) {
          obj = obj != null && typeof obj === 'object' ? (obj as Record<string, unknown>)[p] : undefined
        }
        return obj
      }

      for (const a of q.answers) {
        if (a.type === 'fieldset') continue
        if (!a.required) continue

        const answer = a as Answer
        if (answer.conditions && answer.conditions.length > 0) {
          const isVisible = checkConditions(answer.conditions, quizAnswers)
          if (!isVisible) continue
        }

        const v = getValue(a.name)
        const isEmpty =
          v === undefined ||
          v === '' ||
          (Array.isArray(v) && v.length === 0)
        if (isEmpty) {
          errs[a.name] = 'Required'
          valid = false
        }
      }
      setQuizErrors(errs)
      return valid
    }
    setError(null)
    setQuizErrors({})
    return true
  }

  const handleNext = () => {
    if (!validateCurrentStep()) return
    setError(null)
    if (isLastStep) {
      navigate(`/contracts/create/${templateId}/summary`, {
        state: { partiesData, quizAnswers, template },
      })
    } else {
      setCurrentStep((s) => s + 1)
    }
  }

  const handlePrev = () => {
    setError(null)
    setCurrentStep((s) => Math.max(0, s - 1))
  }


  const handleFieldChange = (fieldName: string, fieldValue: unknown) => {
    setQuizAnswers((prev) => ({ ...prev, [fieldName]: fieldValue }))
    if (quizErrors[fieldName]) {
      setQuizErrors((prev) => {
        const next = { ...prev }
        delete next[fieldName]
        return next
      })
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <div className="text-[var(--color-text-secondary)]">Loading template...</div>
      </div>
    )
  }

  if (!template) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <div className="text-[var(--color-text-warning)]">Template not found</div>
      </div>
    )
  }

  const renderStepContent = () => {
    if (!currentStepData) return null
    if (currentStepData.type === 'parties') {
      return (
        <ContractPartiesForm
          answers={partiesData}
          onAnswersChange={setPartiesData}
          userProfile={backendUser}
          userEmailForParty1={
            user?.email?.address ??
            (backendUser?.email?.includes('@') ? backendUser.email : undefined)
          }
        />
      )
    }
    if (currentStepData.type === 'question' && currentStepData.question) {
      return (
        <QuestionRenderer
          question={currentStepData.question}
          value={quizAnswers}
          onChange={handleFieldChange}
          errors={quizErrors}
        />
      )
    }
    return null
  }

  return (
    <div className="p-4">
      <div className="mb-4 text-center">
        <h1 className="text-lg font-medium text-[var(--color-text-dark)]">
          {template.emoji} {template.title}
        </h1>
      </div>

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>
      )}

      <FormContainer
        steps={totalSteps > 0 ? `${currentStep + 1} of ${totalSteps}` : undefined}
        currentStep={currentStep}
        totalSteps={totalSteps}
        onBack={canGoPrev ? handlePrev : undefined}
        onNext={handleNext}
        showBackButton={canGoPrev}
        showNextButton
        backButtonText="Back"
        nextButtonText={isLastStep ? 'Create Contract' : 'Next'}
        isNextDisabled={false}
      >
        {renderStepContent()}
      </FormContainer>
    </div>
  )
}
