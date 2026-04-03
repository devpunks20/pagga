'use client';

import { useState, useEffect } from 'react';
import { memoriesService } from '@/lib/api/memories';
import type { CompanyMemory } from '@/lib/api/memories';
import {
  Brain,
  Search,
  Loader2,
  Trash2,
  Pencil,
  X,
  Check,
  Sparkles,
  Tag,
  Clock,
  Bot,
  Plus,
  Download,
} from 'lucide-react';

const CATEGORY_COLORS: Record<string, string> = {
  preference: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  decision: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  pattern: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  correction: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  fact: 'bg-green-500/10 text-green-400 border-green-500/30',
};

const AGENT_LABELS: Record<string, string> = {
  cfo: 'CFO',
  compliance: 'Compliance',
  legal: 'Legal',
  payroll: 'Payroll',
  formation: 'Formation',
  intelligence: 'Intelligence',
  internal_cfo: 'Internal CFO',
  shared: 'All Agents',
};

export default function MemoriesPage() {
  const [memories, setMemories] = useState<CompanyMemory[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterAgent, setFilterAgent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMemory, setNewMemory] = useState({ category: 'fact', topic: '', content: '', agent_id: 'shared', shared: true });
  const [isAdding, setIsAdding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await memoriesService.listMemories({ limit: 100 });
      setMemories(res.memories || []);
      setTotal(res.total);
    } catch (err) {
      console.error('Failed to load memories:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (memory: CompanyMemory) => {
    setEditingId(memory.id);
    setEditContent(memory.content);
  };

  const handleSaveEdit = async (id: string) => {
    try {
      await memoriesService.updateMemory(id, { content: editContent });
      setEditingId(null);
      setEditContent('');
      loadData();
    } catch (err) {
      console.error('Failed to update memory:', err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await memoriesService.deleteMemory(id);
      setDeletingId(null);
      loadData();
    } catch (err) {
      console.error('Failed to delete memory:', err);
    }
  };

  const handleAddMemory = async () => {
    if (!newMemory.topic.trim() || !newMemory.content.trim()) return;
    try {
      setIsAdding(true);
      await memoriesService.createMemory({
        category: newMemory.category,
        topic: newMemory.topic.toLowerCase().replace(/\s+/g, '_'),
        content: newMemory.content,
        agent_id: newMemory.agent_id,
        shared: newMemory.shared,
      });
      setShowAddForm(false);
      setNewMemory({ category: 'fact', topic: '', content: '', agent_id: 'shared', shared: true });
      loadData();
    } catch (err) {
      console.error('Failed to create memory:', err);
    } finally {
      setIsAdding(false);
    }
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const blob = await memoriesService.exportMemories();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `memories-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export memories:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const filteredMemories = memories.filter((m) => {
    if (filterCategory && m.category !== filterCategory) return false;
    if (filterAgent && m.agent_id !== filterAgent) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        m.topic.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-[#2DDAB1] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-[#F1F5F9]">Agent Memory</h1>
            </div>
            <p className="text-[#64748B]">
              {total} memor{total !== 1 ? 'ies' : 'y'} extracted from conversations — agents use these to remember your preferences and decisions
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 rounded-xl text-white text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Memory
            </button>
            <button
              onClick={handleExport}
              disabled={isExporting || memories.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] hover:border-purple-500/30 rounded-xl text-[#94A3B8] text-sm font-medium transition-colors disabled:opacity-50"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Export
            </button>
          </div>
        </div>

        {/* Add Memory Form */}
        {showAddForm && (
          <div className="bg-[#111B2E] border border-purple-500/30 rounded-2xl p-5 mb-6">
            <h3 className="text-base font-semibold text-[#F1F5F9] mb-4">Add a new memory</h3>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Topic</label>
                <input
                  type="text"
                  placeholder="e.g., preferred payment terms"
                  value={newMemory.topic}
                  onChange={(e) => setNewMemory({ ...newMemory, topic: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-purple-500/50 text-sm"
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs text-[#64748B] mb-1">Category</label>
                  <select
                    value={newMemory.category}
                    onChange={(e) => setNewMemory({ ...newMemory, category: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-purple-500/50 text-sm"
                  >
                    <option value="fact">Fact</option>
                    <option value="preference">Preference</option>
                    <option value="decision">Decision</option>
                    <option value="pattern">Pattern</option>
                    <option value="correction">Correction</option>
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-[#64748B] mb-1">Agent</label>
                  <select
                    value={newMemory.agent_id}
                    onChange={(e) => setNewMemory({ ...newMemory, agent_id: e.target.value, shared: e.target.value === 'shared' })}
                    className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-purple-500/50 text-sm"
                  >
                    <option value="shared">All Agents</option>
                    <option value="cfo">CFO</option>
                    <option value="legal">Legal</option>
                    <option value="compliance">Compliance</option>
                    <option value="payroll">Payroll</option>
                    <option value="formation">Formation</option>
                    <option value="intelligence">Intelligence</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-xs text-[#64748B] mb-1">Content</label>
              <textarea
                placeholder="e.g., Our fiscal year starts in April"
                value={newMemory.content}
                onChange={(e) => setNewMemory({ ...newMemory, content: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-purple-500/50 text-sm resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setShowAddForm(false); setNewMemory({ category: 'fact', topic: '', content: '', agent_id: 'shared', shared: true }); }}
                className="px-4 py-2 text-sm text-[#64748B] hover:text-[#F1F5F9] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddMemory}
                disabled={isAdding || !newMemory.topic.trim() || !newMemory.content.trim()}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {isAdding && <Loader2 className="w-3 h-3 animate-spin" />}
                Save Memory
              </button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search memories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] focus:outline-none focus:border-purple-500/50"
          >
            <option value="">All categories</option>
            <option value="preference">Preferences</option>
            <option value="decision">Decisions</option>
            <option value="pattern">Patterns</option>
            <option value="correction">Corrections</option>
            <option value="fact">Facts</option>
          </select>
          <select
            value={filterAgent}
            onChange={(e) => setFilterAgent(e.target.value)}
            className="px-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] focus:outline-none focus:border-purple-500/50"
          >
            <option value="">All agents</option>
            <option value="shared">Shared (all agents)</option>
            <option value="cfo">CFO</option>
            <option value="legal">Legal</option>
            <option value="compliance">Compliance</option>
            <option value="payroll">Payroll</option>
            <option value="formation">Formation</option>
            <option value="intelligence">Intelligence</option>
          </select>
        </div>

        {/* Memories List */}
        {filteredMemories.length === 0 ? (
          <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-2xl py-12 text-center">
            <Brain className="w-12 h-12 text-[#475569] mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-[#F1F5F9] mb-2">
              {memories.length === 0 ? 'No memories yet' : 'No matching memories'}
            </h3>
            <p className="text-[#64748B] mb-4">
              {memories.length === 0
                ? 'Memories are automatically extracted from your conversations with AI agents'
                : 'Try adjusting your filters'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMemories.map((memory) => (
              <div
                key={memory.id}
                className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-5 hover:border-purple-500/30 transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                      <h3 className="text-base font-semibold text-[#F1F5F9]">
                        {memory.topic.replace(/_/g, ' ')}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded-full border ${CATEGORY_COLORS[memory.category] || CATEGORY_COLORS.fact}`}
                      >
                        {memory.category}
                      </span>
                      {memory.shared && (
                        <span className="px-2 py-0.5 text-xs font-medium rounded-full border border-pink-500/30 bg-pink-500/10 text-pink-400">
                          shared
                        </span>
                      )}
                    </div>

                    {editingId === memory.id ? (
                      <div className="flex gap-2 mt-2">
                        <input
                          type="text"
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="flex-1 px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-purple-500/50"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSaveEdit(memory.id)}
                          className="p-2 text-green-400 hover:text-green-300"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-2 text-[#64748B] hover:text-[#F1F5F9]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <p className="text-[#94A3B8] text-sm">{memory.content}</p>
                    )}

                    <div className="flex items-center gap-4 text-xs text-[#64748B] mt-3">
                      <span className="inline-flex items-center gap-1">
                        <Bot className="w-3 h-3" />
                        {AGENT_LABELS[memory.agent_id] || memory.agent_id}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        {Math.round(memory.confidence * 100)}% confidence
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        Used {memory.use_count}x
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(memory.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {editingId !== memory.id && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEdit(memory)}
                        className="p-2 text-[#64748B] hover:text-purple-400 transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {deletingId === memory.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDelete(memory.id)}
                            className="p-2 text-red-400 hover:text-red-300"
                            title="Confirm delete"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeletingId(null)}
                            className="p-2 text-[#64748B] hover:text-[#F1F5F9]"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeletingId(memory.id)}
                          className="p-2 text-[#64748B] hover:text-red-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
