import { useCallback, useState } from 'react'
import { useSignMessage, useWallets } from '@privy-io/react-auth'
import { sign as signContractApi } from '@/api/contracts'

export function usePrivySigning() {
  const { signMessage } = useSignMessage()
  const { wallets } = useWallets()
  const [isSigning, setIsSigning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signDocumentHash = useCallback(
    async (contractId: string, fileHash: string): Promise<boolean> => {
      setIsSigning(true)
      setError(null)
      try {
        const wallet = wallets?.[0]
        if (!wallet?.address) {
          setError('Connect a wallet to sign')
          return false
        }
        const signOptions = { address: wallet.address }
        const { signature } = await signMessage(
          { message: fileHash },
          signOptions as { address: string } | undefined
        )
        if (!signature) {
          setError('Signing was cancelled')
          return false
        }
        await signContractApi(contractId, {
          fileHash,
          signatureData: signature,
        })
        return true
      } catch (err: unknown) {
        const axiosErr = err as { response?: { data?: { error?: string; message?: string } }; message?: string }
        const msg =
          axiosErr?.response?.data?.error === 'email_not_verified'
            ? 'Verify your email to sign contracts'
            : axiosErr?.response?.data?.message ||
              axiosErr?.response?.data?.error ||
              (err instanceof Error ? err.message : 'Signing failed')
        setError(msg)
        return false
      } finally {
        setIsSigning(false)
      }
    },
    [signMessage, wallets]
  )

  return { signDocumentHash, isSigning, error }
}
