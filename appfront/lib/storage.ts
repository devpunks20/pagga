/**
 * Local storage utilities for persisting data
 */

const STORAGE_KEYS = {
  COMPANY_PROFILE: 'pagga_company_profile',
  PARTNERS: 'pagga_partners',
  USER_PROFILE: 'pagga_user_profile',
} as const;

// Company Profile Storage
export interface CompanyProfile {
  legalName: string;
  dba?: string;
  industry: string;
  businessType: string;
  website?: string;
  country: string;
  state?: string;
  city?: string;
  address?: string;
  foundedYear?: number;
  employeeCount?: number;
  revenue?: string;
  description?: string;
  ein?: string;
  registrationNumber?: string;
  primaryContactName?: string;
  primaryContactEmail?: string;
  logoUrl?: string;
  updatedAt?: string;
}

export function saveCompanyProfile(profile: CompanyProfile) {
  try {
    const data = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEYS.COMPANY_PROFILE, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('Error saving company profile:', error);
    return false;
  }
}

export function getCompanyProfile(): CompanyProfile | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.COMPANY_PROFILE);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Error loading company profile:', error);
    return null;
  }
}

// Partners Storage
export interface Partner {
  id: string;
  externalId?: string;
  legalName: string;
  dba?: string;
  industry: string;
  businessType: string;
  website?: string;
  country: string;
  state?: string;
  city?: string;
  isWeb3Native: boolean;
  blockchains?: string[];
  acceptsCrypto: boolean;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactRole: string;
  companySize?: string;
  revenue?: string;
  status: 'active' | 'pending' | 'inactive' | 'archived';
  createdAt: string;
  updatedAt?: string;
}

export function savePartner(partner: Omit<Partner, 'id' | 'createdAt'>): Partner {
  try {
    const partners = getPartners();
    const newPartner: Partner = {
      ...partner,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: partner.status || 'active',
    };
    partners.push(newPartner);
    localStorage.setItem(STORAGE_KEYS.PARTNERS, JSON.stringify(partners));
    return newPartner;
  } catch (error) {
    console.error('Error saving partner:', error);
    throw error;
  }
}

export function getPartners(): Partner[] {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.PARTNERS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading partners:', error);
    return [];
  }
}

export function updatePartner(id: string, updates: Partial<Partner>): boolean {
  try {
    const partners = getPartners();
    const index = partners.findIndex(p => p.id === id);
    if (index === -1) return false;

    partners[index] = {
      ...partners[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEYS.PARTNERS, JSON.stringify(partners));
    return true;
  } catch (error) {
    console.error('Error updating partner:', error);
    return false;
  }
}

export function deletePartner(id: string): boolean {
  try {
    const partners = getPartners();
    const filtered = partners.filter(p => p.id !== id);
    localStorage.setItem(STORAGE_KEYS.PARTNERS, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error('Error deleting partner:', error);
    return false;
  }
}

export function getPartnerById(id: string): Partner | null {
  const partners = getPartners();
  return partners.find(p => p.id === id || p.externalId === id) || null;
}

// User Profile Storage
export interface UserProfile {
  name: string;
  email: string;
  role?: string;
  avatar?: string;
}

export function saveUserProfile(profile: UserProfile) {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
    return true;
  } catch (error) {
    console.error('Error saving user profile:', error);
    return false;
  }
}

export function getUserProfile(): UserProfile | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Error loading user profile:', error);
    return null;
  }
}

// Utility functions
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function clearAllData() {
  try {
    Object.values(STORAGE_KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
    return true;
  } catch (error) {
    console.error('Error clearing data:', error);
    return false;
  }
}
