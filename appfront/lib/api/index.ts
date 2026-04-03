/**
 * Pagga API Client - Main Export
 *
 * Usage:
 * import { authService, templatesService, contractsService, partnersService } from '@/lib/api';
 *
 * // Authenticate
 * await authService.authenticateWithPrivy({ privy_token: '...' });
 *
 * // Get templates
 * const templates = await templatesService.getTemplates();
 *
 * // Create contract
 * const contract = await contractsService.createContract({ ... });
 *
 * // Get partners
 * const partners = await partnersService.getPartners();
 *
 * // Connect AI agent
 * await aiAgentsService.connectAgent({ agentId: 'agent_123' });
 *
 * // Get financial analytics
 * const cashFlow = await financialAnalyticsService.getCashFlowAnalytics();
 */

// Export API client
export { apiClient } from './client';

// Wirex Pay BaaS integration
export { wirexService } from './wirex';
export type * from '@/lib/types/wirex';

// Export services
export { authService } from './auth';
export { templatesService } from './templates';
export { contractsService } from './contracts';
export { companiesService } from './companies';
export { invoicesService } from './invoices';
export { chatService } from './chat';
export { notificationsService } from './notifications';
export { teamService } from './team';
export { partnersService } from './partners';
export { aiAgentsService } from './agents';
export { financialAnalyticsService } from './financial-analytics';
export { walletAnalysisService } from './wallet-analysis';
export { developerService } from './developer';
export { agentReportsService } from './agent-reports';
export type { AgentReport, AgentActivity, AgentStat } from './agent-reports';
export { reportsService } from './reports';
export type { ReportSummary, ReportDetail, ReportTemplate, ReportSchedule } from './reports';
export { agentActionsService } from './agent-actions';
export type { AgentAction, ProvisioningPlan, CompanyFeature, FeatureInfo } from './agent-actions';
export { reimbursementsService } from './reimbursements';
export type { ReimbursementFilters, ReimbursementsListResponse } from './reimbursements';
export { networkService } from './network';
export type { NetworkNode, NetworkStats, NetworkSession } from './network';
export { memoriesService } from './memories';
export type { CompanyMemory } from './memories';
export { knowledgeBaseService } from './knowledge-base';
export type { KBDocument, KBChunk } from './knowledge-base';
export { marketplaceService } from './marketplace';
export type { AgentServiceGroup, AgentService, ServiceRequest, ActivityFeedItem, AgentCredit, AgentExchange } from './marketplace';

// Export service classes for advanced usage
export { AuthService } from './auth';
export { TemplatesService } from './templates';
export { ContractsService } from './contracts';
export { CompaniesService } from './companies';
export { InvoicesService } from './invoices';
export { ChatService } from './chat';
export { NotificationsService } from './notifications';
export { TeamService } from './team';
export { PartnersService } from './partners';
export { AIAgentsService } from './agents';
export { FinancialAnalyticsService } from './financial-analytics';
export { NetworkService } from './network';

// Re-export types from API modules
export type * from '@/types/api';
export type * from './partners';
export type * from './agents';
export type * from './financial-analytics';
export type * from './wallet-analysis';
export type * from './developer';
export type * from './network';
