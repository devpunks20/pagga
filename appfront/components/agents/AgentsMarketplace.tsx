'use client';

import { useEffect, useState, type ReactElement } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FileText,
  Receipt,
  Shield,
  TrendingUp,
  DollarSign,
  BarChart,
  Search,
  Filter,
  Star,
  Users,
  CheckCircle2,
  Clock,
  Zap,
  ChevronRight,
} from 'lucide-react';

interface AIAgent {
  id: number;
  externalId: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  icon: string;
  capabilities: string[];
  pricingModel: string;
  priceAmount: number;
  priceCurrency: string;
  priceUnit: string;
  totalPartners: number;
  totalTasksCompleted: number;
  avgSavingsAmount: number;
  avgSavingsUnit: string;
  uptimePercentage: number;
  status: string;
  isFeatured: boolean;
}

const iconMap: Record<string, any> = {
  FileText,
  Receipt,
  Shield,
  TrendingUp,
  DollarSign,
  BarChart,
};

export default function AgentsMarketplace({ partnerId }: { partnerId?: number }) {
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [connectedAgents, setConnectedAgents] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [pricingFilter, setPricingFilter] = useState('all');

  useEffect(() => {
    loadAgents();
    if (partnerId) {
      loadConnectedAgents();
    }
  }, [categoryFilter, pricingFilter]);

  const loadAgents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.append('category', categoryFilter);
      if (pricingFilter !== 'all') params.append('pricingModel', pricingFilter);

      const res = await fetch(`/api/agents?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAgents(data.agents || []);
      }
    } catch (error) {
      console.error('Failed to load agents:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadConnectedAgents = async () => {
    if (!partnerId) return;
    try {
      const res = await fetch(`/api/partners/${partnerId}/agents`);
      if (res.ok) {
        const data = await res.json();
        const connected = new Set<number>(data.agents.map((a: any) => a.agentId as number));
        setConnectedAgents(connected);
      }
    } catch (error) {
      console.error('Failed to load connected agents:', error);
    }
  };

  const filteredAgents = agents.filter((agent) =>
    agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    agent.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Legal':
        return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      case 'Financial':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'Operations':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  const getPricingDisplay = (agent: AIAgent) => {
    if (agent.pricingModel === 'free') {
      return <span className="text-lg font-bold text-green-500">Free</span>;
    }
    return (
      <div>
        <span className="text-2xl font-bold">
          ${agent.priceAmount}
        </span>
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {' '}/ {agent.priceUnit}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-black">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                AI Agents Marketplace
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Discover and connect powerful AI agents to automate your operations
              </p>
            </div>
          </div>

          {/* Stats Banner */}
          <Card className="bg-gradient-to-r from-purple-600 to-pink-600 text-white border-none mb-6">
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <p className="text-3xl font-bold">{agents.length}</p>
                  <p className="text-purple-100 text-sm mt-1">Total Agents</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold">
                    {agents.reduce((sum, a) => sum + a.totalPartners, 0).toLocaleString()}
                  </p>
                  <p className="text-purple-100 text-sm mt-1">Active Users</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold">
                    {agents.reduce((sum, a) => sum + a.totalTasksCompleted, 0).toLocaleString()}
                  </p>
                  <p className="text-purple-100 text-sm mt-1">Tasks Completed</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold">99.9%</p>
                  <p className="text-purple-100 text-sm mt-1">Avg. Uptime</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="Search agents..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-full md:w-[200px]">
                    <Filter className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    <SelectItem value="Legal">Legal</SelectItem>
                    <SelectItem value="Financial">Financial</SelectItem>
                    <SelectItem value="Operations">Operations</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={pricingFilter} onValueChange={setPricingFilter}>
                  <SelectTrigger className="w-full md:w-[200px]">
                    <SelectValue placeholder="Pricing" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Pricing</SelectItem>
                    <SelectItem value="free">Free</SelectItem>
                    <SelectItem value="usage">Usage-Based</SelectItem>
                    <SelectItem value="subscription">Subscription</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Featured Agents */}
        {filteredAgents.some(a => a.isFeatured) && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
              <h2 className="text-2xl font-bold">Featured Agents</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAgents
                .filter(agent => agent.isFeatured)
                .map((agent) => (
                  <AgentCard
                    key={agent.id}
                    agent={agent}
                    isConnected={connectedAgents.has(agent.id)}
                    partnerId={partnerId}
                    getCategoryColor={getCategoryColor}
                    getPricingDisplay={getPricingDisplay}
                  />
                ))}
            </div>
          </div>
        )}

        {/* All Agents */}
        <div className="mb-4">
          <h2 className="text-2xl font-bold mb-4">
            {filteredAgents.some(a => a.isFeatured) ? 'All Agents' : 'Available Agents'}
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mt-2"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredAgents.length === 0 ? (
          <Card className="p-12">
            <div className="text-center">
              <Zap className="w-16 h-16 mx-auto text-gray-400 mb-4" />
              <h3 className="text-xl font-semibold mb-2">No agents found</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Try adjusting your search or filters
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAgents
              .filter(agent => !agent.isFeatured)
              .map((agent) => (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  isConnected={connectedAgents.has(agent.id)}
                  partnerId={partnerId}
                  getCategoryColor={getCategoryColor}
                  getPricingDisplay={getPricingDisplay}
                />
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AgentCard({
  agent,
  isConnected,
  partnerId,
  getCategoryColor,
  getPricingDisplay,
}: {
  agent: AIAgent;
  isConnected: boolean;
  partnerId?: number;
  getCategoryColor: (category: string) => string;
  getPricingDisplay: (agent: AIAgent) => ReactElement;
}) {
  const Icon = iconMap[agent.icon] || Zap;

  return (
    <Card
      className={`group hover:shadow-2xl transition-all duration-300 ${
        agent.isFeatured
          ? 'border-yellow-500/50 bg-gradient-to-br from-yellow-500/5 to-orange-500/5'
          : 'hover:border-purple-500/50'
      }`}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center mb-4">
            <Icon className="w-7 h-7 text-white" />
          </div>
          {isConnected && (
            <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Connected
            </Badge>
          )}
        </div>

        <CardTitle className="group-hover:text-purple-600 transition-colors">
          {agent.name}
        </CardTitle>
        <CardDescription className="line-clamp-2">
          {agent.description}
        </CardDescription>

        <div className="flex gap-2 mt-3">
          <Badge className={getCategoryColor(agent.category)}>
            {agent.category}
          </Badge>
          {agent.status === 'beta' && (
            <Badge className="bg-orange-500/10 text-orange-500 border-orange-500/20">
              Beta
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Pricing */}
        <div className="pb-4 border-b border-gray-200 dark:border-gray-700">
          {getPricingDisplay(agent)}
        </div>

        {/* Capabilities */}
        <div>
          <p className="text-sm font-semibold mb-2">Capabilities:</p>
          <ul className="space-y-1">
            {agent.capabilities.slice(0, 3).map((capability, idx) => (
              <li key={idx} className="text-sm text-gray-600 dark:text-gray-400 flex items-start">
                <CheckCircle2 className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                {capability}
              </li>
            ))}
          </ul>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <div>
            <p className="text-xs text-gray-600 dark:text-gray-400">Users</p>
            <p className="text-sm font-semibold flex items-center gap-1">
              <Users className="w-3 h-3" />
              {agent.totalPartners.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-600 dark:text-gray-400">Tasks</p>
            <p className="text-sm font-semibold flex items-center gap-1">
              <Zap className="w-3 h-3" />
              {agent.totalTasksCompleted.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Savings */}
        {agent.avgSavingsAmount > 0 && (
          <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded-lg">
            <p className="text-xs text-green-600 dark:text-green-400">Average Savings</p>
            <p className="text-sm font-bold text-green-700 dark:text-green-300">
              {agent.avgSavingsAmount} {agent.avgSavingsUnit}
            </p>
          </div>
        )}

        {/* Action Button */}
        {partnerId ? (
          <Button
            className={`w-full ${
              isConnected
                ? 'bg-gray-600 hover:bg-gray-700'
                : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700'
            }`}
          >
            {isConnected ? 'Manage' : 'Connect Agent'}
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        ) : (
          <Button
            variant="outline"
            className="w-full group-hover:bg-purple-600 group-hover:text-white group-hover:border-purple-600 transition-all"
          >
            View Details
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
