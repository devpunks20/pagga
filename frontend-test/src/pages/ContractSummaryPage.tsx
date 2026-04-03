import { useState, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/app/providers/AuthProvider'
import * as contractsApi from '@/api/contracts'
import type { Template } from '@/types/template'
import {
  convertPartiesToDto,
  extractSignatoriesIds,
  type PartiesFormData,
} from '@/lib/contractConverters'

interface LocationState {
  partiesData: PartiesFormData
  quizAnswers: Record<string, unknown>
  template: Template
}

export default function ContractSummaryPage() {
  const { templateId } = useParams<{ templateId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { backendUser } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const state = location.state as LocationState | null
  const partiesData = state?.partiesData ?? {}
  const quizAnswers = state?.quizAnswers ?? {}
  const template = state?.template

  useEffect(() => {
    if (!state?.template && templateId) {
      navigate(`/contracts/create/${templateId}`, { replace: true })
    }
  }, [state, templateId, navigate])

  const handleCreateContract = () => {
    if (!template || !backendUser) return

    setSubmitting(true)
    setError(null)

    const parties = convertPartiesToDto(partiesData, backendUser)
    const signatoriesIds = extractSignatoriesIds(backendUser)

    contractsApi
      .create({
        templateId: template.externalId,
        parameters: quizAnswers,
        parties,
        signatoriesIds,
      })
      .then((c) => navigate(`/contracts/${c.externalId}`))
      .catch((err) => {
        const msg = err?.response?.data?.error || err?.message || 'Failed to create contract'
        setError(msg)
      })
      .finally(() => setSubmitting(false))
  }

  const handleBack = () => {
    navigate(`/contracts/create/${templateId}`, {
      state: { partiesData, quizAnswers, template },
    })
  }

  if (!template) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <div className="text-[var(--color-text-secondary)]">Loading...</div>
      </div>
    )
  }

  return (
    <div className="p-4">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-[var(--color-text-dark)]">Contract Summary</h1>
        <p className="text-sm text-[var(--color-text-secondary)] mt-1">
          {template.emoji} {template.title}
        </p>
      </div>

      <div className="space-y-6 mb-8">
        <section className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
          <h2 className="text-base font-medium text-[var(--color-text-dark)] mb-3">Parties</h2>
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-[var(--color-text-secondary)]">Party 1: </span>
              {partiesData.party1Name} ({partiesData.party1Email})
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)]">Party 2: </span>
              {partiesData.party2Name} ({partiesData.party2Email}) — {partiesData.party2Type || 'individual'}
            </div>
          </div>
        </section>

        {Object.keys(quizAnswers).length > 0 && (
          <section className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
            <h2 className="text-base font-medium text-[var(--color-text-dark)] mb-3">Details</h2>
            <dl className="space-y-2 text-sm">
              {Object.entries(quizAnswers).map(([key, value]) => (
                <div key={key} className="flex gap-2">
                  <dt className="text-[var(--color-text-secondary)] min-w-[120px]">{key}:</dt>
                  <dd className="text-[var(--color-text-dark)]">
                    {Array.isArray(value) ? value.join(', ') : String(value ?? '')}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 text-red-700 text-sm">{error}</div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="flex-1 py-3 px-4 rounded-xl border border-[var(--color-border)] text-[var(--color-text-dark)] font-medium hover:bg-[var(--color-bg-secondary)] transition-colors"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleCreateContract}
          disabled={submitting}
          className="flex-1 py-3 px-4 rounded-xl bg-[var(--color-button)] border border-[var(--color-button-border)] text-[var(--color-text-purple)] font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {submitting ? 'Creating...' : 'Create Contract'}
        </button>
      </div>
    </div>
  )
}
