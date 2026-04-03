'use client';

import { useState, useCallback } from 'react';
import { useWallets } from '@privy-io/react-auth';
import { createPublicClient, http } from 'viem';
import { baseSepolia } from 'viem/chains';
import { wirexService } from '@/lib/api/wirex';
import { isSandboxMode } from '@/lib/api/wirex-sandbox';

// Wirex Pay / ZeroDev configuration for Base Sepolia
const ZERODEV_PROJECT_ID =
  process.env.NEXT_PUBLIC_WIREX_ZERODEV_PROJECT_ID ||
  '925ce92a-ffec-4e52-a700-1b1e5021ea4b';
const ZERODEV_RPC = `https://rpc.zerodev.app/api/v3/${ZERODEV_PROJECT_ID}/chain/84532`;
const CONTRACT_REGISTRY =
  process.env.NEXT_PUBLIC_WIREX_CONTRACT_REGISTRY ||
  '0xC801a0f38E20500B5840c4927553b3409890bc3c';
const PARTNER_ID =
  process.env.NEXT_PUBLIC_WIREX_PARTNER_ID ||
  '0x00000000000000000000000000000001';

export type OnboardingStep =
  | 'idle'
  | 'creating_wallet'
  | 'installing_modules'
  | 'registering'
  | 'saving'
  | 'complete'
  | 'error';

export interface UseWirexOnboardingReturn {
  step: OnboardingStep;
  aaWalletAddress: string | null;
  error: string | null;
  createAAWallet: () => Promise<string | null>;
  reset: () => void;
}

/**
 * Hook that manages the Wirex Pay on-chain AA wallet creation flow.
 *
 * Flow:
 * 1. Get Privy embedded Ethereum wallet as signer
 * 2. Create ZeroDev Kernel AA wallet on Base Sepolia
 * 3. Install ExecutionDelayPolicy and FundsManagementExecutor modules
 * 4. Register wallet in Wirex Accounts Contract with PartnerID
 * 5. Save AA wallet address to Pagga backend
 */
