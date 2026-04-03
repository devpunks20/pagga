import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/app/providers/AuthProvider'

export default function AuthPage() {
  const { isAuthenticated, login, isLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/home', { replace: true })
    }
  }, [isAuthenticated, navigate])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-pulse text-gray-500">Initializing...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Sign in to Pagga</h1>
        <p className="text-gray-600 mb-8">Use Privy to authenticate</p>
        <button
          onClick={login}
          className="w-full py-3 px-4 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700"
        >
          Login with Privy
        </button>
        <Link to="/" className="block mt-6 text-sm text-gray-500 hover:text-gray-700">
          Back to home
        </Link>
      </div>
    </div>
  )
}
