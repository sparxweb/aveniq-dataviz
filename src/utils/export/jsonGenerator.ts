/**
 * Analytical Workspace JSON Exporter for Aveniq DataViz
 * Packages dataset records, schema definitions, statistical summaries, insights, and chart states
 */

export interface AnalyticalWorkspaceExport {
  metadata: {
    title: string;
    exportedAt: string;
    analyst: string;
    version: string;
    platform: string;
  };
  dataset: {
    rowCount: number;
    columnCount: number;
    columns: any[];
    statistics?: any;
    preprocessingReport?: any;
  };
  intelligence: {
    insights: any[];
    domain?: string;
    summaries?: Record<string, string>;
  };
  visualizations?: any[];
  records: Record<string, any>[];
}

export function generateAnalyticalJSON(options: {
  filename?: string;
  projectName?: string;
  userName?: string;
  data: Record<string, any>[];
  columns?: any[];
  stats?: any;
  insights?: any[];
  chartConfigs?: any[];
  preprocessingReport?: any;
}): void {
  const {
    filename = `aveniq-workspace-${Date.now()}`,
    projectName = 'Untitled Workspace',
    userName = 'Aveniq Analyst',
    data = [],
    columns = [],
    stats = {},
    insights = [],
    chartConfigs = [],
    preprocessingReport = null,
  } = options;

  const payload: AnalyticalWorkspaceExport = {
    metadata: {
      title: projectName,
      exportedAt: new Date().toISOString(),
      analyst: userName,
      version: '1.0.0-beta',
      platform: 'Aveniq DataViz Enterprise Suite',
    },
    dataset: {
      rowCount: data.length,
      columnCount: columns.length || (data[0] ? Object.keys(data[0]).length : 0),
      columns,
      statistics: stats,
      preprocessingReport,
    },
    intelligence: {
      insights,
      domain: stats.domain || 'General Analytical',
      summaries: stats.reports || {},
    },
    visualizations: chartConfigs,
    records: data,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
