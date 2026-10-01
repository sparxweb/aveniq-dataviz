export type AggregationMethod = 'sum' | 'avg' | 'count' | 'min' | 'max' | 'median';

export interface AggregationConfig {
  xAxis: string;
  yAxis: string[];
  method: AggregationMethod;
  dateGrouping?: 'day' | 'month' | 'year';
}

const median = (arr: number[]): number => {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const MONTH_ORDER: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

const getMonthIndex = (val: any): number => {
  if (val === null || val === undefined) return 999;
  const str = String(val).toLowerCase().trim();
  if (MONTH_ORDER[str] !== undefined) return MONTH_ORDER[str];
  
  for (const [mName, mIdx] of Object.entries(MONTH_ORDER)) {
    if (str.startsWith(mName) || str.includes(mName)) return mIdx;
  }
  return 999;
};

/**
 * Aggregates dataset records across dimension (xAxis) and measures (yAxis).
 * Accurately handles categorical dimensions (City, Region, Model, Year) and numerical measures,
 * and maintains strict chronological sorting for months and dates.
 */
export const aggregateData = (data: any[], config: AggregationConfig): any[] => {
  const { xAxis, yAxis, method, dateGrouping } = config;
  
  if (!xAxis || !yAxis || yAxis.length === 0 || !data || data.length === 0) {
    return (data || []).slice(0, 100);
  }

  const grouped = new Map<string, Record<string, any[]>>();

  // Grouping Phase
  data.forEach((row) => {
    const rawVal = row[xAxis];
    let groupKey = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '' 
      ? String(rawVal).trim() 
      : 'Unknown';
    
    // Format dates only if raw value is a date string
    const isPureNumber = typeof rawVal === 'number' || (!isNaN(Number(rawVal)) && String(rawVal).trim() !== '');
    const isFormattedDate = typeof rawVal === 'string' && !isPureNumber && (rawVal.includes('-') || rawVal.includes('/') || rawVal.includes('.'));

    if (dateGrouping && isFormattedDate && groupKey !== 'Unknown') {
      const d = new Date(rawVal);
      if (!isNaN(d.getTime())) {
        if (dateGrouping === 'year') {
          groupKey = d.getFullYear().toString();
        } else if (dateGrouping === 'month') {
          groupKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        } else {
          groupKey = d.toISOString().split('T')[0];
        }
      }
    }

    if (!grouped.has(groupKey)) {
      const initRecord: Record<string, any[]> = {};
      yAxis.forEach((y) => {
        initRecord[y] = [];
      });
      grouped.set(groupKey, initRecord);
    }
    
    const record = grouped.get(groupKey)!;
    yAxis.forEach((y) => {
      const val = row[y];
      if (val !== null && val !== undefined && val !== '') {
        record[y].push(val);
      }
    });
  });

  // Aggregation Phase
  const result: any[] = [];
  
  grouped.forEach((measures, key) => {
    // Preserve numerical key if original was numeric
    const parsedNumKey = Number(key);
    const keyVal = !isNaN(parsedNumKey) && key.trim() !== '' ? parsedNumKey : key;
    const rowObj: any = { [xAxis]: keyVal };
    
    yAxis.forEach((y) => {
      const rawValues = measures[y] || [];
      if (rawValues.length === 0) {
        rowObj[y] = 0;
        return;
      }
      
      const numValues = rawValues
        .map((v) => Number(v))
        .filter((n) => !isNaN(n));

      switch (method) {
        case 'count':
          rowObj[y] = rawValues.length;
          break;
        case 'avg':
          rowObj[y] = numValues.length > 0
            ? Math.round((numValues.reduce((a, b) => a + b, 0) / numValues.length) * 100) / 100
            : rawValues.length;
          break;
        case 'min':
          rowObj[y] = numValues.length > 0 ? Math.min(...numValues) : 0;
          break;
        case 'max':
          rowObj[y] = numValues.length > 0 ? Math.max(...numValues) : 0;
          break;
        case 'median':
          rowObj[y] = numValues.length > 0 ? median(numValues) : 0;
          break;
        case 'sum':
        default:
          rowObj[y] = numValues.length > 0 ? numValues.reduce((a, b) => a + b, 0) : rawValues.length;
          break;
      }
    });
    
    result.push(rowObj);
  });

  // Strict Chronological Month & Temporal Sorting (Jan -> Dec)
  result.sort((a, b) => {
    const keyA = a[xAxis];
    const keyB = b[xAxis];

    // 1. Month sorting (Jan -> Dec)
    const mIdxA = getMonthIndex(keyA);
    const mIdxB = getMonthIndex(keyB);
    if (mIdxA !== 999 && mIdxB !== 999) {
      return mIdxA - mIdxB;
    }

    // 2. Pure numerical sorting
    if (typeof keyA === 'number' && typeof keyB === 'number') {
      return keyA - keyB;
    }
    const numA = Number(keyA);
    const numB = Number(keyB);
    if (!isNaN(numA) && !isNaN(numB)) {
      return numA - numB;
    }

    // 3. Date sorting
    const dateA = Date.parse(String(keyA));
    const dateB = Date.parse(String(keyB));
    if (!isNaN(dateA) && !isNaN(dateB)) {
      return dateA - dateB;
    }

    // 4. Default alphabetical
    return String(keyA).localeCompare(String(keyB));
  });

  return result;
};

// Pearson Correlation Coefficient
const pearsonCorrelation = (x: number[], y: number[]): number => {
  if (x.length !== y.length || x.length === 0) return 0;
  
  const n = x.length;
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumSqX = x.reduce((a, b) => a + b * b, 0);
  const sumSqY = y.reduce((a, b) => a + b * b, 0);
  const sumXY = x.reduce((a, b, i) => a + b * y[i], 0);

  const num = (sumXY * n) - (sumX * sumY);
  const den = Math.sqrt(((sumSqX * n) - (sumX * sumX)) * ((sumSqY * n) - (sumY * sumY)));
  
  if (den === 0) return 0;
  return num / den;
};

export const generateCorrelationMatrix = (data: any[], numericColumns: string[]): any[] => {
  const matrix: any[] = [];
  
  numericColumns.forEach((rowCol) => {
    const rowObj: any = { metric: rowCol };
    numericColumns.forEach((col) => {
      const pairs = data
        .filter((r) => !isNaN(Number(r[rowCol])) && !isNaN(Number(r[col])))
        .map((r) => ({ x: Number(r[rowCol]), y: Number(r[col]) }));
        
      if (pairs.length > 0) {
        rowObj[col] = pearsonCorrelation(pairs.map((p) => p.x), pairs.map((p) => p.y));
      } else {
        rowObj[col] = 0;
      }
    });
    matrix.push(rowObj);
  });

  return matrix;
};
