import * as XLSX from 'xlsx';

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

export const exportToCSV = (data: any[], filename: string) => {
  if (!data || data.length === 0) return;
  const sanitizedData = sanitizeFormulaInjection(data);
  const ws = XLSX.utils.json_to_sheet(sanitizedData);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}.csv`;
  link.click();
};