export function useWirexOnboarding(): UseWirexOnboardingReturn {
  const { wallets } = useWallets();
  const [step, setStep] = useState<OnboardingStep>('idle');
  const [aaWalletAddress, setAAWalletAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setStep('idle');
    setAAWalletAddress(null);
    setError(null);
  }, []);

  const createAAWallet = useCallback(async (): Promise<string | null> => {
    setError(null);
    setStep('creating_wallet');

    // Sandbox: skip ZeroDev, return a fake AA address immediately
    if (isSandboxMode()) {
      await new Promise(r => setTimeout(r, 600));
      setStep('installing_modules');
      await new Promise(r => setTimeout(r, 500));
      setStep('registering');
      await new Promise(r => setTimeout(r, 500));
      setStep('saving');
      const fakeAddress = '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      await wirexService.updateAAWallet(fakeAddress);
      setAAWalletAddress(fakeAddress);
      setStep('complete');
      return fakeAddress;
    }

    try {
      // Find the Privy embedded Ethereum wallet
      const embeddedWallet = wallets.find(
        (w) => w.walletClientType === 'privy' && w.chainId?.includes('84532')
      ) || wallets.find((w) => w.walletClientType === 'privy');

      if (!embeddedWallet) {
        throw new Error('No Privy embedded wallet found. Please ensure you are logged in.');
      }

      // Switch wallet to Base Sepolia
      await embeddedWallet.switchChain(baseSepolia.id);

      // Get EIP-1193 provider from Privy wallet
      const provider = await embeddedWallet.getEthereumProvider();

      // Dynamically import ZeroDev SDK to avoid SSR issues
      const { createKernelAccount, createKernelAccountClient, createZeroDevPaymasterClient } =
        await import('@zerodev/sdk');
      const { signerToEcdsaValidator } = await import('@zerodev/ecdsa-validator');
      const { toPermissionValidator } = await import('@zerodev/permissions');
      const { toSudoPolicy } = await import('@zerodev/permissions/policies');
      const { createWalletClient, custom } = await import('viem');
      const { KERNEL_V3_1 } = await import('@zerodev/sdk/constants');

      // Create viem wallet client from Privy provider
      const walletClient = createWalletClient({
        chain: baseSepolia,
        transport: custom(provider),
      });

      const [address] = await walletClient.getAddresses();

      // Create ECDSA validator (signer)
      const publicClient = createPublicClient({
        chain: baseSepolia,
        transport: http(ZERODEV_RPC),
      });

      const ecdsaValidator = await signerToEcdsaValidator(publicClient, {
        signer: { type: 'local', address, signMessage: walletClient.signMessage } as any,
        kernelVersion: KERNEL_V3_1,
        entryPoint: { address: '0x0000000071727De22E5E9d8BAf0edAc6f37da032', version: '0.7' } as any,
      });

      // Create the AA (Kernel) account
      const kernelAccount = await createKernelAccount(publicClient, {
        plugins: { sudo: ecdsaValidator },
        kernelVersion: KERNEL_V3_1,
        entryPoint: { address: '0x0000000071727De22E5E9d8BAf0edAc6f37da032', version: '0.7' } as any,
      });

      const aaAddress = kernelAccount.address;

      // Install modules
      setStep('installing_modules');

      const paymasterClient = createZeroDevPaymasterClient({
        chain: baseSepolia,
        transport: http(ZERODEV_RPC),
      });

      const kernelClient = createKernelAccountClient({
        account: kernelAccount,
        chain: baseSepolia,
        bundlerTransport: http(ZERODEV_RPC),
        paymaster: paymasterClient,
      });

      // Read Contract Registry to get module addresses
      const { encodeFunctionData } = await import('viem');

      const REGISTRY_ABI = [
        {
          name: 'getExecutionDelayPolicy',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address' }],
        },
        {
          name: 'getFundsManagementExecutor',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address' }],
        },
        {
          name: 'getAccountsContract',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address' }],
        },
      ] as const;

      const [delayPolicyAddr, executorAddr, accountsContractAddr] = await Promise.all([
        publicClient.readContract({
          address: CONTRACT_REGISTRY as `0x${string}`,
          abi: REGISTRY_ABI,
          functionName: 'getExecutionDelayPolicy',
        }),
        publicClient.readContract({
          address: CONTRACT_REGISTRY as `0x${string}`,
          abi: REGISTRY_ABI,
          functionName: 'getFundsManagementExecutor',
        }),
        publicClient.readContract({
          address: CONTRACT_REGISTRY as `0x${string}`,
          abi: REGISTRY_ABI,
          functionName: 'getAccountsContract',
        }),
      ]);

      // Install ExecutionDelayPolicy module
      const INSTALL_MODULE_ABI = [
        {
          name: 'installModule',
          type: 'function',
          stateMutability: 'nonpayable',
          inputs: [
            { name: 'moduleTypeId', type: 'uint256' },
            { name: 'module', type: 'address' },
            { name: 'initData', type: 'bytes' },
          ],
          outputs: [],
        },
      ] as const;

      // Module type: 1 = validator, 2 = executor
      const installDelay = encodeFunctionData({
        abi: INSTALL_MODULE_ABI,
        functionName: 'installModule',
        args: [1n, delayPolicyAddr, '0x'],
      });

      const installExecutor = encodeFunctionData({
        abi: INSTALL_MODULE_ABI,
        functionName: 'installModule',
        args: [2n, executorAddr, '0x'],
      });

      // Install both modules sequentially
      await kernelClient.sendTransaction({
        to: aaAddress as `0x${string}`,
        data: installDelay,
      });
      await kernelClient.sendTransaction({
        to: aaAddress as `0x${string}`,
        data: installExecutor,
      });

      // Register in Accounts Contract
      setStep('registering');

      const ACCOUNTS_ABI = [
        {
          name: 'createUserAccountWithWallet',
          type: 'function',
          stateMutability: 'nonpayable',
          inputs: [{ name: 'partnerId', type: 'bytes32' }],
          outputs: [],
        },
      ] as const;

      const registerData = encodeFunctionData({
        abi: ACCOUNTS_ABI,
        functionName: 'createUserAccountWithWallet',
        args: [PARTNER_ID as `0x${string}`],
      });

      await kernelClient.sendTransaction({
        to: accountsContractAddr as `0x${string}`,
        data: registerData,
      });

      // Save AA wallet address to Pagga backend
      setStep('saving');
      await wirexService.updateAAWallet(aaAddress);

      setAAWalletAddress(aaAddress);
      setStep('complete');
      return aaAddress;
    } catch (err: any) {
      const message = err?.message || 'Failed to create AA wallet';
      setError(message);
      setStep('error');
      console.error('Wirex onboarding error:', err);
      return null;
    }
  }, [wallets]);

  return { step, aaWalletAddress, error, createAAWallet, reset };
}
