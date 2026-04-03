// reportParser.ts — Detects structured content in agent responses and parses
// them into typed objects that ReportCard can render visually.

export interface ParsedMetric {
  label: string;
  value: string;
  change?: string;   // e.g. "+12.5%"
  trend?: 'up' | 'down' | 'neutral';
}

export interface ParsedTable {
  headers: string[];
  rows: string[][];
}

export interface ParsedSection {
  heading: string;
  content: string;
  bullets?: string[];
}

export interface ParsedChartData {
  chartType: 'bar' | 'line' | 'pie';
  labels: string[];
  datasets: Array<{ label: string; data: number[] }>;
}

export interface ParsedReport {
  isReport: boolean;
  title?: string;
  summary?: string;
  metrics: ParsedMetric[];
  tables: ParsedTable[];
  sections: ParsedSection[];
  chartData?: ParsedChartData;
  rawText: string;
}

// ─── Detection ────────────────────────────────────────────────────────────────

function hasMarkdownTable(text: string): boolean {
  // A markdown table has at least one header row, a separator row with dashes, and a data row
  const lines = text.split('\n');
  for (let i = 0; i < lines.length - 2; i++) {
    const a = lines[i].trim();
    const b = lines[i + 1].trim();
    if (
      a.includes('|') &&
      b.includes('|') &&
      /^[\s|:-]+$/.test(b) &&
      b.includes('-')
    ) {
      return true;
    }
  }
  return false;
}

function countMetricPatterns(text: string): number {
  // Patterns like "Label: $1,234" or "Label: 42.5%" or "Revenue: 100,000 USDC"
  const metricRe = /[\w\s]+:\s*[$€£]?[\d,]+\.?\d*\s*(%|[A-Z]{2,5})?/g;
  const matches = text.match(metricRe);
  return matches ? matches.length : 0;
}

function countHeadings(text: string): number {
  const h = text.match(/^#{1,4}\s+.+$/gm);
  const bold = text.match(/^\*\*[^*]+\*\*:?\s*$/gm);
  return (h ? h.length : 0) + (bold ? bold.length : 0);
}

function countBullets(text: string): number {
  const bullets = text.match(/^[\s]*[-•*]\s+.+$/gm);
  return bullets ? bullets.length : 0;
}

/** Returns true when 2+ structural signals are detected. */
export function isReportContent(text: string): boolean {
  let signals = 0;

  if (hasMarkdownTable(text)) signals++;
  if (countMetricPatterns(text) >= 3) signals++;
  if (countHeadings(text) >= 2) signals++;
  if (countBullets(text) >= 5) signals++;
  if (text.length > 500 && signals > 0) signals++; // long + any structure

  return signals >= 2;
}

// ─── Extraction ───────────────────────────────────────────────────────────────

export function extractMetrics(text: string): ParsedMetric[] {
  const metrics: ParsedMetric[] = [];
  const seen = new Set<string>();

  // Pattern: "Label: $1,234.56 (+12.5%)" or "Label: 42%" or "Label: 100,000 USDC"
  const re =
    /([A-Z][\w\s/&-]{1,40}):\s*([$€£]?[\d,]+\.?\d*\s*(?:%|[A-Z]{2,5})?)\s*(?:\(([+-][\d.]+%?)\))?/gm;

  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const label = m[1].trim();
    const value = m[2].trim();
    const change = m[3]?.trim();

    // Skip labels that look like table separators or very long labels
    if (label.includes('---') || label.length > 35) continue;
    // Dedupe
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    let trend: 'up' | 'down' | 'neutral' | undefined;
    if (change) {
      trend = change.startsWith('+') ? 'up' : change.startsWith('-') ? 'down' : 'neutral';
    }

    metrics.push({ label, value, change, trend });
  }

  return metrics;
}

export function extractTables(text: string): ParsedTable[] {
  const tables: ParsedTable[] = [];
  const lines = text.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    // Detect start of markdown table: line with pipes followed by separator
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^[\s|:-]+$/.test(lines[i + 1].trim()) &&
      lines[i + 1].includes('-')
    ) {
      const headers = line
        .split('|')
        .map(h => h.trim())
        .filter(Boolean);

      i += 2; // skip header + separator
      const rows: string[][] = [];

      while (i < lines.length && lines[i].trim().includes('|')) {
        const cells = lines[i]
          .trim()
          .split('|')
          .map(c => c.trim())
          .filter(Boolean);
        if (cells.length > 0) rows.push(cells);
        i++;
      }

      if (headers.length > 0 && rows.length > 0) {
        tables.push({ headers, rows });
      }
    } else {
      i++;
    }
  }

  return tables;
}

