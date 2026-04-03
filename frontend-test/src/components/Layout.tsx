import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/app/providers/AuthProvider'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
}

const navLinks = [
  { to: '/home', label: 'Home' },
  { to: '/contracts', label: 'Contracts' },
  { to: '/templates', label: 'Templates' },
  { to: '/profile', label: 'Profile' },
]

export default function Layout({ children }: Props) {
  const { logout } = useAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <nav className="bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] sticky top-0 z-50">
        <div className="max-w-[400px] mx-auto sm:min-[768px]:max-w-[800px] min-[1024px]:max-w-[1200px] px-4">
          <div className="flex items-center justify-between h-14">
            <Link
              to="/home"
              className="text-xl font-semibold text-[var(--color-text-purple)] hover:opacity-90 transition-opacity"
            >
              Pagga
            </Link>

            {/* Desktop nav */}
            <div className="hidden md:flex items-center gap-6">
              {navLinks.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  className={`text-sm font-medium transition-colors ${
                    location.pathname === to
                      ? 'text-[var(--color-text-purple)]'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-purple)]'
                  }`}
                >
                  {label}
                </Link>
              ))}
              <button
                onClick={() => logout()}
                className="text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-warning)] transition-colors"
              >
                Logout
              </button>
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden p-2 rounded-xl hover:bg-[var(--color-bg-secondary)] transition-colors"
              aria-label="Toggle menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>

          {/* Mobile menu */}
          {menuOpen && (
            <div className="md:hidden py-4 border-t border-[var(--color-border)]">
              <div className="flex flex-col gap-2">
                {navLinks.map(({ to, label }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMenuOpen(false)}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      location.pathname === to
                        ? 'bg-[var(--color-bg-block)] text-[var(--color-text-purple)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-block)]'
                    }`}
                  >
                    {label}
                  </Link>
                ))}
                <button
                  onClick={() => {
                    logout()
                    setMenuOpen(false)
                  }}
                  className="px-3 py-2 rounded-xl text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-block)] text-left transition-colors"
                >
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>

      <main className="max-w-[400px] mx-auto sm:min-[768px]:max-w-[800px] min-[1024px]:max-w-[1200px] px-4 py-6">
        {children}
      </main>
    </div>
  )
}
