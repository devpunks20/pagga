// Incorporation TypeScript types matching backend models

export type EntityType = 'c_corp' | 's_corp' | 'llc' | 'dao_llc';
export type StateOfFormation = 'delaware' | 'wyoming';
export type IncorporationStatus = 'draft' | 'review' | 'signed' | 'filed' | 'completed' | 'rejected';

export interface Director {
  name: string;
  email: string;
  address: string;
}

export interface Incorporation {
  id: string;
  partner_id: string;
  status: IncorporationStatus;
  current_step: number;

  // Step 1: Company Details
  company_name: string;
  entity_type: EntityType;
  state_of_formation: StateOfFormation;
  fiscal_year_end: string;
  authorized_shares: string;
  par_value: string;
  management_type?: string; // LLC only

  // Step 2: Founders
  incorporator_name: string;
  incorporator_email: string;
  incorporator_address: string;
  directors: Director[];
  ceo_name: string;
  secretary_name: string;
  treasurer_name: string;

  // Step 3: Signature
  signature_name?: string;
  signature_image_url?: string;
  signed_at?: string;
  signer_ip?: string;

  // Payment
  amount_cents: number;
  payment_status: string;

  created_at: string;
  updated_at: string;
}

export interface IncorporationDocument {
  id: string;
  incorporation_id: string;
  name: string;
  filename: string;
  document_type: string;
  storage_path: string;
  file_size: number;
  page_count: number;
  signed: boolean;
  signed_at?: string;
  created_at: string;
}

// API Request/Response types

export interface StartIncorporationRequest {
  entityType: EntityType;
  stateOfFormation: StateOfFormation;
  companyName?: string;
  fiscalYearEnd?: string;
  authorizedShares?: string;
  parValue?: string;
  managementType?: string;
}

export interface StartIncorporationResponse {
  id: string;
  partnerId: string;
  status: IncorporationStatus;
  step: number;
}

export interface UpdateIncorporationRequest {
  currentStep: number;

  // Step 1 fields
  companyName?: string;
  fiscalYearEnd?: string;
  authorizedShares?: string;
  parValue?: string;
  managementType?: string;

  // Step 2 fields
  incorporatorName?: string;
  incorporatorEmail?: string;
  incorporatorAddress?: string;
  directors?: Director[];
  ceoName?: string;
  secretaryName?: string;
  treasurerName?: string;
}

export interface SignIncorporationRequest {
  signatureName: string;
  signatureImage?: string;
  agreedToTerms: boolean;
}

export interface SignIncorporationResponse {
  status: string;
  message: string;
  documents: IncorporationDocument[];
}

// Wizard State (internal, not sent to API)
export interface WizardState {
  step: 1 | 2 | 3;

  // Step 1
  companyName: string;
  entityType: EntityType;
  stateOfFormation: StateOfFormation;
  fiscalYearEnd: string;
  authorizedShares: string;
  parValue: string;
  managementType?: string;

  // Step 2
  incorporator: {
    name: string;
    email: string;
    address: string;
  };
  directors: Array<{
    name: string;
    email: string;
    address: string;
    sameAsIncorporator: boolean;
  }>;
  ceoName: string;
  secretaryName: string;
  treasurerName: string;

  // Step 3
  signatureName: string;
  agreedToTerms: boolean;

  // Meta
  incorporationId: string | null;
  status: IncorporationStatus;
  isSaving: boolean;
  errors: Record<string, string>;
}
