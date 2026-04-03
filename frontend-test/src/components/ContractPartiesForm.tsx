import { useState, useEffect } from 'react'
import { FormInput, FormRadioGroup } from '@/components/form'
import type { PartiesFormData } from '@/lib/contractConverters'
import type { BackendUser } from '@/api/users'

interface ContractPartiesFormProps {
  answers: PartiesFormData
  onAnswersChange: (answers: PartiesFormData) => void
  userProfile?: BackendUser | null
  /** Override for Party 1 email when backend has wallet address instead of email */
  userEmailForParty1?: string | null
}

const partyTypeOptions = [
  { value: 'individual', label: 'Individual' },
  { value: 'company', label: 'Company' },
]

export function ContractPartiesForm({
  answers,
  onAnswersChange,
  userProfile,
  userEmailForParty1,
}: ContractPartiesFormProps) {
  const [party1Name, setParty1Name] = useState(answers.party1Name ?? '')
  const [party1Email, setParty1Email] = useState(answers.party1Email ?? '')
  const [party2Name, setParty2Name] = useState(answers.party2Name ?? '')
  const [party2Email, setParty2Email] = useState(answers.party2Email ?? '')
  const [party2Type, setParty2Type] = useState(answers.party2Type ?? 'individual')

  useEffect(() => {
    setParty1Name(answers.party1Name ?? '')
    setParty1Email(answers.party1Email ?? '')
    setParty2Name(answers.party2Name ?? '')
    setParty2Email(answers.party2Email ?? '')
    setParty2Type(answers.party2Type ?? 'individual')
  }, [answers.party1Name, answers.party1Email, answers.party2Name, answers.party2Email, answers.party2Type])

  useEffect(() => {
    const fullName = [userProfile?.firstName, userProfile?.lastName].filter(Boolean).join(' ')
    if (userProfile?.id && !answers.party1Name && fullName) {
      setParty1Name(fullName)
      onAnswersChange({ ...answers, party1Name: fullName })
    }
    const emailForParty1 =
      userEmailForParty1 ??
      (userProfile?.email?.includes('@') ? userProfile.email : undefined)
    if (userProfile?.id && emailForParty1 && !answers.party1Email) {
      setParty1Email(emailForParty1)
      onAnswersChange({ ...answers, party1Email: emailForParty1 })
    }
  }, [userProfile?.id, userProfile?.email, userProfile?.firstName, userProfile?.lastName, userEmailForParty1])

  const update = (updates: Partial<PartiesFormData>) => {
    onAnswersChange({ ...answers, ...updates })
  }

  return (
    <div className="w-full space-y-6">
      <h3 className="text-base font-medium text-[var(--color-text-dark)]">Parties</h3>

      <div className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] space-y-4">
        <h4 className="text-sm font-medium text-[var(--color-text-dark)]">Party 1 (You)</h4>
        <FormInput
          label="Name"
          value={party1Name}
          onChange={(e) => {
            setParty1Name(e.target.value)
            update({ party1Name: e.target.value })
          }}
          placeholder="Enter full name"
          required
        />
        <FormInput
          label="Email"
          type="email"
          value={party1Email}
          onChange={(e) => {
            setParty1Email(e.target.value)
            update({ party1Email: e.target.value })
          }}
          placeholder="Enter email address"
          required
        />
      </div>

      <div className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] space-y-4">
        <h4 className="text-sm font-medium text-[var(--color-text-dark)]">Party 2</h4>
        <FormRadioGroup
          name="party2-type"
          options={partyTypeOptions}
          value={party2Type}
          onChange={(v) => {
            setParty2Type(String(v))
            update({ party2Type: String(v) })
          }}
          required
        />
        <FormInput
          label="Name"
          value={party2Name}
          onChange={(e) => {
            setParty2Name(e.target.value)
            update({ party2Name: e.target.value })
          }}
          placeholder="Enter full name"
          required
        />
        <FormInput
          label="Email"
          type="email"
          value={party2Email}
          onChange={(e) => {
            setParty2Email(e.target.value)
            update({ party2Email: e.target.value })
          }}
          placeholder="Enter email address"
          required
        />
      </div>
    </div>
  )
}
