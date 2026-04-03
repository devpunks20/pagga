import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import type { Contract, ContractParty } from '@/types/contract'
import type { UserSignature } from '@/api/contracts'

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11 },
  title: { fontSize: 18, marginBottom: 20, borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingBottom: 10 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 10, fontWeight: 'bold', marginBottom: 12, color: '#6b7280' },
  partyRow: { marginBottom: 8, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: '#e5e7eb' },
  partyId: { fontWeight: 'bold', marginBottom: 4 },
  paramRow: { marginBottom: 4, flexDirection: 'row' },
  paramKey: { width: 120, color: '#6b7280' },
  paramValue: { flex: 1 },
  signatureRow: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#e5e7eb', fontSize: 9, color: '#6b7280' },
})

function getPartyParams(party: ContractParty): Record<string, unknown> {
  if (!party?.parameters) return {}
  const p = party.parameters as { data?: Record<string, unknown> }
  return (p?.data || p) as Record<string, unknown>
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    return iso
  }
}

function getPartySignature(signatures: UserSignature[] | undefined, partyId: string): UserSignature | undefined {
  if (!signatures?.length) return undefined
  return signatures.find((s) => s.userId?.toLowerCase() === partyId?.toLowerCase() || s.userId === partyId)
}

interface ContractPdfDocumentProps {
  contract: Contract
  signatures?: UserSignature[]
}

export function ContractPdfDocument({ contract, signatures }: ContractPdfDocumentProps) {
  const title =
    (contract.metadata as { title?: string })?.title ||
    (contract.parameters as { title?: string })?.title ||
    `Contract ${contract.externalId.slice(0, 8)}`
  const parties = contract.parties || []
  const params = (contract.parameters as Record<string, unknown>) || {}
  const paramEntries = Object.entries(params).filter(
    ([k]) => !['title', 'documentHash', 'Data'].includes(k) && params[k] != null && typeof params[k] !== 'object'
  )

  const dataParams = params.Data as Record<string, unknown> | undefined
  const dataEntries = dataParams ? Object.entries(dataParams).filter(([k]) => k !== 'documentHash') : []

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>

        {parties.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PARTIES</Text>
            {parties.map((party) => {
              const sig = getPartySignature(signatures ?? [], party.partyId)
              return (
                <View key={party.partyId} style={styles.partyRow}>
                  <Text style={styles.partyId}>
                    {party.partyId}
                    {party.roleName ? ` (${party.roleName})` : ''}
                  </Text>
                  {Object.entries(getPartyParams(party)).map(([k, v]) => (
                    <Text key={k}>
                      {k}: {formatValue(v)}
                    </Text>
                  ))}
                  {sig?.signedAt && (
                    <Text style={styles.signatureRow}>Signed: {formatDate(sig.signedAt)}</Text>
                  )}
                </View>
              )
            })}
          </View>
        )}

        {(paramEntries.length > 0 || dataEntries.length > 0) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PARAMETERS</Text>
            {paramEntries.map(([key, value]) => (
              <View key={key} style={styles.paramRow}>
                <Text style={styles.paramKey}>{key}:</Text>
                <Text style={styles.paramValue}>{formatValue(value)}</Text>
              </View>
            ))}
            {dataEntries.map(([key, value]) => (
              <View key={`data-${key}`} style={styles.paramRow}>
                <Text style={styles.paramKey}>{key}:</Text>
                <Text style={styles.paramValue}>{formatValue(value)}</Text>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  )
}
