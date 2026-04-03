'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { reportsService } from '@/lib/api/reports';
import type { ReportSummary, ReportTemplate, ReportSchedule } from '@/lib/api/reports';
import {
  BarChart3,
  FileText,
  Clock,
  Plus,
  Search,
  Loader2,
  Calendar,
  Sparkles,
  Trash2,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react';

const TYPE_LABELS: Record<string, string> = {
  income_statement: 'P&L',
  balance_sheet: 'Balance Sheet',
  cash_flow_statement: 'Cash Flow',
  runway_model: 'Runway',
  board_deck: 'Board Deck',
  kpi_dashboard: 'KPI',
  burn_report: 'Burn Rate',
  investor_update: 'Investor Update',
  unit_economics: 'Unit Economics',
  scenario_model: 'Scenario',
  headcount_plan: 'Headcount',
  treasury_dashboard: 'Treasury',
  defi_yield_report: 'DeFi Yield',
  transaction_ledger: 'Ledger',
  cap_table_summary: 'Cap Table',
  tax_1099_summary: '1099',
  general_ledger: 'GL',
  cohort_analysis: 'Cohort',
  revenue_waterfall: 'Waterfall',
  churn_analysis: 'Churn',
  general: 'General',
};

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  published: 'bg-green-500/10 text-green-400 border-green-500/30',
  archived: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
};

const CATEGORY_COLORS: Record<string, string> = {
  financial: 'from-blue-600 to-cyan-600',
  operational: 'from-purple-600 to-pink-600',
  investor: 'from-amber-600 to-orange-600',
};

export default function ReportsPage() {
  const router = useRouter();
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<ReportTemplate | null>(null);
  const [periodLabel, setPeriodLabel] = useState('');

  useEffect(() => {
    loadData();
  }, [filterType, filterStatus]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [reportsRes, templatesRes, schedulesRes] = await Promise.all([
        reportsService.listReports({
          type: filterType || undefined,
          status: filterStatus || undefined,
          limit: 50,
        }),
        reportsService.listTemplates(),
        reportsService.listSchedules(),
      ]);
      setReports(reportsRes.reports || []);
      setTotal(reportsRes.total);
      setTemplates(templatesRes.templates || []);
      setSchedules(schedulesRes.schedules || []);
    } catch (err) {
      console.error('[Reports] Failed to load reports:', err);
      console.error('[Reports] Error details:', JSON.stringify(err, null, 2));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedTemplate) return;
    try {
      setGenerating(true);
      const res = await reportsService.generateReport(selectedTemplate.slug, periodLabel);
      setShowGenerateModal(false);
      setSelectedTemplate(null);
      setPeriodLabel('');
      router.push(`/dashboard/reports/${res.report.id}`);
    } catch (err: any) {
      console.error('[Reports] Generation failed:', err);
      console.error('[Reports] Error details:', {
        message: err?.message,
        response: err?.response?.data,
        status: err?.response?.status,
      });
      setGenerating(false);
    }
  };

  const handleToggleSchedule = async (schedule: ReportSchedule) => {
    try {
      await reportsService.updateSchedule(schedule.id, { enabled: !schedule.enabled });
      loadData();
    } catch (err) {
      console.error('Failed to toggle schedule:', err);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    try {
      await reportsService.deleteSchedule(id);
      loadData();
    } catch (err) {
      console.error('Failed to delete schedule:', err);
    }
  };

  const filteredReports = reports.filter((r) => {
    if (!searchQuery) return true;
    return r.title.toLowerCase().includes(searchQuery.toLowerCase());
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
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-xl flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-[#F1F5F9]">Reports</h1>
            </div>
            <p className="text-[#64748B]">
              {total} report{total !== 1 ? 's' : ''} generated
            </p>
          </div>
          <button
            onClick={() => setShowGenerateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Generate Report
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search reports..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-blue-500/50"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] focus:outline-none focus:border-blue-500/50"
          >
            <option value="">All types</option>
            {templates.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] focus:outline-none focus:border-blue-500/50"
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {/* Reports List */}
        {filteredReports.length === 0 ? (
          <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-2xl py-12 text-center">
            <FileText className="w-12 h-12 text-[#475569] mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-[#F1F5F9] mb-2">No reports yet</h3>
            <p className="text-[#64748B] mb-4">Generate your first report using the AI agents</p>
            <button
              onClick={() => setShowGenerateModal(true)}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-medium hover:opacity-90"
            >
              Generate Report
            </button>
          </div>
        ) : (
          <div className="space-y-3 mb-8">
            {filteredReports.map((report) => (
              <div
                key={report.id}
                onClick={() => router.push(`/dashboard/reports/${report.id}`)}
                className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-5 hover:border-blue-500/40 transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-[#F1F5F9] truncate">
                        {report.title}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded-full border ${STATUS_COLORS[report.status] || STATUS_COLORS.draft}`}
                      >
                        {report.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-[#64748B]">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        {TYPE_LABELS[report.type] || report.type}
                      </span>
                      {report.period_label && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {report.period_label}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(report.created_at).toLocaleDateString()}
                      </span>
                      {report.version > 1 && (
                        <span className="text-[#94A3B8]">v{report.version}</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        {report.generated_by}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Schedules Section */}
        {schedules.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-[#F1F5F9] mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#2DDAB1]" />
              Scheduled Reports
            </h2>
            <div className="space-y-2">
              {schedules.map((schedule) => (
                <div
                  key={schedule.id}
                  className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => handleToggleSchedule(schedule)}
                      className="text-[#64748B] hover:text-[#F1F5F9]"
                    >
                      {schedule.enabled ? (
                        <ToggleRight className="w-6 h-6 text-[#2DDAB1]" />
                      ) : (
                        <ToggleLeft className="w-6 h-6" />
                      )}
                    </button>
                    <div>
                      <p className="text-[#F1F5F9] font-medium">
                        {schedule.template?.name || 'Unknown Template'}
                      </p>
                      <p className="text-sm text-[#64748B]">
                        {schedule.frequency} &middot; Next:{' '}
                        {new Date(schedule.next_run_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteSchedule(schedule.id)}
                    className="text-[#64748B] hover:text-red-400 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Generate Report Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-[#F1F5F9]">Generate Report</h2>
              <button
                onClick={() => {
                  setShowGenerateModal(false);
                  setSelectedTemplate(null);
                  setPeriodLabel('');
                }}
                className="text-[#64748B] hover:text-[#F1F5F9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!selectedTemplate ? (
              <>
                <p className="text-[#64748B] mb-4">Select a report template</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {templates.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => setSelectedTemplate(template)}
                      className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4 text-left hover:border-blue-500/40 transition-all"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div
                          className={`w-2 h-2 rounded-full bg-gradient-to-r ${CATEGORY_COLORS[template.category] || CATEGORY_COLORS.financial}`}
                        />
                        <span className="text-sm font-medium text-[#F1F5F9]">{template.name}</span>
                      </div>
                      <p className="text-xs text-[#64748B]">{template.description}</p>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4 mb-4">
                  <p className="text-sm text-[#64748B]">Selected</p>
                  <p className="text-[#F1F5F9] font-medium">{selectedTemplate.name}</p>
                </div>
                <div className="mb-6">
                  <label className="block text-sm font-medium text-[#94A3B8] mb-2">
                    Period (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. January 2026, Q1 2026"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-blue-500/50"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setSelectedTemplate(null)}
                    className="flex-1 py-2.5 border border-[#1E3A5F] rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#2A4A6F] transition-all"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="flex-1 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