export function extractSections(text: string): ParsedSection[] {
  const sections: ParsedSection[] = [];
  // Split on markdown headings or bold headings
  const parts = text.split(/^(#{1,4}\s+.+|\*\*[^*]+\*\*:?)$/gm);

  for (let i = 1; i < parts.length; i += 2) {
    const heading = parts[i]
      .replace(/^#+\s+/, '')
      .replace(/\*\*/g, '')
      .replace(/:$/, '')
      .trim();
    const body = (parts[i + 1] || '').trim();
    if (!heading) continue;

    const bullets: string[] = [];
    const contentLines: string[] = [];

    for (const line of body.split('\n')) {
      const bm = line.match(/^\s*[-•*]\s+(.+)$/);
      if (bm) {
        bullets.push(bm[1].trim());
      } else if (line.trim()) {
        contentLines.push(line.trim());
      }
    }

    sections.push({
      heading,
      content: contentLines.join('\n'),
      bullets: bullets.length > 0 ? bullets : undefined,
    });
  }

  return sections;
}

export function extractChartData(
  metrics: ParsedMetric[],
  tables: ParsedTable[],
): ParsedChartData | undefined {
  // Try to infer chart data from tables first
  for (const table of tables) {
    if (table.rows.length < 2) continue;

    // Check if first column is categories and rest are numeric
    const numericCols: number[] = [];
    for (let c = 1; c < table.headers.length; c++) {
      const allNumeric = table.rows.every(row => {
        const val = (row[c] || '').replace(/[$€£,%\s]/g, '').replace(/,/g, '');
        return !isNaN(parseFloat(val));
      });
      if (allNumeric) numericCols.push(c);
    }

    if (numericCols.length > 0) {
      const labels = table.rows.map(row => row[0] || '');

      // Temporal detection: labels that look like dates/months
      const temporal = labels.some(l =>
        /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|q[1-4]|20\d{2}|\d{1,2}\/)/i.test(l),
      );

      const datasets = numericCols.map(c => ({
        label: table.headers[c],
        data: table.rows.map(row => {
          const val = (row[c] || '0').replace(/[$€£,%\s]/g, '').replace(/,/g, '');
          return parseFloat(val) || 0;
        }),
      }));

      const chartType: 'bar' | 'line' | 'pie' =
        temporal ? 'line' : datasets.length === 1 && labels.length <= 6 ? 'pie' : 'bar';

      return { chartType, labels, datasets };
    }
  }

  // Fall back to metrics if we have enough numeric ones
  if (metrics.length >= 3) {
    const numericMetrics = metrics.filter(m => {
      const val = m.value.replace(/[$€£,%\s]/g, '').replace(/,/g, '');
      return !isNaN(parseFloat(val)) && parseFloat(val) > 0;
    });

    if (numericMetrics.length >= 3) {
      return {
        chartType: numericMetrics.length <= 6 ? 'pie' : 'bar',
        labels: numericMetrics.map(m => m.label),
        datasets: [
          {
            label: 'Value',
            data: numericMetrics.map(m => {
              const val = m.value.replace(/[$€£,%\s]/g, '').replace(/,/g, '');
              return parseFloat(val) || 0;
            }),
          },
        ],
      };
    }
  }

  return undefined;
}

function extractTitle(text: string): string | undefined {
  // First heading in the response
  const match = text.match(/^#{1,3}\s+(.+)$/m);
  if (match) return match[1].replace(/\*\*/g, '').trim();
  // Or first bold line
  const bold = text.match(/^\*\*([^*]+)\*\*\s*$/m);
  if (bold) return bold[1].trim();
  return undefined;
}

function extractSummary(text: string): string | undefined {
  // Take the first non-heading, non-empty paragraph (up to 300 chars)
  const lines = text.split('\n');
  for (const line of lines) {
    let t = line.trim();
    if (
      t &&
      !t.startsWith('#') &&
      !t.startsWith('**') &&
      !t.startsWith('|') &&
      !t.startsWith('-') &&
      !t.startsWith('•') &&
      t.length > 30
    ) {
      // Remove inline table syntax from summary
      // Pattern: | Header | |---|---| | Row |
      t = t.replace(/\s*\|[^|]*\|[^|]*\|[\s\S]*$/g, '').trim();

      // If after removing table syntax the text is too short, skip this line
      if (t.length < 30) continue;

      return t.length > 300 ? t.slice(0, 297) + '...' : t;
    }
  }
  return undefined;
}

// ─── Preprocessing ────────────────────────────────────────────────────────────

/**
 * Preprocesses text to fix common formatting issues:
 * - Converts inline markdown tables to multi-line format
 * - Normalizes line breaks
 */
function preprocessText(text: string): string {
  // Convert inline markdown tables to multi-line format
  // Pattern: | Header | Header | |---|---| | Row | Row |
  let processed = text;

  // Replace table separators with newlines
  processed = processed.replace(/\s*\|\s*\|---\|/g, '\n|---|');
  processed = processed.replace(/\s*\|---\|\s*/g, '\n|---|\n');

  // Ensure table rows are on separate lines
  // Look for patterns like "| cell | cell | | cell | cell |"
  processed = processed.replace(/\|\s+\|(?!\s*-)/g, '|\n|');

  return processed;
}

// ─── Main entry point ─────────────────────────────────────────────────────────

export function parseReport(text: string): ParsedReport {
  // Preprocess text to fix inline tables
  const processedText = preprocessText(text);

  if (!isReportContent(processedText)) {
    return {
      isReport: false,
      metrics: [],
      tables: [],
      sections: [],
      rawText: text,
    };
  }

  const metrics = extractMetrics(processedText);
  const tables = extractTables(processedText);
  const sections = extractSections(processedText);
  const chartData = extractChartData(metrics, tables);
  const title = extractTitle(processedText);
  const summary = extractSummary(processedText);

  return {
    isReport: true,
    title,
    summary,
    metrics,
    tables,
    sections,
    chartData,
    rawText: text,
  };
}
