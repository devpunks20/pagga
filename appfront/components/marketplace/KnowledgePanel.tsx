'use client';

import { useState, useEffect, useCallback } from 'react';
import { marketplaceService } from '@/lib/api/marketplace';
import { knowledgeBaseService } from '@/lib/api/knowledge-base';
import type { KBDocumentBasic, MemoryBasic } from '@/lib/api/marketplace';
import type { KBDocument } from '@/lib/api/knowledge-base';

const AGENTS = [
  { id: 'cfo', name: 'CFO', icon: '💰' },
  { id: 'legal', name: 'Legal', icon: '📜' },
  { id: 'compliance', name: 'Compliance', icon: '🛡️' },
  { id: 'payroll', name: 'Payroll', icon: '💸' },
  { id: 'formation', name: 'Formation', icon: '🏛️' },
  { id: 'intelligence', name: 'Intelligence', icon: '📊' },
];

const CATEGORY_COLORS: Record<string, string> = {
  preference: 'bg-blue-500/20 text-blue-300',
  decision: 'bg-purple-500/20 text-purple-300',
  pattern: 'bg-green-500/20 text-green-300',
  correction: 'bg-red-500/20 text-red-300',
  fact: 'bg-yellow-500/20 text-yellow-300',
};

export default function KnowledgePanel() {
  const [selectedAgent, setSelectedAgent] = useState('cfo');
  const [docs, setDocs] = useState<KBDocumentBasic[]>([]);
  const [memories, setMemories] = useState<MemoryBasic[]>([]);
  const [allDocs, setAllDocs] = useState<KBDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Load agent knowledge when agent changes
  const loadKnowledge = useCallback(async () => {
    setLoading(true);
    try {
      const data = await marketplaceService.getAgentKnowledge(selectedAgent);
      setDocs(data.documents || []);
      setMemories(data.memories || []);
    } catch {
      setDocs([]);
      setMemories([]);
    }
    setLoading(false);
  }, [selectedAgent]);

  // Load all docs for sharing
  useEffect(() => {
    knowledgeBaseService.listDocuments({ limit: 50 }).then((data) => {
      setAllDocs(data.documents || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    loadKnowledge();
  }, [loadKnowledge]);

  const handleShare = async (docId: string) => {
    setSharing(docId);
    try {
      await marketplaceService.shareDocumentWithAgent(selectedAgent, docId, 'user');
      await loadKnowledge();
    } catch {}
    setSharing(null);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await knowledgeBaseService.uploadDocument(file, file.name);
      // Refresh all docs
      const data = await knowledgeBaseService.listDocuments({ limit: 50 });
      setAllDocs(data.documents || []);
    } catch {}
    setUploading(false);
    e.target.value = '';
  };

  // Docs not yet shared with this agent
  const docIds = new Set(docs.map((d) => d.id));
  const unshareDocs = allDocs.filter((d) => !docIds.has(d.id) && d.status === 'indexed');

  return (
    <div className="flex gap-4 h-full">
      {/* Agent list */}
      <div className="w-48 flex-shrink-0 space-y-1">
        <p className="text-xs text-white/40 mb-2 uppercase tracking-wider">Agents</p>
        {AGENTS.map((agent) => (
          <button
            key={agent.id}
            onClick={() => setSelectedAgent(agent.id)}
            className={`w-full text-left flex items-center gap-2 p-2 rounded-lg transition-colors ${
              selectedAgent === agent.id
                ? 'bg-purple-500/10 border border-purple-500/30'
                : 'hover:bg-white/5 border border-transparent'
            }`}
          >
            <span className="text-sm">{agent.icon}</span>
            <span className="text-xs text-white/70">{agent.name}</span>
          </button>
        ))}
      </div>

      {/* Knowledge content */}
      <div className="flex-1 space-y-4 overflow-y-auto">
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-16 rounded-lg bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Documents section */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs text-white/50 uppercase tracking-wider">
                  Documents ({docs.length})
                </h3>
                <label className="text-xs text-purple-400 hover:text-purple-300 cursor-pointer transition-colors">
                  {uploading ? 'Uploading...' : '+ Upload'}
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.txt,.md"
                    onChange={handleUpload}
                    disabled={uploading}
                  />
                </label>
              </div>

              {docs.length === 0 ? (
                <p className="text-xs text-white/30 py-4 text-center">
                  No documents shared with this agent yet
                </p>
              ) : (
                <div className="space-y-1.5">
                  {docs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-white/5 border border-white/10"
                    >
                      <svg className="w-4 h-4 text-white/30 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-white/70 truncate">{doc.title || doc.file_name}</p>
                        <p className="text-[10px] text-white/30">
                          {doc.chunk_count} chunks
                          {doc.status !== 'indexed' && (
                            <span className="ml-2 text-yellow-400">{doc.status}</span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Shareable docs */}
              {unshareDocs.length > 0 && (
                <div className="mt-3">
                  <p className="text-[10px] text-white/30 mb-1.5">Share with this agent:</p>
                  <div className="space-y-1">
                    {unshareDocs.slice(0, 5).map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between p-2 rounded-lg border border-dashed border-white/10 hover:border-purple-500/30 transition-colors"
                      >
                        <span className="text-xs text-white/40 truncate">{doc.title || doc.file_name}</span>
                        <button
                          onClick={() => handleShare(doc.id)}
                          disabled={sharing === doc.id}
                          className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 disabled:opacity-50 transition-colors flex-shrink-0 ml-2"
                        >
                          {sharing === doc.id ? '...' : 'Share'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Memories section */}
            <div>
              <h3 className="text-xs text-white/50 uppercase tracking-wider mb-2">
                Memories ({memories.length})
              </h3>
              {memories.length === 0 ? (
                <p className="text-xs text-white/30 py-4 text-center">
                  No memories for this agent yet. Chat with the agent to build institutional knowledge.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {memories.map((mem) => (
                    <div
                      key={mem.id}
                      className="p-2.5 rounded-lg bg-white/5 border border-white/10"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${CATEGORY_COLORS[mem.category] || 'bg-white/10 text-white/50'}`}>
                          {mem.category}
                        </span>
                        <span className="text-[10px] text-white/30">{mem.topic}</span>
                        {mem.shared && (
                          <span className="text-[10px] text-purple-300/50">shared</span>
                        )}
                      </div>
                      <p className="text-xs text-white/60 line-clamp-2">{mem.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
