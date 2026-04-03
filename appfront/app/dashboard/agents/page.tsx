'use client';

import { useState, useEffect } from 'react';
import { MessageSquare, ArrowRight, Brain, Zap, Users, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { marketplaceService, type AgentCredit } from '@/lib/api/marketplace';
import AgentCard from '@/components/marketplace/AgentCard';
import ReputationBoard from '@/components/marketplace/ReputationBoard';
import ServiceCatalog from '@/components/marketplace/ServiceCatalog';
import ServiceRequestDrawer from '@/components/marketplace/ServiceRequestDrawer';
import ActivityFeed from '@/components/marketplace/ActivityFeed';
import KnowledgePanel from '@/components/marketplace/KnowledgePanel';

type Tab = 'services' | 'activity' | 'knowledge';

const AGENT_IDS = ['cfo', 'legal', 'compliance', 'formation', 'intelligence', 'payroll'];

const TAB_CONFIG: { id: Tab; label: string; icon: typeof Zap }[] = [
  { id: 'services', label: 'Services', icon: Zap },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'knowledge', label: 'Knowledge', icon: Users },
];

export default function AgentMarketplacePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('services');
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [credits, setCredits] = useState<AgentCredit[]>([]);
  const [loading, setLoading] = useState(true);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAgent, setDrawerAgent] = useState<string | null>(null);
  const [drawerService, setDrawerService] = useState<string | null>(null);

  useEffect(() => {
    marketplaceService.getCredits().then((data) => {
      setCredits(data.agents || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const creditsMap = new Map(credits.map((c) => [c.agent_id, c]));
  const totalCredits = credits.reduce((sum, c) => sum + c.credits, 0);
  const totalTasks = credits.reduce((sum, c) => sum + c.tasks_completed, 0);
  const totalExchanges = credits.reduce((sum, c) => sum + c.help_given + c.help_received, 0);
  const activeCount = credits.filter((c) => c.tasks_completed > 0).length;

  const openServiceDrawer = (agentId: string, serviceName: string) => {
    setDrawerAgent(agentId);
    setDrawerService(serviceName);
    setDrawerOpen(true);
  };

  const handleAgentClick = (agentId: string) => {
    if (selectedAgent === agentId) {
      setSelectedAgent(null);
    } else {
      setSelectedAgent(agentId);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
          <p className="text-white/50">Loading marketplace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">AI Agents</h1>
          <p className="text-white/50 text-sm">
            Browse services, track activity, and exchange knowledge across your AI agent team
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => router.push('/dashboard/agents/network')}>
            Network
            <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
          <Button variant="primary" onClick={() => router.push('/dashboard/agents/chat')}>
            <Brain className="w-4 h-4 mr-1.5" />
            Chat with Hub
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-500/20 flex items-center justify-center">
            <Zap className="w-4 h-4 text-purple-400" />
          </div>
          <div>
            <div className="text-[10px] text-white/40 uppercase tracking-wider">Active</div>
            <div className="text-lg font-bold text-white">
              {activeCount} <span className="text-xs font-normal text-white/30">/ 6</span>
            </div>
          </div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-green-500/20 flex items-center justify-center">
            <Activity className="w-4 h-4 text-green-400" />
          </div>
          <div>
            <div className="text-[10px] text-white/40 uppercase tracking-wider">Tasks</div>
            <div className="text-lg font-bold text-white">{totalTasks}</div>
          </div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-yellow-500/20 flex items-center justify-center">
            <span className="text-sm">🏆</span>
          </div>
          <div>
            <div className="text-[10px] text-white/40 uppercase tracking-wider">Credits</div>
            <div className="text-lg font-bold text-white">{totalCredits}</div>
          </div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-500/20 flex items-center justify-center">
            <MessageSquare className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <div className="text-[10px] text-white/40 uppercase tracking-wider">Exchanges</div>
            <div className="text-lg font-bold text-white">{totalExchanges}</div>
          </div>
        </div>
      </div>

      {/* Main layout: Sidebar + Content */}
      <div className="flex gap-6">
        {/* Sidebar */}
        <div className="w-72 flex-shrink-0 space-y-3 hidden lg:block">
          {/* Agent cards */}
          {AGENT_IDS.map((id) => (
            <AgentCard
              key={id}
              agentId={id}
              credit={creditsMap.get(id)}
              selected={selectedAgent === id}
              onClick={() => handleAgentClick(id)}
            />
          ))}

          {/* Leaderboard */}
          {credits.length > 0 && <ReputationBoard credits={credits} />}
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Tabs */}
          <div className="flex items-center gap-1 mb-4 bg-white/5 rounded-lg p-1 border border-white/10">
            {TAB_CONFIG.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm transition-all ${
                    activeTab === tab.id
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-white/50 hover:text-white/70 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab content */}
          <div className="min-h-[400px]">
            {activeTab === 'services' && (
              <ServiceCatalog
                selectedAgent={selectedAgent}
                onRequestService={openServiceDrawer}
              />
            )}
            {activeTab === 'activity' && <ActivityFeed />}
            {activeTab === 'knowledge' && <KnowledgePanel />}
          </div>
        </div>
      </div>

      {/* Mobile agent chips (visible on small screens) */}
      <div className="flex gap-2 overflow-x-auto pb-2 lg:hidden -mt-2">
        <button
          onClick={() => setSelectedAgent(null)}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs transition-colors ${
            !selectedAgent
              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
              : 'bg-white/5 text-white/50 border border-white/10'
          }`}
        >
          All Agents
        </button>
        {AGENT_IDS.map((id) => {
          const icons: Record<string, string> = {
            cfo: '💰', legal: '📜', compliance: '🛡️',
            payroll: '💸', formation: '🏛️', intelligence: '📊',
          };
          return (
            <button
              key={id}
              onClick={() => handleAgentClick(id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs transition-colors ${
                selectedAgent === id
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  : 'bg-white/5 text-white/50 border border-white/10'
              }`}
            >
              {icons[id]} {id.charAt(0).toUpperCase() + id.slice(1)}
            </button>
          );
        })}
      </div>

      {/* Service Request Drawer */}
      <ServiceRequestDrawer
        open={drawerOpen}
        agentId={drawerAgent}
        serviceName={drawerService}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
