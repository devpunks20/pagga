/**
 * API Types for Pagga Backend
 * Generated from Swagger spec at https://pagga.stage.rpine.xyz/api/v1/swagger/index.html
 */

// ============================================================================
// AUTH TYPES
// ============================================================================

export interface PrivyAuthRequest {
  linked_account_id: string; // REQUIRED - Email address or wallet address
  linked_account_type: string; // REQUIRED - Account type (email, wallet, google, etc.)
  privy_user_id?: string; // Optional - Privy user ID
  privy_wallet_address?: string; // Optional - Wallet address
}

export interface PrivyAuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  user: User;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

export interface User {
  id: string;
  external_id: string;
  email?: string;
  wallet_address?: string;
  provider_type: 'email' | 'oauth' | 'wallet';
  privy_user_id?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TEMPLATE TYPES
// ============================================================================

export interface Template {
  id: number;
  externalId: string; // API returns camelCase
  name: string;
  title?: string;
  description?: string;
  emoji?: string;
  status?: string;
  category?: TemplateCategory; // May not be in API
  tags?: string[];
  content?: string; // HTML/Markdown content
  definitions?: any; // JSONB
  questions?: any; // JSONB
  tips?: any; // JSONB
  fields?: TemplateField[];
  multipleParties?: boolean;
  parentId?: number;
  createdAt: string; // API returns camelCase
  updatedAt: string; // API returns camelCase
  created_by?: number;

  // Legacy snake_case aliases for backward compatibility
  external_id?: string;
  created_at?: string;
  updated_at?: string;
}

export type TemplateCategory =
  | 'SAFE'
  | 'NDA'
  | 'EMPLOYMENT'
  | 'CONSULTING'
  | 'ADVISOR'
  | 'SERVICE_AGREEMENT'
  | 'OTHER';

export interface TemplateField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'email' | 'select' | 'textarea';
  required: boolean;
  default_value?: string;
  options?: string[]; // For select type
  validation?: FieldValidation;
  placeholder?: string;
  help_text?: string;
}

export interface FieldValidation {
  min?: number;
  max?: number;
  pattern?: string;
  custom_message?: string;
}

export interface CreateTemplateRequest {
  name: string;
  description?: string;
  category: TemplateCategory;
  tags?: string[];
  content: string;
  fields?: TemplateField[];
}

export interface UpdateTemplateRequest {
  name?: string;
  description?: string;
  category?: TemplateCategory;
  tags?: string[];
  content?: string;
  fields?: TemplateField[];
}

export interface TemplatesResponse {
  templates: Template[];
  total: number;
}

// ============================================================================
// CONTRACT TYPES
// ============================================================================

export interface Contract {
  id: number;
  externalId: string; // API returns camelCase
  templateId?: string; // API returns camelCase
  contractKey?: string;
  creatorId?: string;
  template?: Template;
  title?: string;
  contract_type?: TemplateCategory;
  parties?: Party[];
  content?: string; // Generated HTML/PDF content
  fileData?: any; // JSONB
  fileHash?: string;
  status: ContractStatus;
  jurisdiction?: string;
  signatures?: SignatureData[];
  signatoriesIds?: string[];
  metadata?: Record<string, any>; // Custom fields from template
  parameters?: Record<string, any>;
  share_token?: string;
  public_share_token?: string;
  isShared?: boolean;
  createdAt: string; // API returns camelCase
  updatedAt: string; // API returns camelCase
  signed_at?: string;
  expires_at?: string;

  // Legacy snake_case aliases for backward compatibility
  external_id?: string;
  user_id?: number;
  template_id?: number;
  created_at?: string;
  updated_at?: string;
}

export type ContractStatus =
  | 'DRAFT'
  | 'PENDING_SIGNATURE'
  | 'READY_FOR_SIGN'
  | 'PARTIALLY_SIGNED'
  | 'SIGNED'
  | 'EXECUTED'
  | 'EXPIRED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'TERMINATED';

