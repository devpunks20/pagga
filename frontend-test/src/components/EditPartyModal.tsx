import { useState, useEffect } from 'react'
import type { ContractParty } from '@/types/contract'

interface Props {
  party: ContractParty | null
  onSave: (partyId: string, parameters: Record<string, unknown>) => void
  onClose: () => void
  isMobile?: boolean
}

function getParams(party: ContractParty | null): Record<string, unknown> {
  if (!party?.parameters) return {}
  const p = party.parameters as { data?: Record<string, unknown> }
  return p.data || (typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : {})
}

export default function EditPartyModal({ party, onSave, onClose, isMobile }: Props) {
  const [params, setParams] = useState<Record<string, unknown>>({})

  useEffect(() => {
    setParams(getParams(party))
  }, [party])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!party) return
    onSave(party.partyId, params)
    onClose()
  }

  if (!party) return null

  const content = (
    <>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Edit Party</h3>
      <p className="text-sm text-gray-500 mb-4">{party.partyId}</p>
      <form onSubmit={handleSubmit}>
        <div className="space-y-4">
          {Object.entries(params).map(([key, value]) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{key}</label>
              <input
                type="text"
                value={String(value ?? '')}
                onChange={(e) => setParams((prev) => ({ ...prev, [key]: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          ))}
        </div>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 px-4 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 py-2 px-4 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Save
          </button>
        </div>
      </form>
    </>
  )

  if (isMobile) {
    return (
      <div className="fixed inset-0 z-50 flex items-end">
        <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
        <div className="relative w-full rounded-t-2xl bg-white shadow-xl p-6 max-h-[80vh] overflow-y-auto">
          {content}
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {content}
      </div>
    </div>
  )
}
