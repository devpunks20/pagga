import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import ContractCard from '@/components/ContractCard'
import StatusFilterButtons from '@/components/StatusFilterButtons'
import * as contractsApi from '@/api/contracts'
import type { Contract } from '@/types/contract'
import type { ContractsByCategoryResponse } from '@/api/contracts'

type Category = 'drafts' | 'onSigning' | 'signed' | 'archived' | ''

export default function ContractsPage() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [category, setCategory] = useState<Category>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    contractsApi
      .getByCategory(category || undefined)
      .then((data) => {
        if (cancelled) return
        if (Array.isArray(data)) {
          setContracts(data)
        } else {
          const cat = data as ContractsByCategoryResponse
          setContracts([
            ...(cat.drafts || []),
            ...(cat.onSigning || []),
            ...(cat.signed || []),
            ...(cat.archived || []),
          ])
        }
      })
      .catch(() => {
        if (!cancelled) setContracts([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [category])

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Contracts</h1>
        <Link
          to="/templates"
          className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700"
        >
          Create Contract
        </Link>
      </div>

      <StatusFilterButtons active={category} onChange={setCategory} />

      {loading ? (
        <div className="mt-6 text-gray-500">Loading...</div>
      ) : contracts.length === 0 ? (
        <div className="mt-6 p-8 bg-white rounded-xl border border-gray-200 text-center text-gray-500">
          No contracts yet. Create one from a template.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {contracts.map((c) => (
            <ContractCard key={c.externalId} contract={c} />
          ))}
        </div>
      )}
    </div>
  )
}
