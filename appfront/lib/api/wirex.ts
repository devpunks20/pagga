import apiClient from './client';
import { sandboxService, isSandboxMode, enableSandbox } from './wirex-sandbox';
import type {
  WirexUserStatus,
  WirexCard,
  WirexCardDetails,
  WirexCardFees,
  WirexCardTransaction,
  WirexBankAccount,
  WirexActivity,
  Wirex3DSRequest,
  WirexWallet,
  WirexRate,
  WirexRecipient,
  WirexDeliveryCountry,
  WirexDeliveryMethod,
  CreateVirtualCardRequest,
  CreatePlasticCardRequest,
  SetCardLimitRequest,
  ActivateCardRequest,
  CreateBankAccountRequest,
  BankTransferRequest,
  BankTransferEstimate,
  CreateRecipientRequest,
} from '@/lib/types/wirex';

/**
 * Auto-fallback wrapper.
 * If sandbox mode is active, or if the real API returns 404/503/network error,
 * we transparently switch to the local sandbox implementation.
 */
async function live<T>(
  realFn: () => Promise<T>,
  sandboxFn: () => Promise<T>,
): Promise<T> {
  if (isSandboxMode()) return sandboxFn();
  try {
    return await realFn();
  } catch (err: any) {
    const status = err?.status ?? err?.response?.status;
    if (status === 404 || status === 503 || err?.code === 'network_error') {
      enableSandbox();
      console.info('[pagga] Backend unreachable — sandbox mode enabled');
      return sandboxFn();
    }
    throw err;
  }
}

