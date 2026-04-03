import { Link } from 'react-router-dom'
import type { Template } from '@/types/template'

interface Props {
  template: Template
}

export default function TemplateCard({ template }: Props) {
  return (
    <Link
      to={`/contracts/create/${template.externalId}`}
      className="block px-4 py-6 rounded-[20px] bg-[var(--color-bg-secondary)] border border-[var(--color-border)] hover:border-[var(--color-step-active)] hover:shadow-md transition-all cursor-pointer"
    >
      <div className="flex items-start gap-4">
        <div className="w-9 h-10 flex items-center justify-center text-3xl leading-none flex-shrink-0">
          {template.emoji || '📄'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-[var(--color-text-dark)] text-lg leading-tight">
            {template.title || template.name}
          </p>
          {template.description && (
            <p className="text-sm text-[var(--color-text-secondary)] mt-1 line-clamp-2">
              {template.description}
            </p>
          )}
        </div>
        <svg
          className="w-5 h-5 text-[var(--color-text-secondary)] flex-shrink-0 mt-0.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </Link>
  )
}
