import { useState } from 'react'

interface Props {
  onSend: (recipientEmails: string[], message?: string, ttlDays?: number) => void
  onClose: () => void
  isMobile?: boolean
  initialEmails?: string[]
}

export default function SendForSigningModal({ onSend, onClose, isMobile, initialEmails }: Props) {
  const [emails, setEmails] = useState(
    initialEmails?.length ? initialEmails.join(', ') : ''
  )
  const [message, setMessage] = useState('')
  const [ttlDays, setTtlDays] = useState(7)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const recipientEmails = emails
      .split(/[,\s]+/)
      .map((e) => e.trim())
      .filter(Boolean)
    if (recipientEmails.length) {
      onSend(recipientEmails, message || undefined, ttlDays)
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 sm:p-0" onClick={onClose}>
      <div
        className={`w-full max-w-md max-h-[90vh] overflow-y-auto relative bg-white shadow-xl ${
          isMobile ? 'rounded-t-2xl p-6' : 'rounded-xl p-6'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Send for Signing</h3>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Recipient emails (comma-separated)
              </label>
              <textarea
                value={emails}
                onChange={(e) => setEmails(e.target.value)}
                placeholder="email1@example.com, email2@example.com"
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message (optional)</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Link valid for (days)</label>
              <input
                type="number"
                value={ttlDays}
                onChange={(e) => setTtlDays(parseInt(e.target.value, 10) || 7)}
                min={1}
                max={365}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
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
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
