import type { CreateContractPartyInput } from '@/types/contract'

export interface PartiesFormData {
  party1Name?: string
  party1Email?: string
  party2Name?: string
  party2Email?: string
  party1Type?: string
  party2Type?: string
}

export interface BackendUser {
  id: number
  email?: string
  firstName?: string
  lastName?: string
  first_name?: string
  last_name?: string
}

function normalizeType(type?: string): string {
  if (!type) return 'individual'
  return type.toLowerCase()
}

export function convertPartiesToDto(
  partiesData: PartiesFormData,
  userProfile?: BackendUser | null
): CreateContractPartyInput[] {
  const parties: CreateContractPartyInput[] = []
  const answers = partiesData

  const party1Name =
    answers.party1Name ||
    [userProfile?.firstName || userProfile?.first_name, userProfile?.lastName || userProfile?.last_name]
      .filter(Boolean)
      .join(' ')
  const [party1FirstName, ...party1LastNameParts] = party1Name.split(' ')

  parties.push({
    partyId: answers.party1Email || userProfile?.email || '',
    parameters: {
      firstName: party1FirstName,
      lastName: party1LastNameParts.join(' ').trim(),
      email: answers.party1Email,
    },
    role: 1,
    type: normalizeType(answers.party1Type),
    levelName: 'Party 1',
  })

  const party2Name = answers.party2Name || ''
  const [party2FirstName, ...party2LastNameParts] = party2Name.split(' ')

  parties.push({
    partyId: answers.party2Email || '',
    parameters: {
      firstName: party2FirstName,
      lastName: party2LastNameParts.join(' ').trim(),
      email: answers.party2Email,
    },
    role: 2,
    type: normalizeType(answers.party2Type),
    levelName: 'Party 2',
  })

  return parties
}

export function extractSignatoriesIds(userProfile?: BackendUser | null): string[] {
  if (userProfile?.id) {
    return [userProfile.id.toString()]
  }
  return []
}
