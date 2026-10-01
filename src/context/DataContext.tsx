import { useState, type ReactNode } from 'react';
import { useProjectStore } from '../store/useProjectStore';
import { DataContext } from './DataContextInstance';

export type ColumnType = 'string' | 'number' | 'date' | 'boolean';

export interface ColumnMetadata {
  name: string;
  type: ColumnType;
  uniqueValues: number;
  missingValues: number;
  min?: number;
  max?: number;
  mean?: number;
  stdDev?: number;
  median?: number;
  sum?: number;
  mode?: string | number;
  variance?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  p10?: number;
  p90?: number;
  skewness?: number;
  kurtosis?: number;
  outlierCount?: number;
  categories?: Record<string, number>;
  zScoreOutliers?: number;
  paretoDistribution?: { value: number; cumulativePercentage: number }[];
  volatility?: number;
}

export interface ReportSuite {
  executiveSummary: string;
  businessSummary: string;
  statisticalSummary: string;
  technicalSummary: string;
  dataQualityReport: string;
}

export interface Insight {
  id: string;
  type: 'trend' | 'anomaly' | 'summary' | 'warning' | 'growth' | 'info';
  title: string;
  description: string;
}

export type ChartType = 
  | 'bar' 
  | 'line' 
  | 'pie' 
  | 'scatter' 
  | 'area' 
  | 'stackedBar' 
  | 'radar' 
  | 'treemap' 
  | 'composed' 
  | 'kpi' 
  | 'donut' 
  | 'table' 
  | 'horizontal-bar' 
  | 'histogram' 
  | 'box';

export interface RecommendedChart {
  id: string;
  type: ChartType;
  title: string;
  xAxis: string | null;
  yAxis: string[] | null;
  description: string;
  reason?: string;
}

export interface DatasetStatistics {
  rowCount: number;
  columnCount: number;
  columns: ColumnMetadata[];
  insights: Insight[];
  recommendedCharts: RecommendedChart[];
  domain?: string;
  semanticModel?: any;
  reports?: ReportSuite;
}

export interface DataContextType {
  fileName: string | null;
  parsedData: any[] | null;
  statistics: DatasetStatistics | null;
  setDataset: (file: File, _data?: any[], _stats?: DatasetStatistics) => void;
  clearDataset: () => void;
}

export const DataProvider = ({ children }: { children: ReactNode }) => {
  const { activeProject, activeRawData } = useProjectStore();
  
  // Backwards compatibility for components not yet fully migrated to useProjectStore
  const [legacyFile, setLegacyFile] = useState<File | null>(null);
  const [legacyData, setLegacyData] = useState<any[] | null>(null);
  const [legacyStats, setLegacyStats] = useState<DatasetStatistics | null>(null);

  const fileName = activeProject?.datasetName || legacyFile?.name || null;
  const parsedData = activeRawData || legacyData || null;
  const statistics = activeProject?.statistics || legacyStats || null;

  const setDataset = (file: File, _data?: any[], _stats?: DatasetStatistics) => {
    // Only used as fallback now; UploadData pushes directly to useProjectStore as well
    setLegacyFile(file);
    if (_data) setLegacyData(_data);
    if (_stats) setLegacyStats(_stats);
  };

  const clearDataset = () => {
    setLegacyFile(null);
    setLegacyData(null);
    setLegacyStats(null);
  };

  return (
    <DataContext.Provider value={{ fileName, parsedData, statistics, setDataset, clearDataset }}>
      {children}
    </DataContext.Provider>
  );
};
