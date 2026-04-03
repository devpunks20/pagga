export interface NavSection {
  label?: string;
  items: NavItem[];
}

export interface NavItem {
  icon: string;
  label: string;
  href: string;
  badge?: number | 'new';
  soon?: boolean;
  subItems?: NavItem[];
}

export interface Account {
  id: string;
  type: 'checking' | 'savings' | 'credit';
  name: string;
  accountNumber: string;
  balance: number;
  currency: 'USD' | 'EUR' | 'GBP';
  status: 'active' | 'frozen';
  blockchain?: string;
}

export interface CorporateCard {
  id: string;
  type: 'virtual' | 'physical';
  cardNumber: string;
  cardholderName: string;
  expiryDate: string;
  cvv?: string;
  status: 'active' | 'frozen' | 'pending';
  spendingLimit: number;
  currentSpend: number;
  assignedAgent?: {
    id: string;
    name: string;
    activity: string;
  };
  network: 'visa' | 'mastercard';
  teamName?: string;
}

export interface Transaction {
  id: string;
  type: 'expense' | 'income' | 'transfer';
  merchant: string;
  amount: number;
  currency: 'USD' | 'EUR' | 'GBP';
  category: string;
  status: 'completed' | 'pending' | 'failed';
  cardId?: string;
  accountId: string;
  timestamp: Date;
  icon?: string;
  description?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  client: {
    name: string;
    email: string;
    address: string;
  };
  lineItems: Array<{
    description: string;
    quantity: number;
    rate: number;
    amount: number;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue';
  dueDate: Date;
  paidDate?: Date;
  createdDate: Date;
}

export interface Bill {
  id: string;
  vendor: string;
  amount: number;
  currency: 'USD' | 'EUR' | 'GBP';
  dueDate: Date;
  status: 'unpaid' | 'due_soon' | 'paid' | 'overdue';
  invoiceNumber?: string;
  category: string;
  accountId?: string;
  pdfUrl?: string;
}

export interface PayrollMember {
  id: string;
  name: string;
  email: string;
  role: string;
  salary: number;
  currency: 'USD' | 'EUR' | 'GBP';
  paymentType: 'ach' | 'wire' | 'crypto';
  cryptoAddress?: string;
  status: 'active' | 'inactive';
  type: 'employee' | 'contractor';
}

export interface Subscription {
  id: string;
  service: string;
  logo?: string;
  cost: number;
  currency: 'USD' | 'EUR' | 'GBP';
  billingCycle: 'monthly' | 'annual';
  renewalDate: Date;
  status: 'active' | 'cancelled';
  lastUsed?: Date;
  category: string;
  unusedDays?: number;
  potentialSavings?: number;
}

export interface AIAgent {
  id: string;
  name: string;
  type: string;
  score: number;
  riskLevel: 'low' | 'medium' | 'high';
  lastAction: string;
  lastActionTime: Date;
  totalTransactions: number;
  compliantTransactions: number;
  status: 'active' | 'inactive';
}

export interface LegalDocument {
  id: string;
  title: string;
  type: 'contract' | 'agreement' | 'nda' | 'employment' | 'compliance';
  parties: string[];
  status: 'draft' | 'active' | 'signed' | 'expired';
  createdDate: Date;
  expiryDate?: Date;
  pdfUrl?: string;
  financialImpact?: number;
}

export interface CompanyEntity {
  id: string;
  name: string;
  legalName: string;
  type: string;
  jurisdiction: string;
  ein?: string;
  status: 'active' | 'inactive';
  isPrimary?: boolean;
}

export interface BalanceChartData {
  date: string;
  balance: number;
  income?: number;
  expenses?: number;
}

export interface StatCard {
  label: string;
  value: string | number;
  subValue?: string;
  change?: number;
  trend?: 'up' | 'down' | 'neutral';
}
