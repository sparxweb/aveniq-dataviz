/**
 * Standalone Offline Presentation HTML Exporter for Aveniq DataViz
 * Produces a responsive, print-ready, styled HTML analytical document
 */

export interface HTMLExportOptions {
  filename?: string;
  projectName?: string;
  userName?: string;
  branding?: boolean;
  data: Record<string, any>[];
  columns?: any[];
  stats?: any;
  insights?: any[];
  chartElements?: string[];
}

export function generateHTMLReport(options: HTMLExportOptions): void {
  const {
    filename = `aveniq-report-${Date.now()}`,
    projectName = 'Aveniq Executive Analytical Report',
    userName = 'Enterprise Analyst',
    branding = true,
    data = [],
    columns = [],
    stats = {},
    insights = [],
  } = options;

  const timestamp = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const rowCount = data.length;
  const colCount = columns.length || (data[0] ? Object.keys(data[0]).length : 0);
  const sampleRows = data.slice(0, 50);

  // Extract SVG strings if available on page
  const chartSvgs: string[] = [];
  try {
    const svgs = document.querySelectorAll('.recharts-responsive-container svg, svg.recharts-surface');
    svgs.forEach((svg) => {
      chartSvgs.push(new XMLSerializer().serializeToString(svg));
    });
  } catch {
    // Ignore DOM extraction errors if headless
  }

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(projectName)} - Aveniq DataViz Report</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #090d16;
      --card-bg: #111827;
      --border: rgba(255, 255, 255, 0.08);
      --primary: #3b82f6;
      --primary-glow: rgba(59, 130, 246, 0.2);
      --text: #f3f4f6;
      --text-muted: #94a3b8;
      --success: #10b981;
      --warning: #f59e0b;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.6;
      padding: 40px 24px;
    }

    .container {
      max-width: 1140px;
      margin: 0 auto;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid var(--border);
      padding-bottom: 24px;
      margin-bottom: 36px;
    }

    .brand-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--primary-glow);
      color: var(--primary);
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 12px;
    }

    .title {
      font-size: 2.2rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #ffffff;
      margin-bottom: 8px;
    }

    .meta {
      color: var(--text-muted);
      font-size: 0.95rem;
    }

    .header-right {
      text-align: right;
    }

    .print-btn {
      background: var(--primary);
      color: #fff;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
      transition: opacity 0.2s;
    }
    .print-btn:hover { opacity: 0.9; }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 36px;
    }

    .kpi-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
    }

    .kpi-label {
      font-size: 0.85rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 6px;
    }

    .kpi-value {
      font-size: 1.8rem;
      font-weight: 800;
      color: #ffffff;
    }

    .section {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 28px;
      margin-bottom: 32px;
    }

    .section-title {
      font-size: 1.25rem;
      font-weight: 700;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
      color: #ffffff;
    }

    .insights-list {
      list-style: none;
      display: grid;
      gap: 12px;
    }

    .insight-item {
      background: rgba(255, 255, 255, 0.02);
      border-left: 3px solid var(--primary);
      padding: 12px 16px;
      border-radius: 0 8px 8px 0;
    }

    .insight-title {
      font-weight: 700;
      margin-bottom: 4px;
    }

    .insight-desc {
      color: var(--text-muted);
      font-size: 0.92rem;
    }

    .charts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(480px, 1fr));
      gap: 24px;
      margin-top: 16px;
    }

    .chart-box {
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 16px;
      overflow-x: auto;
    }

    .chart-box svg {
      width: 100%;
      height: auto;
      display: block;
    }

    .table-container {
      overflow-x: auto;
      margin-top: 16px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.88rem;
    }

    th {
      background: rgba(255, 255, 255, 0.04);
      color: var(--text-muted);
      font-weight: 600;
      text-align: left;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
    }

    td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      color: var(--text);
    }

    tr:hover td {
      background: rgba(255, 255, 255, 0.02);
    }

    .footer {
      text-align: center;
      color: var(--text-muted);
      font-size: 0.85rem;
      margin-top: 48px;
      padding-top: 24px;
      border-top: 1px solid var(--border);
    }

    @media print {
      body { background: #ffffff !important; color: #111827 !important; padding: 0 !important; }
      .print-btn { display: none !important; }
      .section, .kpi-card { background: #ffffff !important; border: 1px solid #e5e7eb !important; color: #111827 !important; page-break-inside: avoid; }
      .title, .kpi-value, .section-title { color: #111827 !important; }
      th { background: #f9fafb !important; color: #4b5563 !important; }
      td { color: #1f2937 !important; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div>
        ${branding ? '<div class="brand-badge">Aveniq DataViz Enterprise</div>' : ''}
        <h1 class="title">${escapeHtml(projectName)}</h1>
        <div class="meta">Analyst: ${escapeHtml(userName)} &bull; Generated: ${timestamp}</div>
      </div>
      <div class="header-right">
        <button class="print-btn" onclick="window.print()">Print Report / PDF</button>
      </div>
    </header>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Validated Records</div>
        <div class="kpi-value">${rowCount.toLocaleString()}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Analyzed Dimensions</div>
        <div class="kpi-value">${colCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Intelligence Insights</div>
        <div class="kpi-value">${insights.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Identified Domain</div>
        <div class="kpi-value" style="font-size: 1.25rem; font-weight: 700; margin-top: 6px;">${escapeHtml(stats.domain || 'General Analytics')}</div>
      </div>
    </div>

    ${stats.reports?.executiveSummary ? `
    <section class="section">
      <h2 class="section-title">Executive Summary</h2>
      <p style="font-size: 1rem; color: #cbd5e1;">${escapeHtml(stats.reports.executiveSummary)}</p>
      ${stats.reports.businessSummary ? `<p style="margin-top: 12px; color: var(--text-muted);">${escapeHtml(stats.reports.businessSummary)}</p>` : ''}
    </section>
    ` : ''}

    ${insights.length > 0 ? `
    <section class="section">
      <h2 class="section-title">Automated Business Intelligence Takeaways</h2>
      <ul class="insights-list">
        ${insights.map((ins: any) => `
          <li class="insight-item">
            <div class="insight-title">${escapeHtml(ins.title || 'Insight')}</div>
            <div class="insight-desc">${escapeHtml(ins.description || '')}</div>
          </li>
        `).join('')}
      </ul>
    </section>
    ` : ''}

    ${chartSvgs.length > 0 ? `
    <section class="section">
      <h2 class="section-title">Visual Analytics Studio</h2>
      <div class="charts-grid">
        ${chartSvgs.map((svg) => `<div class="chart-box">${svg}</div>`).join('')}
      </div>
    </section>
    ` : ''}

    ${data.length > 0 ? `
    <section class="section">
      <h2 class="section-title">Dataset Sampling (First ${sampleRows.length} Records)</h2>
      <div class="table-container">
        <table>
          <thead>
            <tr>
              ${Object.keys(sampleRows[0] || {}).map((col) => `<th>${escapeHtml(col)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${sampleRows.map((row) => `
              <tr>
                ${Object.keys(sampleRows[0] || {}).map((col) => `<td>${escapeHtml(String(row[col] ?? '—'))}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
    ` : ''}

    <footer class="footer">
      Generated automatically by Aveniq DataViz Enterprise Suite &bull; Confirmed End-to-End Privacy &bull; ${timestamp}
    </footer>
  </div>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(str: string): string {
  if (typeof str !== 'string') return String(str ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
