import { Link } from 'react-router-dom'
import type { Contract } from '@/types/contract'

interface Props {
  contract: Contract
}

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  READY_FOR_SIGN: 'bg-amber-100 text-amber-800',
  PARTIALLY_SIGNED: 'bg-blue-100 text-blue-800',
  SIGNED: 'bg-green-100 text-green-800',
  DECLINED: 'bg-red-100 text-red-800',
  EXPIRED: 'bg-gray-100 text-gray-600',
  CANCELLED: 'bg-gray-100 text-gray-600',
}

export default function ContractCard({ contract }: Props) {
  const statusClass = statusColors[contract.status] || 'bg-gray-100 text-gray-700'

  return (
    <Link
      to={`/contracts/${contract.externalId}`}
      className="block p-4 bg-white rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-gray-900 truncate">
            {contract.templateId || 'Contract'}
          </p>
          <p className="text-sm text-gray-500 mt-0.5">
            {contract.parties?.length || 0} parties
          </p>
        </div>
        <span className={`shrink-0 px-2 py-1 rounded text-xs font-medium ${statusClass}`}>
          {contract.status}
        </span>
      </div>
    </Link>
  )
}
