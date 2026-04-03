import { useState, useEffect } from 'react'
import TemplateCard from '@/components/TemplateCard'
import * as templatesApi from '@/api/templates'
import type { Template } from '@/types/template'

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    templatesApi
      .getAll()
      .then(setTemplates)
      .catch(() => setTemplates([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <h1 className="text-2xl font-bold text-[var(--color-text-dark)] mb-6">Choose contract type</h1>

      {loading ? (
        <div className="flex justify-center py-12 text-[var(--color-text-secondary)]">Loading...</div>
      ) : templates.length === 0 ? (
        <div className="p-8 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] text-center text-[var(--color-text-secondary)]">
          No templates available.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {templates.map((t) => (
            <TemplateCard key={t.externalId} template={t} />
          ))}
        </div>
      )}
    </div>
  )
}
