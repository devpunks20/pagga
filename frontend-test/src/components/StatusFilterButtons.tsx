type Category = 'drafts' | 'onSigning' | 'signed' | 'archived' | ''

interface Props {
  active: Category
  onChange: (category: Category) => void
}

const categories: { value: Category; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'drafts', label: 'Drafts' },
  { value: 'onSigning', label: 'On Signing' },
  { value: 'signed', label: 'Signed' },
  { value: 'archived', label: 'Archived' },
]

export default function StatusFilterButtons({ active, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map(({ value, label }) => (
        <button
          key={value || 'all'}
          onClick={() => onChange(value)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            active === value
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-gray-600 border border-gray-200 hover:border-indigo-300'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