export const wirexService = {
  // ── User & KYC ──
  createOrGetUser: (): Promise<WirexUserStatus> =>
    live(() => apiClient.post('/wirex/user'), () => sandboxService.createOrGetUser()),

  getUserStatus: (): Promise<WirexUserStatus> =>
    live(() => apiClient.get('/wirex/user/status'), () => sandboxService.getUserStatus()),

  updateAAWallet: (address: string): Promise<{ status: string; address: string }> =>
    live(() => apiClient.put('/wirex/user/aa-wallet', { address }), () => sandboxService.updateAAWallet(address)),

  startKYC: (): Promise<{ url: string }> =>
    live(() => apiClient.post('/wirex/kyc/start'), () => sandboxService.startKYC()),

  getKYCSharingToken: (): Promise<{ token: string }> =>
    live(() => apiClient.get('/wirex/kyc/sharing-token'), () => sandboxService.getKYCSharingToken()),

  setKYCSharingToken: (token: string): Promise<{ status: string }> =>
    live(() => apiClient.post('/wirex/kyc/sharing-token', { token }), () => sandboxService.setKYCSharingToken()),

  // ── Cards ──
  getCards: (): Promise<{ cards: WirexCard[] }> =>
    live(() => apiClient.get('/wirex/cards'), () => sandboxService.getCards()),

  createVirtualCard: (data: CreateVirtualCardRequest): Promise<{ card: WirexCard }> =>
    live(() => apiClient.post('/wirex/cards/virtual', data), () => sandboxService.createVirtualCard(data)),

  createPlasticCard: (data: CreatePlasticCardRequest): Promise<{ card: WirexCard }> =>
    live(() => apiClient.post('/wirex/cards/plastic', data), () => sandboxService.createPlasticCard(data)),

  activateCard: (id: string, data: ActivateCardRequest): Promise<{ status: string }> =>
    live(() => apiClient.put(`/wirex/cards/${id}/activate`, data), () => sandboxService.activateCard(id)),

  blockCard: (id: string): Promise<{ status: string }> =>
    live(() => apiClient.put(`/wirex/cards/${id}/block`), () => sandboxService.blockCard(id)),

  unblockCard: (id: string): Promise<{ status: string }> =>
    live(() => apiClient.put(`/wirex/cards/${id}/unblock`), () => sandboxService.unblockCard(id)),

  closeCard: (id: string): Promise<{ status: string }> =>
    live(() => apiClient.put(`/wirex/cards/${id}/close`), () => sandboxService.closeCard(id)),

  setCardLimit: (id: string, data: SetCardLimitRequest): Promise<{ status: string }> =>
    live(() => apiClient.put(`/wirex/cards/${id}/limit`, data), () => sandboxService.setCardLimit(id, data)),

  setCardName: (id: string, name: string): Promise<{ status: string }> =>
    live(() => apiClient.put(`/wirex/cards/${id}/name`, { name }), () => sandboxService.setCardName(id, name)),

  getCardDetails: (id: string): Promise<WirexCardDetails> =>
    live(() => apiClient.post(`/wirex/cards/${id}/details`), () => sandboxService.getCardDetails(id)),

  getCardPin: (id: string): Promise<{ pin: string }> =>
    live(() => apiClient.post(`/wirex/cards/${id}/pin`), () => sandboxService.getCardPin(id)),

  getCardFees: (cardType: string, country: string): Promise<WirexCardFees> =>
    live(() => apiClient.get(`/wirex/cards/fees/${cardType}/${country}`), () => sandboxService.getCardFees(cardType)),

  getCardTransactions: (): Promise<{ transactions: WirexCardTransaction[] }> =>
    live(() => apiClient.get('/wirex/cards/transactions'), () => sandboxService.getCardTransactions()),

  // ── 3DS ──
  get3DSRequests: (): Promise<{ requests: Wirex3DSRequest[] }> =>
    live(() => apiClient.get('/wirex/3ds/requests'), () => sandboxService.get3DSRequests()),

  approve3DS: (id: string): Promise<{ status: string }> =>
    live(() => apiClient.post(`/wirex/3ds/requests/${id}/approve`), () => sandboxService.approve3DS(id)),

  decline3DS: (id: string): Promise<{ status: string }> =>
    live(() => apiClient.post(`/wirex/3ds/requests/${id}/decline`), () => sandboxService.decline3DS(id)),

  // ── Bank ──
  getBankAccounts: (): Promise<{ accounts: WirexBankAccount[] }> =>
    live(() => apiClient.get('/wirex/bank/accounts'), () => sandboxService.getBankAccounts()),

  createBankAccount: (data: CreateBankAccountRequest): Promise<{ account: WirexBankAccount }> =>
    live(() => apiClient.post('/wirex/bank/accounts', data), () => sandboxService.createBankAccount(data)),

  initiateBankTransfer: (data: BankTransferRequest): Promise<{ id: string; status: string }> =>
    live(() => apiClient.post('/wirex/bank/transfer', data), () => sandboxService.initiateBankTransfer(data)),

  estimateBankTransfer: (data: BankTransferRequest): Promise<BankTransferEstimate> =>
    live(() => apiClient.post('/wirex/bank/transfer/estimate', data), () => sandboxService.estimateBankTransfer(data)),

  // ── Activity ──
  getActivityFeed: (): Promise<{ activities: WirexActivity[] }> =>
    live(() => apiClient.get('/wirex/activity'), () => sandboxService.getActivityFeed()),

  getActivityDetail: (id: string): Promise<WirexActivity> =>
    live(() => apiClient.get(`/wirex/activity/${id}`), () => sandboxService.getActivityDetail(id)),

  // ── Wallet ──
  getWallet: (): Promise<WirexWallet> =>
    live(() => apiClient.get('/wirex/wallet'), () => sandboxService.getWallet()),

  getWallets: (): Promise<{ wallets: WirexWallet[] }> =>
    live(() => apiClient.get('/wirex/wallets'), () => sandboxService.getWallets()),

  // ── Rates ──
  getRates: (): Promise<{ rates: WirexRate[] }> =>
    live(() => apiClient.get('/wirex/rates'), () => sandboxService.getRates()),

  // ── Recipients ──
  getRecipients: (): Promise<{ recipients: WirexRecipient[] }> =>
    live(() => apiClient.get('/wirex/recipients'), () => sandboxService.getRecipients()),

  createRecipient: (data: CreateRecipientRequest): Promise<{ recipient: WirexRecipient }> =>
    live(() => apiClient.post('/wirex/recipients', data), () => sandboxService.createRecipient(data)),

  // ── Delivery ──
  getDeliveryCountries: (): Promise<{ countries: WirexDeliveryCountry[] }> =>
    live(() => apiClient.get('/wirex/delivery/countries'), () => sandboxService.getDeliveryCountries()),

  getDeliveryMethods: (country: string): Promise<{ methods: WirexDeliveryMethod[] }> =>
    live(() => apiClient.get(`/wirex/delivery/methods/${country}`), () => sandboxService.getDeliveryMethods(country)),

  // ── SMS Confirmation ──
  sendSMSCode: (phone: string): Promise<{ status: string }> =>
    live(() => apiClient.post('/wirex/confirmation/sms', { phone }), () => sandboxService.sendSMSCode(phone)),

  verifySMSCode: (phone: string, code: string): Promise<{ status: string }> =>
    live(() => apiClient.post('/wirex/confirmation/sms-verify', { phone, code }), () => sandboxService.verifySMSCode(phone, code)),

  // ── Sandbox helpers (exposed for UI) ──
  isSandbox: () => isSandboxMode(),
  exitSandbox: () => {
    disableSandbox();
    // Clear seeded data so real data loads fresh
    ['pagga_sandbox_status','pagga_sandbox_cards','pagga_sandbox_transactions',
     'pagga_sandbox_accounts','pagga_sandbox_activity','pagga_sandbox_recipients',
     'pagga_sandbox_kyc_started'].forEach(k => localStorage.removeItem(k));
  },
};

function disableSandbox() {
  if (typeof window !== 'undefined') localStorage.removeItem('pagga_sandbox_enabled');
}
