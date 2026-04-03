import { useAuth } from '@/app/providers/AuthProvider'

export default function ProfilePage() {
  const { backendUser, user } = useAuth()

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Profile</h1>

      <div className="p-6 bg-white rounded-xl border border-gray-200 space-y-4">
        {backendUser && (
          <>
            <div>
              <p className="text-sm text-gray-500">User ID</p>
              <p className="font-medium text-gray-900">{backendUser.id}</p>
            </div>
            {backendUser.email && (
              <div>
                <p className="text-sm text-gray-500">Email</p>
                <p className="font-medium text-gray-900">{backendUser.email}</p>
              </div>
            )}
            {backendUser.contractsRemaining !== undefined && (
              <div>
                <p className="text-sm text-gray-500">Contracts remaining</p>
                <p className="font-medium text-gray-900">{backendUser.contractsRemaining}</p>
              </div>
            )}
          </>
        )}
        {user?.wallet?.address && (
          <div>
            <p className="text-sm text-gray-500">Wallet</p>
            <p className="font-mono text-sm text-gray-900 break-all">{user.wallet.address}</p>
          </div>
        )}
      </div>
    </div>
  )
}
