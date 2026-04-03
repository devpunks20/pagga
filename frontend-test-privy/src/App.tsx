import { usePrivy } from '@privy-io/react-auth'
import PrivyAuth from './components/PrivyAuth'
import './App.css'

function App() {
  const { ready, authenticated, user } = usePrivy()

  if (!ready) {
    return (
      <div className="container">
        <div className="loading">Initializing Privy...</div>
      </div>
    )
  }

  return (
    <div className="container">
      <h1>Privy Authentication Test</h1>
      <p className="subtitle">Test authentication with Pagga backend</p>
      
      {authenticated && user && (
        <div className="user-info">
          <h3>Privy User Info</h3>
          <p><strong>User ID:</strong> <code>{user.id}</code></p>
          <p><strong>Email:</strong> <code>{user.email?.address || 'N/A'}</code></p>
          <p><strong>Wallet:</strong> <code>{user.wallet?.address || 'N/A'}</code></p>
        </div>
      )}
      
      <PrivyAuth />
    </div>
  )
}

export default App
