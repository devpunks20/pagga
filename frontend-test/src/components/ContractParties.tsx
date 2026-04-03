import type { ContractParty } from '@/types/contract'

interface Props {
  parties: ContractParty[]
  onEdit?: (party: ContractParty) => void
  canEdit?: boolean
}

export default function ContractParties({ parties, onEdit, canEdit }: Props) {
  if (!parties?.length) {
    return <p className="text-sm text-gray-500">No parties</p>
  }

  return (
    <div className="space-y-2">
      {parties.map((party) => (
        <div
          key={party.id}
          className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
        >
          <div>
            <p className="font-medium text-gray-900">{party.partyId}</p>
            {party.roleName && (
              <p className="text-sm text-gray-500">{party.roleName}</p>
            )}
          </div>
          {canEdit && onEdit && (
            <button
              onClick={() => onEdit(party)}
              className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Edit
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
