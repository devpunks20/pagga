import { Buffer } from 'buffer'

// Polyfill Buffer for browser environment (required by Privy SDK and other libraries)
if (typeof window !== 'undefined') {
  ;(window as unknown as { Buffer: typeof Buffer }).Buffer = Buffer
  ;(globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer
}
