// Field types for quiz answers
export type FieldType =
  | 'input'
  | 'textarea'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'number'
  | 'email'
  | 'select'
  | 'currency'
  | 'text'
  | 'fieldset'
  | 'day'

export interface ValidationRule {
  maxLength?: { value: number }
  date?: { isPreviousEnabled?: boolean }
  email?: boolean
  required?: boolean
}

export interface Condition {
  field: string
  operator: '==' | '!=' | '>' | '<' | '>=' | '<=' | 'contains' | 'not_contains'
  value: string | number | boolean
}

export interface AnswerOption {
  value: string | number
  label: string
}

export interface Answer {
  id: number
  name: string
  type: FieldType
  label: string
  value: string | number
  placeholder?: string
  required: boolean
  conditions?: Condition[] | null
  validations?: ValidationRule
  description?: string
  options?: AnswerOption[]
}

export interface Question {
  id: number
  title: string
  description?: string | null
  immutable?: boolean
  answers: Answer[]
}

export interface PartyQuestions {
  party1: Question[]
  party2?: Question[]
}

export interface Template {
  id: number
  externalId: string
  name: string
  emoji?: string
  description?: string
  questions?: PartyQuestions | Record<string, unknown>
  tips?: Record<string, unknown>
  definitions?: Record<string, unknown>
  status?: string
  multipleParties?: boolean
  title: string
  parentId?: number
  createdAt: string
  updatedAt: string
}
