import type { Question, PartyQuestions } from '@/types/template'

export interface StepData {
  type: 'parties' | 'question'
  title: string
  description?: string
  question?: Question
}

function getQuestionsFromTemplate(questions: PartyQuestions | Record<string, unknown> | undefined): Question[] {
  if (!questions) return []
  const q = questions as PartyQuestions
  if (Array.isArray(q.party1)) {
    const party2 = Array.isArray(q.party2) ? q.party2 : []
    return [...q.party1, ...party2]
  }
  return []
}

export function createFormSteps(questions: PartyQuestions | Record<string, unknown> | undefined): StepData[] {
  const steps: StepData[] = [
    {
      type: 'parties',
      title: 'Select Contract Parties',
      description: 'Choose the parties involved in this contract',
    },
  ]

  const questionList = getQuestionsFromTemplate(questions)
  questionList.forEach((question) => {
    steps.push({
      type: 'question',
      question,
      title: question.title,
      description: question.description ?? undefined,
    })
  })

  return steps
}
