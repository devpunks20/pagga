/**
 * Pagga Cards — Sandbox Mode
 * Auto-activates when the real backend returns 404/503.
 * All data is stored in localStorage so it survives refreshes.
 */

import type {
  WirexUserStatus, WirexCard, WirexCardDetails, WirexCardFees,
  WirexCardTransaction, WirexBankAccount, WirexActivity,
  Wirex3DSRequest, WirexWallet, WirexRate, WirexRecipient,
  WirexDeliveryCountry, WirexDeliveryMethod,
  CreateVirtualCardRequest, CreatePlasticCardRequest,
  SetCardLimitRequest, CreateBankAccountRequest, BankTransferRequest,
  BankTransferEstimate, CreateRecipientRequest,
} from '@/lib/types/wirex';

// ── Persistence helpers ──────────────────────────────────────────────────────

const K = {
  enabled: 'pagga_sandbox_enabled',
  status: 'pagga_sandbox_status',
  cards: 'pagga_sandbox_cards',
  transactions: 'pagga_sandbox_transactions',
  accounts: 'pagga_sandbox_accounts',
  activity: 'pagga_sandbox_activity',
  recipients: 'pagga_sandbox_recipients',
  kycStarted: 'pagga_sandbox_kyc_started',
};

function load<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; }
  catch { return fallback; }
}
function save(key: string, v: unknown) {
  if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(v));
}
function delay<T>(ms: number, value: T): Promise<T> {
  return new Promise(r => setTimeout(() => r(value), ms));
}

// ── Sandbox mode flag ────────────────────────────────────────────────────────

export function isSandboxMode(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(K.enabled) === 'true';
}
export function enableSandbox() {
  if (typeof window !== 'undefined') localStorage.setItem(K.enabled, 'true');
}
export function disableSandbox() {
  if (typeof window !== 'undefined') localStorage.removeItem(K.enabled);
}

// ── Seed data ────────────────────────────────────────────────────────────────

function now(offsetMs = 0) {
  return new Date(Date.now() - offsetMs).toISOString();
}

const SEED_CARDS: WirexCard[] = [
  {
    id: 'card_s_001',
    last4: '4521',
    brand: 'Visa',
    status: 'active',
    currency: 'USD',
    label: 'Team Card',
    type: 'virtual',
    expiryMonth: 8,
    expiryYear: 2027,
    createdAt: now(604800000),
  },
  {
    id: 'card_s_002',
    last4: '7832',
    brand: 'Visa',
    status: 'active',
    currency: 'EUR',
    label: 'Europe Travel',
    type: 'virtual',
    expiryMonth: 3,
    expiryYear: 2026,
    createdAt: now(1209600000),
  },
];

const SEED_TRANSACTIONS: WirexCardTransaction[] = [
  { id: 'tx_s_001', cardId: 'card_s_001', merchantName: 'Vercel', amount: '20.00', currency: 'USD', status: 'completed', createdAt: now(86400000) },
  { id: 'tx_s_002', cardId: 'card_s_001', merchantName: 'GitHub', amount: '4.00', currency: 'USD', status: 'completed', createdAt: now(172800000) },
  { id: 'tx_s_003', cardId: 'card_s_001', merchantName: 'AWS', amount: '156.32', currency: 'USD', status: 'completed', createdAt: now(259200000) },
  { id: 'tx_s_004', cardId: 'card_s_002', merchantName: 'Figma', amount: '15.00', currency: 'EUR', status: 'completed', createdAt: now(345600000) },
  { id: 'tx_s_005', cardId: 'card_s_002', merchantName: 'Linear', amount: '8.00', currency: 'EUR', status: 'completed', createdAt: now(432000000) },
];

const SEED_ACCOUNTS: WirexBankAccount[] = [
  {
    id: 'acc_s_001',
    iban: 'GB82WEST12345698765432',
    sortCode: '12-34-56',
    accountNumber: '98765432',
    currency: 'GBP',
    status: 'active',
    type: 'current',
    createdAt: now(604800000),
  },
];

const SEED_ACTIVITY: WirexActivity[] = [
  { id: 'act_s_001', type: 'debit', amount: '20.00', currency: 'USD', description: 'Card payment · Vercel', status: 'completed', createdAt: now(86400000) },
  { id: 'act_s_002', type: 'credit', amount: '1000.00', currency: 'GBP', description: 'Bank transfer received', status: 'completed', createdAt: now(172800000) },
];

// ── Seed helpers ─────────────────────────────────────────────────────────────

function ensureSeedCards() {
  if (!load(K.cards, null)) save(K.cards, SEED_CARDS);
  if (!load(K.transactions, null)) save(K.transactions, SEED_TRANSACTIONS);
  if (!load(K.accounts, null)) save(K.accounts, SEED_ACCOUNTS);
  if (!load(K.activity, null)) save(K.activity, SEED_ACTIVITY);
}

// ── Sandbox service ──────────────────────────────────────────────────────────

const INITIAL_STATUS: WirexUserStatus = { onboarded: false, kycStatus: 'none' };

