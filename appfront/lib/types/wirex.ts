// ── User & KYC ──

export interface WirexUserStatus {
  onboarded: boolean;
  wirexUserId?: string;
  email?: string;
  kycStatus: 'none' | 'pending' | 'verified' | 'rejected';
  aaWalletAddress?: string;
}

export interface WirexKYCLink {
  url: string;
}

// ── Cards ──

export interface WirexCard {
  id: string;
  last4: string;
  brand: string;
  status: 'active' | 'blocked' | 'closed' | 'pending';
  currency: string;
  label: string;
  type: 'virtual' | 'plastic';
  expiryMonth: number;
  expiryYear: number;
  limit?: WirexCardLimit;
  createdAt: string;
}

export interface WirexCardLimit {
  amount: string;
  currency: string;
  period: string;
}

export interface WirexCardDetails {
  cardNumber: string;
  cvv: string;
  expiryMonth: number;
  expiryYear: number;
}

export interface WirexCardFees {
  issuanceFee: string;
  monthlyFee: string;
  currency: string;
}

export interface WirexCardTransaction {
  id: string;
  cardId: string;
  merchantName: string;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
}

export interface CreateVirtualCardRequest {
  currency: string;
  label?: string;
}

export interface CreatePlasticCardRequest {
  currency: string;
  label?: string;
  deliveryAddress?: WirexDeliveryAddress;
  deliveryMethod?: string;
}

export interface WirexDeliveryAddress {
  firstName: string;
  lastName: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface SetCardLimitRequest {
  amount: string;
  currency: string;
  period: string;
}

export interface ActivateCardRequest {
  last4: string;
  expiryDate: string;
}

// ── 3DS ──

export interface Wirex3DSRequest {
  id: string;
  transactionId: string;
  merchantName: string;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
}

// ── Bank Accounts ──

export interface WirexBankAccount {
  id: string;
  iban?: string;
  accountNumber?: string;
  sortCode?: string;
  routingNumber?: string;
  currency: string;
  status: string;
  type: string;
  createdAt: string;
}

export interface CreateBankAccountRequest {
  currency: string;
  country?: string;
}

export interface BankTransferRequest {
  recipientId: string;
  amount: string;
  currency: string;
  reference?: string;
}

export interface BankTransferEstimate {
  fee: string;
  currency: string;
  eta: string;
}

// ── Activity Feed ──

export interface WirexActivity {
  id: string;
  type: string;
  amount?: string;
  currency?: string;
  description: string;
  status: string;
  createdAt: string;
}

// ── Wallet ──

export interface WirexWallet {
  address: string;
  chainId: string;
  balance?: string;
}

// ── Rates ──

export interface WirexRate {
  from: string;
  to: string;
  rate: string;
}

// ── Recipients ──

export interface WirexRecipient {
  id: string;
  name: string;
  iban?: string;
  email?: string;
}

export interface CreateRecipientRequest {
  name: string;
  iban?: string;
  email?: string;
}

// ── Delivery ──

export interface WirexDeliveryCountry {
  code: string;
  name: string;
}

export interface WirexDeliveryMethod {
  id: string;
  name: string;
  fee: string;
  currency: string;
  eta: string;
}
