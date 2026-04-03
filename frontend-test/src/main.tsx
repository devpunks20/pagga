// Import polyfills FIRST - must be before any other imports that might use Buffer
import './polyfills'

import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from '@/app/App'
import { PrivyProvider } from '@/app/providers/PrivyProvider'
import { AuthProvider } from '@/app/providers/AuthProvider'
import '@/index.css'

// Блокировка аналитических запросов Privy для предотвращения CORS ошибок
if (typeof window !== 'undefined') {
  const originalError = console.error
  console.error = (...args: unknown[]) => {
    const message = String(args[0] ?? '')
    if (
      message.includes('auth.privy.io') &&
      (message.includes('CORS') || message.includes('analytics_events'))
    ) {
      return
    }
    originalError.apply(console, args)
  }

  const originalFetch = window.fetch
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    let url = ''
    const input = args[0]
    if (typeof input === 'string') {
      url = input
    } else if (input instanceof Request) {
      url = input.url
    } else if (input instanceof URL) {
      url = input.toString()
    } else {
      url = (input as unknown as { url?: string })?.url ?? ''
    }

    if (url && url.includes('auth.privy.io') && url.includes('analytics_events')) {
      return Promise.reject(new Error('Privy analytics disabled'))
    }

    try {
      return await originalFetch.apply(window, args)
    } catch (error: unknown) {
      const err = error as { message?: string }
      if (
        err?.message?.includes('CORS') &&
        url &&
        url.includes('auth.privy.io')
      ) {
        return Promise.reject(new Error('Privy analytics CORS error (ignored)'))
      }
      throw error
    }
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename="/test-front">
      <PrivyProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </PrivyProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