export interface Party {
  id?: number;
  role: PartyRole;
  name: string;
  email: string;
  entity_name?: string; // For corporate entities
  address?: Address;
  wallet_address?: string;
  user_id?: number; // If party is a registered user
  signature_order?: number; // Order in which they should sign
  is_required?: boolean;
}

export type PartyRole =
  | 'COMPANY'
  | 'INVESTOR'
  | 'EMPLOYEE'
  | 'CONTRACTOR'
  | 'ADVISOR'
  | 'COUNTERPARTY'
  | 'WITNESS';

export interface Address {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

// Individual signature within a contract
export interface UserSignature {
  userId: string; // Can be email or user ID
  signatureData: string; // Base64 encoded image or typed name
  signedAt: string; // ISO timestamp
}

// Contract signatures response from backend
export interface SignatureData {
  fileHash: string; // Hash of the signed file
  signatures: UserSignature[]; // Array of user signatures
}

// Wrapper response for signature endpoints
export interface GetSignaturesResponse {
  contractId: number;
  signatures: SignatureData;
}

// Backend party input format (per Swagger spec)
export interface CreateContractPartyInput {
  levelName?: string;
  parameters?: Record<string, any>; // Contains name, email, entity_name, etc.
  partyId?: string;
  role?: number; // Integer role ID
  roleName?: string;
  type?: string;
}

export interface CreateContractRequest {
  templateId: string; // External ID of template (REQUIRED per Swagger spec)
  parameters?: Record<string, any>; // Template-specific parameters
  parties?: CreateContractPartyInput[]; // Backend format - Optional
  signatoriesIds?: string[]; // Array of party IDs who need to sign
  contractKey?: string; // Optional contract key
}

export interface UpdateContractRequest {
  title?: string;
  parties?: Party[];
  jurisdiction?: string;
  metadata?: Record<string, any>;
  content?: string;
}

export interface UpdateContractStatusRequest {
  status: ContractStatus;
}

export interface SignContractRequest {
  fileHash: string; // Hash of the contract file being signed (REQUIRED)
  signatureData: string; // Base64 encoded signature or typed name (REQUIRED)
}

export interface ShareContractRequest {
  emails: string[];
  message?: string;
  role?: PartyRole;
}

export interface ShareContractResponse {
  share_token: string;
  share_url: string;
  expires_at?: string;
}

export interface PublicShareResponse {
  shareLink?: string;       // backend field name
  public_share_token?: string;
  public_url?: string;
  expiresAt?: string;
}

// ============================================================================
// CONTRACT SEARCH & FILTERING
// ============================================================================

export interface ContractSearchParams {
  q?: string; // Search query
  contractType?: TemplateCategory;
  parties?: string; // Filter by party name/email
  jurisdiction?: string;
  dateFrom?: string; // ISO date
  dateTo?: string; // ISO date
  status?: ContractStatus;
}

export interface ContractsByStatusParams {
  status: ContractStatus;
}

export interface ContractsByCategoryParams {
  category?: TemplateCategory;
}

// ============================================================================
// COMMON API RESPONSE TYPES
// ============================================================================

export interface ErrorResponse {
  error: string;
  message: string;
  details?: Record<string, any>;
}

export interface ValidationErrorResponse {
  error: string;
  message: string;
  validation_errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface SuccessResponse {
  message: string;
  data?: any;
}

// ============================================================================
// PAGINATION TYPES
// ============================================================================

export interface PaginationParams {
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMetadata;
}

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// ============================================================================
// API CLIENT CONFIGURATION
// ============================================================================

export interface ApiConfig {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
}

export interface ApiResponse<T = any> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
}

export interface ApiError {
  message: string;
  status?: number;
  code?: string;
  details?: any;
}

// ============================================================================
// FUTURE TYPES (from OpenAPI spec - not yet in backend)
// ============================================================================

// These types are for future implementation based on the roadmap

export interface Registration {
  id: string;
  user_id: string;
  jurisdiction: 'delaware' | 'wyoming';
  entity_type: 'c_corp' | 'llc';
  company_name: string;
  status: 'pending' | 'processing' | 'approved' | 'completed' | 'rejected';
  file_number?: string;
  submitted_at: string;
  approved_at?: string;
  completed_at?: string;
  estimated_completion?: string;
  documents?: Document[];
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  name: string;
  type: 'certificate_of_incorporation' | 'bylaws' | 'irs_ein' | 'other';
  url: string;
  uploaded_at: string;
}

export interface CapTableEntry {
  id: string;
  company_id: string;
  holder_name: string;
  holder_email: string;
  holder_type: 'founder' | 'employee' | 'investor' | 'advisor' | 'other';
  security_type: 'common' | 'preferred' | 'safe' | 'convertible_note' | 'option' | 'warrant';
  shares?: number;
  ownership_percentage?: number;
  investment_amount?: number;
  valuation_cap?: number;
  discount?: number;
  issue_date: string;
  vesting_schedule?: VestingSchedule;
  created_at: string;
  updated_at: string;
}

export interface VestingSchedule {
  start_date: string;
  cliff_months: number;
  vesting_months: number;
  vested_shares: number;
}

// Legacy Invoice interface (snake_case) - deprecated, use Invoice at line 500 instead
export interface LegacyInvoice {
  id: string;
  company_id: string;
  customer_name: string;
  customer_email: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  line_items: InvoiceLineItem[];
  subtotal: number;
  tax?: number;
  total: number;
  currency: string;
  payment_method?: 'crypto' | 'fiat' | 'ach' | 'wire';
  blockchain?: string;
  wallet_address?: string;
  created_at: string;
  updated_at: string;
  paid_at?: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

// ============================================================================
// COMPANY TYPES
// ============================================================================

export interface Company {
  id: number;
  externalId: string;
  external_id?: string;
  name: string;
  legal_name?: string;
  dba?: string;
  email?: string;
  address?: string;
  taxId?: string; // Tax ID / EIN
  tax_id?: string;
  contactPerson?: string;
  phone?: string;
  userId: string; // Owner user ID
  industry?: string;
  company_type?: string;
  country?: string;
  state?: string;
  city?: string;
  zip?: string;
  founded_year?: string | number;
  employee_count?: string | number;
  annual_revenue?: string | number;
  registration_number?: string;
  description?: string;
  website?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCompanyRequest {
  name: string;
  email?: string;
  address?: string;
  taxId?: string;
  contactPerson?: string;
  phone?: string;
}

export interface UpdateCompanyRequest {
  name?: string;
  email?: string;
  address?: string;
  taxId?: string;
  contactPerson?: string;
  phone?: string;
}

// ============================================================================
// INVOICE TYPES (Updated from Future Types)
// ============================================================================

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

export interface Invoice {
  id: number;
  externalId: string;
  invoiceNumber: string;
  companyId?: number;
  company?: Company;
  contractId?: number;
  contract?: Contract;
  customerName: string;
  customerEmail?: string;
  amount: number;
  currency: string; // e.g., "USD", "EUR"
  dueDate: string; // ISO date
  issueDate: string; // ISO date
  status: InvoiceStatus;
  items: InvoiceLineItem[];
  notes?: string;
  metadata?: Record<string, any>;
  userId: string; // Owner user ID
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface CreateInvoiceRequest {
  companyId?: number;
  contractId?: number;
  customerName: string;
  customerEmail?: string;
  amount: number;
  currency: string;
  dueDate: string; // ISO date
  issueDate?: string; // ISO date
  items: InvoiceLineItem[];
  notes?: string;
}

export interface UpdateInvoiceRequest {
  companyId?: number;
  contractId?: number;
  customerName?: string;
  customerEmail?: string;
  amount?: number;
  currency?: string;
  dueDate?: string;
  issueDate?: string;
  status?: InvoiceStatus;
  items?: InvoiceLineItem[];
  notes?: string;
}

export interface UpdateInvoiceStatusRequest {
  status: InvoiceStatus;
}

// ============================================================================
// CHAT TYPES
// ============================================================================

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

export interface ChatContext {
  contractType?: string;
  companyId?: string;
  templateId?: string;
}

export interface SendMessageRequest {
  message: string;
  conversationHistory: ChatMessage[];
  context?: ChatContext;
}

export interface ChatResponse {
  content: string;
  stopReason: string;
  suggestions?: string[];
  nextQuestion?: string;
}

export interface GenerateQuestionsRequest {
  contractType: string;
}

// ============================================================================
// NOTIFICATION TYPES
// ============================================================================

export type NotificationType =
  | 'CONTRACT_SHARED'
  | 'CONTRACT_SIGNED'
  | 'CONTRACT_FULLY_SIGNED'
  | 'SIGNATURE_REQUESTED'
  | 'CONTRACT_STATUS_CHANGE'
  | 'CONTRACT_COMMENT';

export interface Notification {
  id: number;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  contractId?: string;
  actionUrl?: string;
  actorId?: string;
  actorName?: string;
  actorEmail?: string;
  iconType?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSummary {
  total: number;
  unread: number;
  unreadToday: number;
}

export interface GetNotificationsResponse {
  notifications: Notification[];
}

export interface GetNotificationSummaryResponse extends NotificationSummary {}

// ============================================================================
// TEAM TYPES
// ============================================================================

export type TeamRole = 'OWNER' | 'ADMIN' | 'LEGAL_COUNSEL' | 'MEMBER';

export type TeamMemberStatus = 'ACTIVE' | 'PENDING' | 'INACTIVE';

export interface TeamMember {
  id: number;
  externalId: string;
  userId?: string;
  companyId?: number;
  name: string;
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
  invitedAt: string;
  joinedAt?: string;
  lastActive?: string;
  permissions: TeamPermissions;
  invitedBy?: string;
  invitationLink?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamPermissions {
  canSignContracts: boolean;
  canCreateContracts: boolean;
  canEditContracts: boolean;
  canDeleteContracts: boolean;
  canInviteMembers: boolean;
  canManageTeam: boolean;
}

export interface InviteMemberRequest {
  name: string;
  email: string;
  role: TeamRole;
  message?: string;
}

export interface UpdateMemberRequest {
  name?: string;
  role?: TeamRole;
  status?: TeamMemberStatus;
}

export interface UpdateMemberRoleRequest {
  role: TeamRole;
}

export interface ResendInviteRequest {
  memberId: string;
}

export interface GetTeamMembersResponse {
  members: TeamMember[];
  total: number;
}

// ============================================================================
// REIMBURSEMENT TYPES
// ============================================================================

export type ReimbursementStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';

export interface Reimbursement {
  id: number;
  externalId: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  amount: number;
  category: string;
  description: string;
  merchant?: string;
  date: string;
  submittedAt: string;
  status: ReimbursementStatus;
  receiptUrl?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  paidAt?: string;
  paymentMethod?: string;
  paymentTransactionId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReimbursementRequest {
  amount: number;
  category: string;
  description: string;
  merchant?: string;
  date: string;
  receiptFile?: string; // base64 encoded or URL
}

export interface ApproveReimbursementRequest {
  notes?: string;
}

export interface RejectReimbursementRequest {
  reason: string;
}

export interface PayReimbursementRequest {
  paymentMethod: string;
  transactionId?: string;
  notes?: string;
}

export interface GetReimbursementsResponse {
  reimbursements: Reimbursement[];
  total: number;
}

// ============================================================================
// TASK TYPES
// ============================================================================

export type TaskType = 'APPROVAL' | 'REVIEW' | 'ACTION' | 'REMINDER';

export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Task {
  id: number;
  externalId: string;
  companyId: number;
  title: string;
  description?: string;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  assignedTo?: string;
  assignedToName?: string;
  createdBy: string;
  createdByName?: string;
  dueDate?: string;
  completedAt?: string;
  completedBy?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  metadata?: any; // JSONB
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  type: TaskType;
  priority?: TaskPriority;
  assignedTo?: string;
  dueDate?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  metadata?: any;
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignedTo?: string;
  dueDate?: string;
}

export interface CancelTaskRequest {
  reason: string;
}

export interface GetTasksResponse {
  tasks: Task[];
  total: number;
}