export const sandboxService = {
  // User & KYC
  createOrGetUser(): Promise<WirexUserStatus> {
    const status: WirexUserStatus = { ...load(K.status, INITIAL_STATUS), onboarded: true, kycStatus: 'none', wirexUserId: 'sandbox_user_001' };
    save(K.status, status);
    return delay(600, status);
  },

  getUserStatus(): Promise<WirexUserStatus> {
    const stored = load<WirexUserStatus>(K.status, INITIAL_STATUS);
    // Auto-approve KYC if user clicked through
    if (stored.onboarded && load(K.kycStarted, false)) {
      const verified: WirexUserStatus = { ...stored, kycStatus: 'verified' };
      save(K.status, verified);
      localStorage.removeItem(K.kycStarted);
      ensureSeedCards();
      return delay(400, verified);
    }
    return delay(300, stored);
  },

  updateAAWallet(address: string): Promise<{ status: string; address: string }> {
    const status = { ...load<WirexUserStatus>(K.status, INITIAL_STATUS), aaWalletAddress: address };
    save(K.status, status);
    return delay(400, { status: 'ok', address });
  },

  startKYC(): Promise<{ url: string }> {
    // Mark KYC as started so getUserStatus will auto-approve next call
    save(K.kycStarted, true);
    return delay(400, { url: 'https://sandbox.kyc.pagga.io/verify' });
  },

  getKYCSharingToken: () => delay(300, { token: 'sandbox_sharing_token' }),
  setKYCSharingToken: () => delay(300, { status: 'ok' }),

  // Cards
  getCards(): Promise<{ cards: WirexCard[] }> {
    return delay(400, { cards: load(K.cards, []) });
  },

  createVirtualCard(data: CreateVirtualCardRequest): Promise<{ card: WirexCard }> {
    const cards = load<WirexCard[]>(K.cards, []);
    const card: WirexCard = {
      id: `card_s_${Date.now()}`,
      last4: String(Math.floor(1000 + Math.random() * 9000)),
      brand: 'Visa',
      status: 'active',
      currency: data.currency,
      label: data.label || 'New Card',
      type: 'virtual',
      expiryMonth: new Date().getMonth() + 1,
      expiryYear: new Date().getFullYear() + 3,
      createdAt: new Date().toISOString(),
    };
    save(K.cards, [card, ...cards]);
    return delay(900, { card });
  },

  createPlasticCard(data: CreatePlasticCardRequest): Promise<{ card: WirexCard }> {
    const cards = load<WirexCard[]>(K.cards, []);
    const card: WirexCard = {
      id: `card_s_${Date.now()}`,
      last4: String(Math.floor(1000 + Math.random() * 9000)),
      brand: 'Visa',
      status: 'pending',
      currency: data.currency,
      label: data.label || 'Physical Card',
      type: 'plastic',
      expiryMonth: new Date().getMonth() + 1,
      expiryYear: new Date().getFullYear() + 3,
      createdAt: new Date().toISOString(),
    };
    save(K.cards, [card, ...cards]);
    return delay(1100, { card });
  },

  activateCard(id: string): Promise<{ status: string }> {
    const cards = load<WirexCard[]>(K.cards, []);
    save(K.cards, cards.map(c => c.id === id ? { ...c, status: 'active' } : c));
    return delay(500, { status: 'ok' });
  },

  blockCard(id: string): Promise<{ status: string }> {
    const cards = load<WirexCard[]>(K.cards, []);
    save(K.cards, cards.map(c => c.id === id ? { ...c, status: 'blocked' } : c));
    return delay(500, { status: 'ok' });
  },

  unblockCard(id: string): Promise<{ status: string }> {
    const cards = load<WirexCard[]>(K.cards, []);
    save(K.cards, cards.map(c => c.id === id ? { ...c, status: 'active' } : c));
    return delay(500, { status: 'ok' });
  },

  closeCard(id: string): Promise<{ status: string }> {
    const cards = load<WirexCard[]>(K.cards, []);
    save(K.cards, cards.map(c => c.id === id ? { ...c, status: 'closed' } : c));
    return delay(600, { status: 'ok' });
  },

  setCardLimit(id: string, data: SetCardLimitRequest): Promise<{ status: string }> {
    const cards = load<WirexCard[]>(K.cards, []);
    save(K.cards, cards.map(c => c.id === id ? { ...c, limit: data } : c));
    return delay(400, { status: 'ok' });
  },

  setCardName(id: string, name: string): Promise<{ status: string }> {
    const cards = load<WirexCard[]>(K.cards, []);
    save(K.cards, cards.map(c => c.id === id ? { ...c, label: name } : c));
    return delay(400, { status: 'ok' });
  },

  getCardDetails(id: string): Promise<WirexCardDetails> {
    const cards = load<WirexCard[]>(K.cards, []);
    const card = cards.find(c => c.id === id);
    const details: WirexCardDetails = {
      cardNumber: `4111111111${card?.last4 ?? '0000'}`,
      cvv: String(Math.floor(100 + Math.random() * 900)),
      expiryMonth: card?.expiryMonth ?? 8,
      expiryYear: card?.expiryYear ?? 2027,
    };
    return delay(600, details);
  },

  getCardPin: (id: string) => delay(500, { pin: '1234' }),

  getCardFees(cardType: string): Promise<WirexCardFees> {
    return delay(300, { issuanceFee: cardType === 'plastic' ? '9.99' : '0.00', monthlyFee: '0.00', currency: 'USD' });
  },

  getCardTransactions(): Promise<{ transactions: WirexCardTransaction[] }> {
    return delay(400, { transactions: load(K.transactions, []) });
  },

  // 3DS
  get3DSRequests: () => delay(300, { requests: [] as Wirex3DSRequest[] }),
  approve3DS: (id: string) => delay(400, { status: 'approved' }),
  decline3DS: (id: string) => delay(400, { status: 'declined' }),

  // Bank
  getBankAccounts(): Promise<{ accounts: WirexBankAccount[] }> {
    return delay(400, { accounts: load(K.accounts, []) });
  },

  createBankAccount(data: CreateBankAccountRequest): Promise<{ account: WirexBankAccount }> {
    const accounts = load<WirexBankAccount[]>(K.accounts, []);
    const ibanMap: Record<string, string> = { EUR: 'DE89370400440532013000', USD: 'US12345678901234567890', GBP: 'GB82WEST12345698765432' };
    const account: WirexBankAccount = {
      id: `acc_s_${Date.now()}`,
      iban: ibanMap[data.currency ?? 'EUR'] ?? 'GB82WEST12345698765432',
      currency: data.currency ?? 'EUR',
      status: 'active',
      type: 'current',
      createdAt: new Date().toISOString(),
    };
    save(K.accounts, [...accounts, account]);
    return delay(800, { account });
  },

  initiateBankTransfer(data: BankTransferRequest): Promise<{ id: string; status: string }> {
    const activity = load<WirexActivity[]>(K.activity, []);
    save(K.activity, [
      { id: `act_s_${Date.now()}`, type: 'debit', amount: data.amount, currency: data.currency, description: `Transfer · ${data.reference || 'Bank transfer'}`, status: 'pending', createdAt: new Date().toISOString() },
      ...activity,
    ]);
    return delay(800, { id: `transfer_${Date.now()}`, status: 'pending' });
  },

  estimateBankTransfer(data: BankTransferRequest): Promise<BankTransferEstimate> {
    return delay(500, { fee: '1.00', currency: data.currency, eta: '1–2 business days' });
  },

  // Activity
  getActivityFeed(): Promise<{ activities: WirexActivity[] }> {
    return delay(400, { activities: load(K.activity, []) });
  },

  getActivityDetail(id: string): Promise<WirexActivity> {
    const all = load<WirexActivity[]>(K.activity, []);
    return delay(300, all.find(a => a.id === id) ?? all[0]);
  },

  // Wallet
  getWallet: (): Promise<WirexWallet> => delay(300, { address: '0xSandbox1234567890abcdef', chainId: 'eip155:84532' }),
  getWallets: (): Promise<{ wallets: WirexWallet[] }> => delay(300, { wallets: [{ address: '0xSandbox1234567890abcdef', chainId: 'eip155:84532' }] }),

  // Rates
  getRates: (): Promise<{ rates: WirexRate[] }> => delay(300, { rates: [
    { from: 'USD', to: 'EUR', rate: '0.92' },
    { from: 'EUR', to: 'GBP', rate: '0.86' },
  ]}),

  // Recipients
  getRecipients(): Promise<{ recipients: WirexRecipient[] }> {
    return delay(300, { recipients: load(K.recipients, []) });
  },

  createRecipient(data: CreateRecipientRequest): Promise<{ recipient: WirexRecipient }> {
    const list = load<WirexRecipient[]>(K.recipients, []);
    const recipient: WirexRecipient = { id: `rec_s_${Date.now()}`, name: data.name, iban: data.iban, email: data.email };
    save(K.recipients, [...list, recipient]);
    return delay(500, { recipient });
  },

  // Delivery
  getDeliveryCountries: (): Promise<{ countries: WirexDeliveryCountry[] }> => delay(300, { countries: [
    { code: 'US', name: 'United States' },
    { code: 'GB', name: 'United Kingdom' },
    { code: 'DE', name: 'Germany' },
    { code: 'FR', name: 'France' },
    { code: 'ES', name: 'Spain' },
  ]}),

  getDeliveryMethods: (country: string): Promise<{ methods: WirexDeliveryMethod[] }> => delay(300, { methods: [
    { id: 'standard', name: 'Standard', fee: '5.00', currency: 'USD', eta: '5–7 business days' },
    { id: 'express', name: 'Express', fee: '15.00', currency: 'USD', eta: '1–2 business days' },
  ]}),

  // SMS
  sendSMSCode: (phone: string) => delay(300, { status: 'sent' }),
  verifySMSCode: (phone: string, code: string) => delay(300, { status: 'ok' }),
};
