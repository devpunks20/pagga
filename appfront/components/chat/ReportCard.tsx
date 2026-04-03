'use client';

import { useState, useRef, type RefObject } from 'react';
import { TrendingUp, TrendingDown, Minus, FileText, Download, ChevronDown, ChevronUp } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import type { ParsedReport, ParsedTable, ParsedMetric } from '@/lib/reportParser';

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(11, 20, 38, 0.95)',
  border: '1px solid rgba(30, 58, 95, 0.8)',
  borderRadius: '8px',
  padding: '8px 12px',
  color: '#F1F5F9',
  fontSize: '12px',
};

interface ReportCardProps {
  report: ParsedReport;
  messageId: string;
  agentId?: string;
  timestamp?: string;
  compact?: boolean;
  chartRef?: RefObject<HTMLDivElement | null>;
  onExportPDF?: () => void;
  onExportJSON?: () => void;
}

export default function ReportCard({
  report,
  messageId,
  agentId,
  timestamp,
  compact = false,
  chartRef,
  onExportPDF,
  onExportJSON,
}: ReportCardProps) {
  const [expandedTables, setExpandedTables] = useState<Record<number, boolean>>({});
  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({});
  const localChartRef = useRef<HTMLDivElement>(null);
  const chartContainer = chartRef || localChartRef;

  const chartHeight = compact ? 180 : 250;
  const metricsGrid = compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4';
  const maxVisibleRows = compact ? 5 : 10;

  return (
    <div className="rounded-xl border border-[#1E3A5F] bg-[#0B1426] overflow-hidden">
      {/* Header */}
      {report.title && (
        <div className="px-4 py-3 border-b border-[#1E3A5F]/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2DDAB1]" />
            <h3 className="text-sm font-semibold text-[#F1F5F9]">{report.title}</h3>
          </div>
          {agentId && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1E3A5F]/60 text-[#94A3B8] uppercase tracking-wider">
              {agentId}
            </span>
          )}
        </div>
      )}

      {/* Summary */}
      {report.summary && !compact && (
        <div className="px-4 pt-3">
          <p className="text-xs text-[#94A3B8] leading-relaxed">{report.summary}</p>
        </div>
      )}

      {/* Metrics */}
      {report.metrics.length > 0 && (
        <div className={`grid ${metricsGrid} gap-2 p-4`}>
          {report.metrics.slice(0, compact ? 4 : 8).map((metric, i) => (
            <MetricCard key={i} metric={metric} />
          ))}
        </div>
      )}

      {/* Chart */}
      {report.chartData && (
        <div ref={chartContainer} className="px-4 pb-2">
          <div className="rounded-lg bg-[#111B2E] p-3 border border-[#1E3A5F]/40">
            <ReportChart data={report.chartData} height={chartHeight} />
          </div>
        </div>
      )}

      {/* Tables */}
      {report.tables.map((table, idx) => (
        <div key={idx} className="px-4 pb-3">
          <ReportTable
            table={table}
            maxRows={maxVisibleRows}
            expanded={!!expandedTables[idx]}
            onToggle={() =>
              setExpandedTables(prev => ({ ...prev, [idx]: !prev[idx] }))
            }
          />
        </div>
      ))}

      {/* Sections */}
      {!compact && report.sections.length > 0 && (
        <div className="px-4 pb-3 space-y-3">
          {report.sections.map((section, i) => {
            const isRecommendations = section.heading.toLowerCase().includes('recommended') ||
                                     section.heading.toLowerCase().includes('next steps');
            const isExpanded = expandedSections[i];

            return (
              <div key={i} className={isRecommendations ? "rounded-lg border border-[#1E3A5F]/40 bg-[#111B2E]/30" : ""}>
                <button
                  onClick={() => isRecommendations && setExpandedSections(prev => ({ ...prev, [i]: !prev[i] }))}
                  className={`w-full text-left ${isRecommendations ? "px-3 py-2 flex items-center justify-between hover:bg-[#1E3A5F]/20 transition-colors cursor-pointer" : ""}`}
                  disabled={!isRecommendations}
                >
                  <h4 className="text-xs font-semibold text-[#F1F5F9]">{parseMarkdown(section.heading)}</h4>
                  {isRecommendations && (
                    <span className="text-[#64748B] text-xs flex items-center gap-1">
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </span>
                  )}
                </button>
                {(!isRecommendations || isExpanded) && (
                  <div className={isRecommendations ? "px-3 pb-2" : ""}>
                    {section.content && (
                      <p className="text-xs text-[#94A3B8] leading-relaxed mt-1">{parseMarkdown(section.content)}</p>
                    )}
                    {section.bullets && (
                      <ul className="mt-1.5 space-y-1">
                        {section.bullets.map((b, j) => (
                          <li key={j} className="text-xs text-[#94A3B8] flex items-start gap-1.5">
                            <span className="text-[#2DDAB1] mt-0.5">•</span>
                            <span>{parseMarkdown(b)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Export bar */}
      {(onExportPDF || onExportJSON) && (
        <div className="px-4 py-2.5 border-t border-[#1E3A5F]/60 flex items-center gap-2">
          {onExportPDF && (
            <button
              onClick={onExportPDF}
              className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-md bg-[#1E3A5F]/50 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E3A5F] transition-colors"
            >
              <FileText className="w-3 h-3" />
              Download PDF
            </button>
          )}
          {onExportJSON && (
            <button
              onClick={onExportJSON}
              className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-md bg-[#1E3A5F]/50 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E3A5F] transition-colors"
            >
              <Download className="w-3 h-3" />
              Download JSON
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Parse simple markdown: **bold** -> <strong>bold</strong>
 * Returns JSX with bold text properly formatted
 * Also cleans up corrupted emoji sequences
 */
function parseMarkdown(text: string): React.ReactNode {
  // Clean up corrupted emoji sequences (like Ø=Ü°, Ø=ÜÜ, Ø<ßa, etc.)
  // These are garbled UTF-8 emoji characters
  let cleaned = text.replace(/[ØÜßà-ÿ][=<][ÜÜßà-ÿ°]+\s*/g, '');

  const parts: React.ReactNode[] = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(cleaned)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push(cleaned.slice(lastIndex, match.index));
    }
    // Add bold text
    parts.push(<strong key={match.index} className="font-semibold">{match[1]}</strong>);
    lastIndex = regex.lastIndex;
  }

  // Add remaining text
  if (lastIndex < cleaned.length) {
    parts.push(cleaned.slice(lastIndex));
  }

  return parts.length > 0 ? parts : cleaned;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MetricCard({ metric }: { metric: ParsedMetric }) {
  const TrendIcon =
    metric.trend === 'up' ? TrendingUp : metric.trend === 'down' ? TrendingDown : Minus;
  const trendColor =
    metric.trend === 'up'
      ? 'text-emerald-400'
      : metric.trend === 'down'
        ? 'text-red-400'
        : 'text-[#94A3B8]';

  return (
    <div className="rounded-lg bg-[#111B2E] border border-[#1E3A5F]/40 p-3">
      <p className="text-[10px] text-[#94A3B8] uppercase tracking-wider mb-1 truncate">
        {metric.label}
      </p>
      <p className="text-sm font-bold text-[#F1F5F9]">{metric.value}</p>
      {metric.change && (
        <div className={`flex items-center gap-1 mt-0.5 ${trendColor}`}>
          <TrendIcon className="w-3 h-3" />
          <span className="text-[10px]">{metric.change}</span>
        </div>
      )}
    </div>
  );
}

function ReportChart({
  data,
  height,
}: {
  data: NonNullable<ParsedReport['chartData']>;
  height: number;
}) {
  const chartData = data.labels.map((label, index) => ({
    name: label,
    ...data.datasets.reduce(
      (acc, dataset) => ({
        ...acc,
        [dataset.label]: dataset.data[index],
      }),
      {} as Record<string, number>,
    ),
  }));

  const axisProps = {
    stroke: '#71717A',
    fontSize: 11,
    tickLine: false as const,
    axisLine: false as const,
  };

  switch (data.chartType) {
    case 'line':
      return (
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="name" {...axisProps} />
            <YAxis {...axisProps} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: 11, color: '#94A3B8' }} />
            {data.datasets.map((ds, i) => (
              <Line
                key={ds.label}
                type="monotone"
                dataKey={ds.label}
                stroke={COLORS[i % COLORS.length]}
                strokeWidth={2}
                dot={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      );

    case 'pie': {
      const pieData = data.labels.map((label, i) => ({
        name: label,
        value: data.datasets[0].data[i],
      }));
      return (
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={pieData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) =>
                `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`
              }
              outerRadius={height * 0.35}
              fill="#8884d8"
              dataKey="value"
              fontSize={11}
            >
              {pieData.map((_, i) => (
                <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    case 'bar':
    default:
      return (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="name" {...axisProps} />
            <YAxis {...axisProps} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: 11, color: '#94A3B8' }} />
            {data.datasets.map((ds, i) => (
              <Bar
                key={ds.label}
                dataKey={ds.label}
                fill={COLORS[i % COLORS.length]}
                radius={[4, 4, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      );
  }
}

function ReportTable({
  table,
  maxRows,
  expanded,
  onToggle,
}: {
  table: ParsedTable;
  maxRows: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const visibleRows = expanded ? table.rows : table.rows.slice(0, maxRows);
  const hasMore = table.rows.length > maxRows;

  return (
    <div className="rounded-lg border border-[#1E3A5F]/40 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#111B2E]">
              {table.headers.map((h, i) => (
                <th
                  key={i}
                  className="px-3 py-2 text-left text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A5F]/30">
            {visibleRows.map((row, ri) => (
              <tr key={ri} className="hover:bg-[#111B2E]/50 transition-colors">
                {row.map((cell, ci) => (
                  <td key={ci} className="px-3 py-2 text-[#F1F5F9] whitespace-nowrap">
                    {parseMarkdown(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-center gap-1 py-1.5 text-[10px] text-[#94A3B8] hover:text-[#F1F5F9] bg-[#111B2E]/50 transition-colors"
        >
          {expanded ? (
            <>
              Show less <ChevronUp className="w-3 h-3" />
            </>
          ) : (
            <>
              Show all {table.rows.length} rows <ChevronDown className="w-3 h-3" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
