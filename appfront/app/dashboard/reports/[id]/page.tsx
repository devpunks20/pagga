'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { reportsService } from '@/lib/api/reports';
import type { ReportDetail, ReportSummary } from '@/lib/api/reports';
import { parseReport } from '@/lib/reportParser';
import type { ParsedReport } from '@/lib/reportParser';
import { exportReportPDF, exportReportJSON } from '@/lib/reportExport';
import ReportCard from '@/components/chat/ReportCard';
import {
  ArrowLeft,
  Download,
  FileJson,
  Clock,
  Sparkles,
  MessageSquare,
  History,
  Loader2,
  CheckCircle,
  Archive,
  FileEdit,
} from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  published: 'bg-green-500/10 text-green-400 border-green-500/30',
  archived: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
};

export default function ReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const chartRef = useRef<HTMLDivElement>(null);
  const id = params.id as string;

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [parsed, setParsed] = useState<ParsedReport | null>(null);
  const [history, setHistory] = useState<ReportSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    loadReport();
  }, [id]);

  const loadReport = async () => {
    try {
      setIsLoading(true);
      const res = await reportsService.getReport(id);
      const r = res.report;
      setReport(r);

      // Build ParsedReport from parsed_data or fall back to re-parsing markdown
      const pd = r.parsed_data;
      if (pd && pd.metrics && pd.metrics.length > 0) {
        setParsed({
          isReport: true,
          title: r.title,
          summary: pd.summary || '',
          metrics: pd.metrics || [],
          tables: pd.tables || [],
          sections: pd.sections || [],
          chartData: pd.chartData,
          rawText: r.raw_markdown,
        });
      } else {
        const p = parseReport(r.raw_markdown);
        setParsed(p);
      }

      // Load version history
      if (r.type) {
        try {
          const histRes = await reportsService.getReportHistory(r.type, r.period_label);
          setHistory(histRes.reports || []);
        } catch {
          // non-critical
        }
      }
    } catch (err) {
      console.error('Failed to load report:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!parsed) return;
    await exportReportPDF(parsed, chartRef.current || undefined);
  };

  const handleExportJSON = () => {
    if (!parsed) return;
    exportReportJSON(parsed, report?.title);
  };

  const handleStatusChange = async (status: string) => {
    if (!report) return;
    try {
      await reportsService.updateReportStatus(report.id, status);
      setReport({ ...report, status: status as any });
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-[#2DDAB1] animate-spin" />
      </div>
    );
  }

  if (!report || !parsed) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#F1F5F9] text-lg mb-4">Report not found</p>
          <button
            onClick={() => router.push('/dashboard/reports')}
            className="text-[#2DDAB1] hover:underline"
          >
            Back to Reports
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Back + Actions Bar */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.push('/dashboard/reports')}
            className="flex items-center gap-2 text-[#64748B] hover:text-[#F1F5F9] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Reports
          </button>

          <div className="flex items-center gap-2">
            {/* Status Actions */}
            {report.status === 'draft' && (
              <button
                onClick={() => handleStatusChange('published')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 text-green-400 border border-green-500/30 rounded-lg text-sm hover:bg-green-500/20"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                Publish
              </button>
            )}
            {report.status === 'published' && (
              <button
                onClick={() => handleStatusChange('archived')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-500/10 text-slate-400 border border-slate-500/30 rounded-lg text-sm hover:bg-slate-500/20"
              >
                <Archive className="w-3.5 h-3.5" />
                Archive
              </button>
            )}
            {report.status === 'archived' && (
              <button
                onClick={() => handleStatusChange('draft')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-lg text-sm hover:bg-amber-500/20"
              >
                <FileEdit className="w-3.5 h-3.5" />
                Unarchive
              </button>
            )}

            {/* History toggle */}
            {history.length > 1 && (
              <button
                onClick={() => setShowHistory(!showHistory)}
                className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-sm transition-all ${showHistory ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' : 'bg-[#111B2E] text-[#64748B] border-[#1E3A5F] hover:text-[#F1F5F9]'}`}
              >
                <History className="w-3.5 h-3.5" />
                v{report.version} ({history.length} versions)
              </button>
            )}

            {/* Chat link */}
            {report.chat_message_id && (
              <button
                onClick={() => router.push('/dashboard/chat')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-sm text-[#64748B] hover:text-[#F1F5F9]"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                View in Chat
              </button>
            )}

            {/* Export */}
            <button
              onClick={handleExportPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-sm text-[#64748B] hover:text-[#F1F5F9]"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-sm text-[#64748B] hover:text-[#F1F5F9]"
            >
              <FileJson className="w-3.5 h-3.5" />
              JSON
            </button>
          </div>
        </div>

        {/* Report Header */}
        <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-2xl p-6 mb-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#F1F5F9] mb-2">{report.title}</h1>
              <div className="flex items-center gap-4 text-sm text-[#64748B]">
                <span
                  className={`px-2 py-0.5 text-xs font-medium rounded-full border ${STATUS_COLORS[report.status]}`}
                >
                  {report.status}
                </span>
                {report.period_label && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {report.period_label}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Generated by {report.generated_by}
                </span>
                <span>{new Date(report.created_at).toLocaleString()}</span>
                {report.generation_meta?.tokens_used && (
                  <span>{report.generation_meta.tokens_used} tokens</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-6">
          {/* Main Report Content */}
          <div className="flex-1 min-w-0">
            <ReportCard
              report={parsed}
              messageId={report.id}
              agentId={report.generated_by}
              timestamp={report.created_at}
              compact={false}
              chartRef={chartRef}
              onExportPDF={handleExportPDF}
              onExportJSON={handleExportJSON}
            />
          </div>

          {/* Version History Sidebar */}
          {showHistory && history.length > 1 && (
            <div className="w-64 flex-shrink-0">
              <h3 className="text-sm font-medium text-[#94A3B8] mb-3">Version History</h3>
              <div className="space-y-2">
                {history.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => {
                      if (h.id !== id) router.push(`/dashboard/reports/${h.id}`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      h.id === id
                        ? 'bg-blue-500/10 border-blue-500/30'
                        : 'bg-[#111B2E] border-[#1E3A5F] hover:border-blue-500/20'
                    }`}
                  >
                    <p className="text-sm font-medium text-[#F1F5F9]">Version {h.version}</p>
                    <p className="text-xs text-[#64748B]">
                      {new Date(h.created_at).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
