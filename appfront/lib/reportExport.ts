import jsPDF from 'jspdf';
import type { ParsedReport } from './reportParser';

// ─── PDF Export ───────────────────────────────────────────────────────────────

export async function exportReportPDF(
  report: ParsedReport,
  chartContainerEl?: HTMLDivElement | null,
  options?: { filename?: string },
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const maxWidth = pageWidth - 2 * margin;
  let y = margin;

  // ── Helper: add wrapped text with auto page-break ──
  const addText = (text: string, fontSize: number = 10, isBold = false) => {
    doc.setFontSize(fontSize);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    const lines: string[] = doc.splitTextToSize(text, maxWidth);
    for (const line of lines) {
      if (y + 10 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += fontSize * 0.5;
    }
    y += 4;
  };

  // ── Logo ──
  try {
    const logoImg = await loadImage('/logo.png');
    doc.addImage(logoImg, 'PNG', margin, y, 30, 30);
    // Title next to logo
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(report.title || 'Report', margin + 35, y + 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated ${new Date().toLocaleDateString()}`, margin + 35, y + 20);
    y += 38;
  } catch {
    // Fallback: no logo
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(report.title || 'Report', margin, y);
    y += 12;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated ${new Date().toLocaleDateString()}`, margin, y);
    y += 10;
  }

  // Horizontal separator
  doc.setDrawColor(200);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  // ── Summary ──
  if (report.summary) {
    addText(report.summary, 10, false);
    y += 4;
  }

  // ── Metrics ──
  if (report.metrics.length > 0) {
    addText('Key Metrics', 12, true);
    y += 2;

    const colWidth = maxWidth / 2;
    for (let i = 0; i < report.metrics.length; i += 2) {
      if (y + 16 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }

      for (let j = 0; j < 2 && i + j < report.metrics.length; j++) {
        const m = report.metrics[i + j];
        const x = margin + j * colWidth;
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(120);
        doc.text(m.label, x, y);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0);
        const val = m.change ? `${m.value}  (${m.change})` : m.value;
        doc.text(val, x, y + 6);
      }
      y += 14;
    }
    y += 4;
  }

  // ── Chart image ──
  if (chartContainerEl) {
    try {
      const base64 = await chartSvgToBase64(chartContainerEl);
      if (base64) {
        if (y + 80 > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        const imgWidth = maxWidth;
        const imgHeight = 70;
        doc.addImage(base64, 'PNG', margin, y, imgWidth, imgHeight);
        y += imgHeight + 8;
      }
    } catch {
      // Skip chart if conversion fails
    }
  }

  // ── Tables ──
  for (const table of report.tables) {
    addText(table.headers.join('  |  '), 9, true);

    for (const row of table.rows) {
      if (y + 8 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const rowStr = row.join('  |  ');
      const lines: string[] = doc.splitTextToSize(rowStr, maxWidth);
      for (const line of lines) {
        doc.text(line, margin, y);
        y += 4.5;
      }
    }
    y += 6;
  }

  // ── Sections ──
  for (const section of report.sections) {
    addText(section.heading, 12, true);
    if (section.content) addText(section.content, 10, false);
    if (section.bullets) {
      for (const b of section.bullets) {
        addText(`  •  ${b}`, 10, false);
      }
    }
    y += 2;
  }

  // ── Footer on every page ──
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    doc.text('Pagga.io', pageWidth - margin, pageHeight - 10, { align: 'right' });
    doc.text(new Date().toLocaleDateString(), margin, pageHeight - 10);
    doc.setTextColor(0);
  }

  const filename =
    options?.filename ||
    `${(report.title || 'report').replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.pdf`;
  doc.save(filename);
}

// ─── JSON Export ──────────────────────────────────────────────────────────────

export function exportReportJSON(report: ParsedReport, filename?: string) {
  const payload = {
    generated_at: new Date().toISOString(),
    title: report.title || null,
    summary: report.summary || null,
    metrics: report.metrics,
    tables: report.tables,
    sections: report.sections,
    chart_data: report.chartData || null,
    raw_text: report.rawText,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    filename ||
    `${(report.title || 'report').replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function loadImage(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('No canvas context'));
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = src;
  });
}

export async function chartSvgToBase64(
  containerEl: HTMLDivElement,
): Promise<string | null> {
  try {
    const svg = containerEl.querySelector('svg');
    if (!svg) return null;

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);

    const canvas = document.createElement('canvas');
    const bbox = svg.getBoundingClientRect();
    canvas.width = bbox.width * 2;
    canvas.height = bbox.height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Dark background fill
    ctx.fillStyle = '#111B2E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const img = new Image();
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    return new Promise<string | null>((resolve) => {
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}
