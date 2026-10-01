import * as XLSX from 'xlsx';

export interface ExcelExportOptions {
  projectName: string;
  data: any[];
  stats: any;
  columns?: any[];
}

/** Neutralize formula injection triggers (=, +, -, @, \t, \r) */
function sanitizeFormulaInjection(data: any[]): any[] {
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  return data.map((row) => {
    if (!row || typeof row !== 'object') return row;
    const cleanRow: Record<string, any> = {};
    for (const [k, v] of Object.entries(row)) {
      if (typeof v === 'string' && dangerousPrefixes.some((p) => v.startsWith(p))) {
        cleanRow[k] = `'${v}`;
      } else {
        cleanRow[k] = v;
      }
    }
    return cleanRow;
  });
}

export async function generateExcel(config: ExcelExportOptions, _numberFormat: 'indian' | 'international' = 'international'): Promise<Blob> {
  const { projectName, data, stats } = config;
  const sanitizedData = sanitizeFormulaInjection(data || []);
  const wb = XLSX.utils.book_new();

  // 1. Raw Data Sheet
  const wsData = XLSX.utils.json_to_sheet(sanitizedData);
  XLSX.utils.book_append_sheet(wb, wsData, "Raw Data");

  // 2. Summary Statistics Sheet
  if (stats) {
    const statsData: any[][] = [
      ["Project Name", projectName],
      ["Total Records", stats.rowCount || 0],
      ["Total Features", stats.columnCount || 0],
      ["Data Quality Score", `${((stats.qualityScore || 0) * 100).toFixed(2)}%`],
      [],
      ["Column", "Type", "Unique Values", "Missing %"],
    ];

    if (stats.columns) {
      stats.columns.forEach((col: any) => {
        statsData.push([
          col.name,
          col.type,
          col.uniqueCount,
          col.missingCount ? ((col.missingCount / (stats.rowCount || 1)) * 100).toFixed(2) + '%' : '0%'
        ]);
      });
    }

    const wsStats = XLSX.utils.aoa_to_sheet(statsData);
    XLSX.utils.book_append_sheet(wb, wsStats, "Summary Statistics");
  }

  // 3. Metadata/Insights Sheet
  if (stats?.insights) {
    const insightsData = [
      ["Type", "Insight"]
    ];
    stats.insights.forEach((insight: any) => {
      insightsData.push([insight.type, insight.text]);
    });
    const wsInsights = XLSX.utils.aoa_to_sheet(insightsData);
    XLSX.utils.book_append_sheet(wb, wsInsights, "Insights");
  }

  // Generate binary output and convert to Blob
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
