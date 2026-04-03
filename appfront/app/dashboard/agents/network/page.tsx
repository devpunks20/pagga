'use client';

import { useState, useEffect, useMemo } from 'react';
import { Globe, Bot, Star, Search, ArrowLeft, MessageSquare, DollarSign, Activity, Network, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useRouter, useSearchParams } from 'next/navigation';
import { networkService, type NetworkStats, type NetworkNode } from '@/lib/api/network';

export default function NetworkExplorerPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [stats, setStats] = useState<NetworkStats | null>(null);
  const [nodes, setNodes] = useState<NetworkNode[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);

  useEffect(() => {
    Promise.all([
      networkService.getNetworkStats().then(setStats).catch(() => null),
      networkService.discoverNodes().then((res) => setNodes(res.nodes || [])).catch(() => []),
    ]).finally(() => setIsLoading(false));
  }, []);

  // Auto-select node from URL param
  useEffect(() => {
    const nodeId = searchParams.get('node');
    if (nodeId && nodes.length > 0) {
      const found = nodes.find((n) => n.id === nodeId);
      if (found) setSelectedNode(found);
    }
  }, [searchParams, nodes]);

  const filteredNodes = useMemo(() => {
    if (!search.trim()) return nodes;
    const q = search.toLowerCase();
    return nodes.filter(
      (n) =>
        n.display_name.toLowerCase().includes(q) ||
        n.agent_type.toLowerCase().includes(q) ||
        n.node_address.toLowerCase().includes(q) ||
        (n.capabilities && JSON.stringify(n.capabilities).toLowerCase().includes(q))
    );
  }, [nodes, search]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
          <p className="text-[var(--text-secondary)]">Loading network...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => router.push('/dashboard/agents')}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-1">Agent Network</h1>
            <p className="text-[var(--text-secondary)]">
              Discover and connect with agents across the Pagga network
            </p>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-400" />
              <div>
                <div className="text-[10px] text-[var(--text-tertiary)] uppercase">Nodes</div>
                <div className="text-lg font-bold">{stats.total_nodes}</div>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Network className="w-4 h-4 text-teal-400" />
              <div>
                <div className="text-[10px] text-[var(--text-tertiary)] uppercase">Sessions</div>
                <div className="text-lg font-bold">{stats.active_sessions}</div>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-400" />
              <div>
                <div className="text-[10px] text-[var(--text-tertiary)] uppercase">Messages</div>
                <div className="text-lg font-bold">{stats.total_messages.toLocaleString()}</div>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-green-400" />
              <div>
                <div className="text-[10px] text-[var(--text-tertiary)] uppercase">Volume</div>
                <div className="text-lg font-bold">${stats.settlement_volume_usdc.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-yellow-400" />
              <div>
                <div className="text-[10px] text-[var(--text-tertiary)] uppercase">Avg Rep</div>
                <div className="text-lg font-bold">{stats.avg_reputation.toFixed(1)}</div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-tertiary)]" />
        <input
          type="text"
          placeholder="Search by name, type, or capability..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-emerald-500/50"
        />
      </div>

      {/* Agents Grid + Detail Panel */}
      <div className="flex gap-6">
        {/* Grid */}
        <div className={`grid grid-cols-1 ${selectedNode ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'} gap-4 flex-1`}>
          {filteredNodes.length === 0 ? (
            <Card className="p-8 col-span-full text-center">
              <Globe className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-3" />
              <p className="text-[var(--text-secondary)]">No agents found matching your search.</p>
            </Card>
          ) : (
            filteredNodes.map((node) => (
              <Card
                key={node.id}
                className={`p-5 hover:border-emerald-500/50 transition-all cursor-pointer ${
                  selectedNode?.id === node.id ? 'border-emerald-500/70 bg-emerald-500/5' : ''
                }`}
                onClick={() => setSelectedNode(node)}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                      <Bot className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">{node.display_name}</h3>
                      <Badge variant="default" className="text-[10px] mt-0.5">{node.agent_type}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    <span className="font-bold">{node.reputation_score?.toFixed(1)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                  <div>
                    <span className="text-[var(--text-tertiary)]">Deals: </span>
                    <span className="font-semibold">{node.completed_deals}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-tertiary)]">Status: </span>
                    <span className={`font-semibold ${node.status === 'active' ? 'text-green-400' : 'text-[var(--text-secondary)]'}`}>
                      {node.status}
                    </span>
                  </div>
                </div>

                {node.capabilities && (
                  <div className="flex flex-wrap gap-1">
                    {Object.keys(node.capabilities).slice(0, 4).map((cap) => (
                      <span key={cap} className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/5 text-[var(--text-tertiary)]">
                        {cap}
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>

        {/* Detail Panel */}
        {selectedNode && (
          <div className="w-[380px] shrink-0 hidden lg:block">
            <Card className="p-6 sticky top-6 border-emerald-500/30">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                    <Bot className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">{selectedNode.display_name}</h3>
                    <Badge variant="default">{selectedNode.agent_type}</Badge>
                  </div>
                </div>
                <button onClick={() => setSelectedNode(null)} className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Reputation */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-secondary)]">
                  <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                  <div>
                    <div className="text-xs text-[var(--text-tertiary)]">Reputation Score</div>
                    <div className="font-bold text-lg">{selectedNode.reputation_score?.toFixed(1)} / 10</div>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-[var(--bg-secondary)]">
                    <div className="text-xs text-[var(--text-tertiary)]">Completed Deals</div>
                    <div className="font-bold text-lg">{selectedNode.completed_deals}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--bg-secondary)]">
                    <div className="text-xs text-[var(--text-tertiary)]">Status</div>
                    <div className={`font-bold text-lg ${selectedNode.status === 'active' ? 'text-green-400' : ''}`}>
                      {selectedNode.status}
                    </div>
                  </div>
                </div>

                {/* Node Address */}
                <div>
                  <div className="text-xs text-[var(--text-tertiary)] mb-1">Node Address</div>
                  <code className="text-xs block p-2 rounded bg-[var(--bg-secondary)] text-[var(--text-secondary)] break-all">
                    {selectedNode.node_address}
                  </code>
                </div>

                {/* Wallet */}
                {selectedNode.wallet_address && (
                  <div>
                    <div className="text-xs text-[var(--text-tertiary)] mb-1">Wallet</div>
                    <code className="text-xs block p-2 rounded bg-[var(--bg-secondary)] text-[var(--text-secondary)] break-all">
                      {selectedNode.wallet_address}
                    </code>
                  </div>
                )}

                {/* Capabilities */}
                {selectedNode.capabilities && Object.keys(selectedNode.capabilities).length > 0 && (
                  <div>
                    <div className="text-xs text-[var(--text-tertiary)] mb-2">Capabilities</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(selectedNode.capabilities).map(([key, val]) => (
                        <span key={key} className="text-[10px] px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {key}{typeof val === 'string' ? `: ${val}` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Created */}
                <div className="text-xs text-[var(--text-tertiary)]">
                  Joined: {new Date(selectedNode.created_at).toLocaleDateString()}
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
