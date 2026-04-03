'use client';

import { REPORT_COLORS, fmt } from './tokens';

interface DataTableProps {
  headers: string[];
  rows: (string | number)[][];
  highlightNegative?: boolean;
}

export default function DataTable({ headers, rows, highlightNegative = true }: DataTableProps) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th
                key={i}
                style={{
                  textAlign: i === 0 ? 'left' : 'right',
                  padding: '10px 12px',
                  borderBottom: `2px solid ${REPORT_COLORS.navy}`,
                  color: REPORT_COLORS.navy,
                  fontSize: 11,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => {
            const isTotal =
              typeof row[0] === 'string' && row[0] === row[0].toUpperCase() && row[0].length > 1;
            return (
              <tr key={ri} style={{ background: ri % 2 === 0 ? 'white' : REPORT_COLORS.bg }}>
                {row.map((cell, ci) => {
                  const isNeg = highlightNegative && typeof cell === 'number' && cell < 0;
                  return (
                    <td
                      key={ci}
                      style={{
                        textAlign: ci === 0 ? 'left' : 'right',
                        padding: '10px 12px',
                        borderBottom: `1px solid ${REPORT_COLORS.border}`,
                        color: isNeg ? REPORT_COLORS.red : REPORT_COLORS.text,
                        fontWeight: isTotal ? 700 : 400,
                        background: isTotal ? REPORT_COLORS.greenLight : undefined,
                      }}
                    >
                      {typeof cell === 'number' ? fmt.currency(cell) : cell}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
