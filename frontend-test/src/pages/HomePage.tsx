import { Link } from 'react-router-dom'
import { useAuth } from '@/app/providers/AuthProvider'

export default function HomePage() {
  const { backendUser } = useAuth()

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Dashboard</h1>
      <p className="text-gray-600 mb-6">
        Welcome{backendUser?.firstName ? `, ${backendUser.firstName}` : ''}!
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/contracts"
          className="block p-6 bg-white rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition"
        >
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Contracts</h2>
          <p className="text-sm text-gray-500">View and manage your contracts</p>
        </Link>
        <Link
          to="/templates"
          className="block p-6 bg-white rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition"
        >
          <h2 className="text-lg font-semibold text-gray-900 mb-1">Templates</h2>
          <p className="text-sm text-gray-500">Browse templates to create contracts</p>
        </Link>
      </div>

      {backendUser?.contractsRemaining !== undefined && (
        <p className="mt-6 text-sm text-gray-500">
          Contracts remaining: {backendUser.contractsRemaining}
        </p>
      )}
    </div>
  )
}
