'use client';

import { useState, useEffect } from 'react';
import { marketplaceService } from '@/lib/api/marketplace';
import type { AgentServiceGroup, AgentService } from '@/lib/api/marketplace';

const AGENT_ICONS: Record<string, string> = {
  cfo: '💰',
  legal: '📜',
  compliance: '🛡️',
  payroll: '💸',
  formation: '🏛️',
  intelligence: '📊',
};

// Curated top services per agent for the marketplace view
const TOP_SERVICES: Record<string, string[]> = {
  cfo: ['get_treasury_overview', 'calculate_runway', 'analyze_cash_flow', 'create_invoice', 'send_payment'],
  legal: ['generate_nda', 'generate_safe', 'generate_contractor_agreement', 'generate_ip_assignment', 'update_cap_table'],
  compliance: ['screen_counterparty', 'batch_screen_payees', 'init_compliance_deadlines'],
  payroll: ['setup_contractor', 'process_single_payment'],
  formation: ['check_name_availability', 'create_entity', 'generate_formation_docs', 'create_formation_plan'],
  intelligence: ['detect_anomalies', 'log_team_change'],
};

// Human-friendly service labels
const SERVICE_LABELS: Record<string, string> = {
  get_treasury_overview: 'Treasury Overview',
  calculate_runway: 'Runway Calculator',
  analyze_cash_flow: 'Cash Flow Analysis',
  create_invoice: 'Create Invoice',
  send_payment: 'Send Payment',
  generate_nda: 'Generate NDA',
  generate_safe: 'Generate SAFE',
  generate_contractor_agreement: 'Contractor Agreement',
  generate_ip_assignment: 'IP Assignment',
  update_cap_table: 'Update Cap Table',
  screen_counterparty: 'KYC/AML Screen',
  batch_screen_payees: 'Batch Screening',
  init_compliance_deadlines: 'Compliance Calendar',
  setup_contractor: 'Setup Contractor',
  process_single_payment: 'Process Payment',
  check_name_availability: 'Name Availability',
  create_entity: 'Create Entity',
  generate_formation_docs: 'Formation Docs',
  create_formation_plan: 'Formation Plan',
  detect_anomalies: 'Detect Anomalies',
  log_team_change: 'Log Team Change',
};

interface ServiceCatalogProps {
  selectedAgent?: string | null;
  onRequestService: (agentId: string, serviceName: string) => void;
}

export default function ServiceCatalog({ selectedAgent, onRequestService }: ServiceCatalogProps) {
  const [catalog, setCatalog] = useState<AgentServiceGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    marketplaceService.getServiceCatalog().then((data) => {
      setCatalog(data.agents || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-32 rounded-lg bg-white/5 animate-pulse" />
        ))}
      </div>
    );
  }

  // Filter to selected agent if any
  const filtered = selectedAgent
    ? catalog.filter((g) => g.agent_id === selectedAgent)
    : catalog;

  return (
    <div className="space-y-6">
      {filtered.map((group) => {
        const topServiceNames = TOP_SERVICES[group.agent_id] || [];
        const services = topServiceNames
          .map((name) => group.services.find((s) => s.name === name))
          .filter(Boolean) as AgentService[];

        if (services.length === 0) return null;

        return (
          <div key={group.agent_id}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg">{AGENT_ICONS[group.agent_id] || '🤖'}</span>
              <h3 className="text-sm font-medium text-white">{group.agent_name}</h3>
              <span className="text-xs text-white/30">{group.description}</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
              {services.map((svc) => (
                <button
                  key={svc.name}
                  onClick={() => onRequestService(group.agent_id, svc.name)}
                  className="group text-left p-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/[0.08] hover:border-purple-500/30 transition-all duration-200"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-white font-medium">
                      {SERVICE_LABELS[svc.name] || svc.name}
                    </span>
                    <svg
                      className="w-3.5 h-3.5 text-white/20 group-hover:text-purple-400 transition-colors"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                  <p className="text-[11px] text-white/40 line-clamp-2">
                    {svc.description || 'Request this service from the agent'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
