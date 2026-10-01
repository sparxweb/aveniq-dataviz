import { useState, useMemo } from 'react';
import { 
  X, Download, Printer, Filter, Palette, Settings2, 
  BarChart2, LineChart as LineChartIcon, PieChart as PieChartIcon, 
  ScatterChart as ScatterChartIcon, AreaChart as AreaChartIcon, Database,
  Activity, Layers, Sparkles, HelpCircle
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, ScatterChart, Scatter, ZAxis,
  ComposedChart, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { formatMetric, formatDimensionLabel } from '../utils/formatters';
import { aggregateData } from '../utils/aggregator';
import { useExportStore } from '../store/useExportStore';

import styles from './WorkspaceModal.module.css';

// Professional accessible color palettes
const PALETTES: Record<string, string[]> = {
  default: ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#14b8a6'],
  monochrome: ['#4f46e5', '#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe', '#3730a3', '#312e81', '#1e1b4b'],
  accessible: ['#0284c7', '#d97706', '#059669', '#7c3aed', '#db2777', '#2563eb', '#ea580c', '#0891b2'],
  ocean: ['#0284c7', '#06b6d4', '#0ea5e9', '#38bdf8', '#2dd4bf', '#14b8a6', '#059669', '#10b981']
};

interface WorkspaceModalProps {
  chartConfig: any;
  data: any[];
  stats: any;
  onClose: () => void;
}

export default function WorkspaceModal({ chartConfig, data, stats, onClose }: WorkspaceModalProps) {
  const [config, setConfig] = useState({
    type: chartConfig?.type || 'bar',
    xAxis: chartConfig?.xAxis || '',
    yAxis: Array.isArray(chartConfig?.yAxis) ? chartConfig.yAxis : [chartConfig?.yAxis].filter(Boolean),
    method: chartConfig?.method || 'sum',
    title: chartConfig?.title || 'Interactive Visual Workspace',
    description: chartConfig?.description || 'Explore and aggregate dataset dimensions and measures.'
  });

  const [palette, setPalette] = useState<string>('default');
  const { openModal } = useExportStore();
  
  // Extract all columns
  const allColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]);
  }, [data]);

  // Group columns into dimensions (categorical/dates) and numerical metrics
  const { dimensionalCols, metricCols } = useMemo(() => {
    if (!stats?.columns || stats.columns.length === 0) {
      return { dimensionalCols: allColumns, metricCols: allColumns };
    }
    const metrics: string[] = [];
    const dimensions: string[] = [];

    stats.columns.forEach((c: any) => {
      const lower = c.name.toLowerCase();
      const isYearOrId = lower === 'year' || lower.includes('year') || lower.includes('date') || lower.includes('month') || lower === 'id' || lower.endsWith('_id');
      if (c.type === 'number' && !isYearOrId) {
        metrics.push(c.name);
      } else {
        dimensions.push(c.name);
      }
    });

    return { 
      dimensionalCols: dimensions.length > 0 ? dimensions : allColumns,
      metricCols: metrics.length > 0 ? metrics : allColumns
    };
  }, [stats, allColumns]);

  const activeColors = PALETTES[palette] || PALETTES.default;

  const yAxisArray = useMemo(() => {
    return Array.isArray(config.yAxis) ? config.yAxis : [config.yAxis].filter(Boolean);
  }, [config.yAxis]);

  // High-performance memoized data aggregation engine
  const chartData = useMemo(() => {
    if (!data || data.length === 0 || !config.xAxis || yAxisArray.length === 0) return [];
    
    if (config.type === 'scatter') {
      return data
        .slice(0, 1000)
        .map((r: any) => ({
          [config.xAxis]: Number(r[config.xAxis]) || r[config.xAxis],
          [yAxisArray[0]]: Number(r[yAxisArray[0]]) || 0,
        }))
        .filter((p: any) => !isNaN(Number(p[config.xAxis])) && !isNaN(Number(p[yAxisArray[0]])));
    }

    const aggregated = aggregateData(data, {
      xAxis: config.xAxis,
      yAxis: yAxisArray,
      method: (config.method as any) || 'sum'
    });

    if (aggregated.length > 50) {
      return aggregated.slice(0, 50);
    }
    return aggregated;
  }, [data, config.xAxis, yAxisArray, config.method, config.type]);

  // Dynamic executive statistical summary
  const chartSummaryInsights = useMemo(() => {
    if (!chartData || chartData.length === 0 || !yAxisArray[0]) return null;
    const yKey = yAxisArray[0];
    const validRows = [...chartData].filter((r) => typeof r[yKey] === 'number' && !isNaN(r[yKey]));
    if (validRows.length === 0) return null;

    const sorted = validRows.sort((a, b) => b[yKey] - a[yKey]);
    const highest = sorted[0];
    const lowest = sorted[sorted.length - 1];
    const total = sorted.reduce((sum, r) => sum + r[yKey], 0);
    const avg = total / sorted.length;

    const highName = formatDimensionLabel(highest[config.xAxis], config.xAxis);
    const lowName = formatDimensionLabel(lowest[config.xAxis], config.xAxis);

    return {
      highestLabel: highName,
      highestVal: config.method === 'count' ? `${highest[yKey]} records` : formatMetric(highest[yKey]),
      lowestLabel: lowName,
      lowestVal: config.method === 'count' ? `${lowest[yKey]} records` : formatMetric(lowest[yKey]),
      avgVal: config.method === 'count' ? `${Math.round(avg)} records` : formatMetric(avg),
      count: chartData.length
    };
  }, [chartData, yAxisArray, config.xAxis, config.method]);

  const handleExport = () => {
    const derivedInsights = chartSummaryInsights ? [
      { text: `Peak Performer: ${chartSummaryInsights.highestLabel} with ${chartSummaryInsights.highestVal}` },
      { text: `Lowest Segment: ${chartSummaryInsights.lowestLabel} with ${chartSummaryInsights.lowestVal}` },
      { text: `Distribution Average across ${chartSummaryInsights.count} categories: ${chartSummaryInsights.avgVal}` }
    ] : (stats?.insights || []);

    openModal({
      projectId: 'workspace',
      projectName: config.title || 'Workspace Analysis Export',
      data: data,
      columns: allColumns.map(k => ({ name: k })),
      stats: { ...stats, insights: derivedInsights },
      elementId: 'workspace-dashboard-view',
      chartElements: [{ id: 'workspace-dashboard-view', title: config.title || 'Analysis Visualization & Key Insights' }]
    });
  };

  const formatYAxisTick = (tickItem: any) => formatMetric(tickItem);
  const formatXAxisTick = (tickItem: any) => formatDimensionLabel(tickItem, config.xAxis);

  const commonAxisProps = {
    stroke: "var(--text-tertiary, #94a3b8)",
    tick: { fill: 'var(--text-secondary, #475569)', fontSize: 12, fontFamily: 'inherit' },
    tickLine: { stroke: 'transparent' },
    axisLine: { stroke: 'var(--border-light, #e2e8f0)' }
  };

  // Explicit custom tooltip
  const CustomTooltipContent = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;

    const rawDimVal = label ?? payload[0]?.payload?.[config.xAxis];
    const formattedDim = formatDimensionLabel(rawDimVal, config.xAxis);

    return (
      <div style={{
        background: 'var(--bg-panel, #ffffff)',
        border: '1px solid var(--border-light, #cbd5e1)',
        borderRadius: '8px',
        padding: '0.75rem 1rem',
        boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
        fontSize: '13px',
        color: 'var(--text-primary, #0f172a)'
      }}>
        <div style={{ fontWeight: 600, color: 'var(--text-secondary, #64748b)', marginBottom: '0.375rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.25rem' }}>
          <strong>{config.xAxis}:</strong> {formattedDim}
        </div>
        {payload.map((entry: any, idx: number) => {
          const metricName = entry.name || entry.dataKey || yAxisArray[0];
          const val = Number(entry.value);
          const formattedVal = config.method === 'count' 
            ? `${val.toLocaleString()} records` 
            : formatMetric(val);

          const methodLabel = config.method === 'count' ? '(Count)' : config.method === 'avg' ? '(Average)' : '(Sum)';

          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: entry.color || activeColors[0] }}></div>
              <span style={{ color: 'var(--text-secondary, #475569)' }}>{metricName} {methodLabel}:</span>
              <strong style={{ color: entry.color || 'var(--text-primary, #0f172a)' }}>{formattedVal}</strong>
            </div>
          );
        })}
      </div>
    );
  };

  const legendProps = { 
    wrapperStyle: { paddingTop: '16px', fontSize: '13px', color: 'var(--text-secondary)' }, 
    iconType: "circle" as any 
  };

  const renderChart = () => {
    const { type, xAxis } = config;
    
    if (!xAxis || yAxisArray.length === 0 || chartData.length === 0) {
      return (
        <div className={styles.emptyState}>
          <div className={styles.emptyStateIcon}>
            <Settings2 size={32} />
          </div>
          <h3>Configuration Required</h3>
          <p>Please select a Dimension (X-Axis) and Measure (Y-Axis) to render the visualization.</p>
        </div>
      );
    }

    // Dynamic label rotation when series has > 8 categories to prevent overlapping
    const shouldRotateLabels = chartData.length > 7;
    const xAxisLabelProps = shouldRotateLabels ? {
      angle: -30,
      textAnchor: "end" as const,
      height: 55,
      interval: chartData.length > 24 ? ('preserveStartEnd' as const) : 0,
      tickMargin: 6
    } : {
      interval: 'preserveStartEnd' as const,
      tickMargin: 10
    };

    switch (type) {
      case 'bar':
      case 'stackedBar':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 30, bottom: shouldRotateLabels ? 35 : 25 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={formatXAxisTick} {...commonAxisProps} {...xAxisLabelProps} label={{ value: xAxis, position: 'insideBottom', offset: shouldRotateLabels ? 18 : -10, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} tickMargin={10} label={{ value: `${yAxisArray.join(', ')} (${config.method.toUpperCase()})`, angle: -90, position: 'insideLeft', offset: 0, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Bar key={y} name={`${y} (${config.method})`} dataKey={y} stackId={type === 'stackedBar' ? "a" : undefined} fill={activeColors[i % activeColors.length]} maxBarSize={45} radius={type === 'bar' ? [6, 6, 0, 0] : [0,0,0,0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 30, bottom: shouldRotateLabels ? 35 : 25 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={formatXAxisTick} {...commonAxisProps} {...xAxisLabelProps} label={{ value: xAxis, position: 'insideBottom', offset: shouldRotateLabels ? 18 : -10, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} tickMargin={10} label={{ value: `${yAxisArray.join(', ')} (${config.method.toUpperCase()})`, angle: -90, position: 'insideLeft', offset: 0, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Line key={y} name={`${y} (${config.method})`} type="monotone" dataKey={y} stroke={activeColors[i % activeColors.length]} strokeWidth={3} dot={{ r: 3, fill: activeColors[i % activeColors.length] }} activeDot={{ r: 6 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 30, bottom: shouldRotateLabels ? 35 : 25 }}>
              <defs>
                {yAxisArray.map((y: string, i: number) => {
                  const gradId = `area-grad-${i}-${y.replace(/[^a-zA-Z0-9]/g, '_')}`;
                  return (
                    <linearGradient key={gradId} id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={activeColors[i % activeColors.length]} stopOpacity={0.5}/>
                      <stop offset="95%" stopColor={activeColors[i % activeColors.length]} stopOpacity={0.05}/>
                    </linearGradient>
                  );
                })}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={formatXAxisTick} {...commonAxisProps} {...xAxisLabelProps} label={{ value: xAxis, position: 'insideBottom', offset: shouldRotateLabels ? 18 : -10, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} tickMargin={10} label={{ value: `${yAxisArray.join(', ')} (${config.method.toUpperCase()})`, angle: -90, position: 'insideLeft', offset: 0, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => {
                const gradId = `area-grad-${i}-${y.replace(/[^a-zA-Z0-9]/g, '_')}`;
                return (
                  <Area key={y} name={`${y} (${config.method})`} type="monotone" dataKey={y} stroke={activeColors[i % activeColors.length]} strokeWidth={3} fillOpacity={1} fill={`url(#${gradId})`} />
                );
              })}
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <PieChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
              <Pie 
                data={chartData.slice(0, 12)} 
                cx="50%" 
                cy="50%" 
                innerRadius={window.innerHeight > 800 ? 90 : 65} 
                outerRadius={window.innerHeight > 800 ? 160 : 120} 
                paddingAngle={2} 
                dataKey={yAxisArray[0]} 
                nameKey={xAxis} 
                stroke="none" 
              >
                {chartData.slice(0, 12).map((_, index) => (
                  <Cell key={`cell-${index}`} fill={activeColors[index % activeColors.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
            </PieChart>
          </ResponsiveContainer>
        );

      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <ScatterChart margin={{ top: 20, right: 30, left: 30, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
              <XAxis 
                dataKey={xAxis} 
                type="number" 
                name={xAxis} 
                domain={['auto', 'auto']} 
                {...commonAxisProps} 
                tickFormatter={formatYAxisTick}
                tickMargin={10} 
                label={{ value: xAxis, position: 'insideBottom', offset: -10, fill: 'var(--text-tertiary)', fontSize: 12 }}
              />
              <YAxis 
                dataKey={yAxisArray[0]} 
                type="number" 
                name={yAxisArray[0]} 
                domain={['auto', 'auto']} 
                {...commonAxisProps} 
                tickFormatter={formatYAxisTick} 
                tickMargin={10} 
                label={{ value: yAxisArray[0], angle: -90, position: 'insideLeft', offset: 0, fill: 'var(--text-tertiary)', fontSize: 12 }}
              />
              <ZAxis dataKey={yAxisArray[1] || yAxisArray[0]} range={[40, 300]} />
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
              <Scatter name={`${xAxis} vs ${yAxisArray[0]}`} data={chartData} fill={activeColors[0]} opacity={0.65} />
            </ScatterChart>
          </ResponsiveContainer>
        );

      case 'composed':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 30, bottom: shouldRotateLabels ? 35 : 25 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={formatXAxisTick} {...commonAxisProps} {...xAxisLabelProps} label={{ value: xAxis, position: 'insideBottom', offset: shouldRotateLabels ? 18 : -10, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} tickMargin={10} label={{ value: 'Performance Metric', angle: -90, position: 'insideLeft', offset: 0, fill: 'var(--text-tertiary)', fontSize: 12 }} />
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => {
                if (i === 0) return <Bar key={y} name={`${y} (Bar)`} dataKey={y} fill={activeColors[0]} maxBarSize={45} radius={[6, 6, 0, 0]} />;
                return <Line key={y} name={`${y} (Line)`} type="monotone" dataKey={y} stroke={activeColors[i % activeColors.length]} strokeWidth={3} dot={false} />;
              })}
            </ComposedChart>
          </ResponsiveContainer>
        );

      case 'radar':
        return (
          <ResponsiveContainer width="100%" height={380}>
            <RadarChart outerRadius={window.innerHeight > 800 ? 150 : 100} data={chartData.slice(0, 8)}>
              <PolarGrid stroke="var(--border-light)" />
              <PolarAngleAxis dataKey={xAxis} tickFormatter={formatXAxisTick} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
              <PolarRadiusAxis angle={30} domain={['auto', 'auto']} />
              <Tooltip content={<CustomTooltipContent />} />
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Radar key={y} name={y} dataKey={y} stroke={activeColors[i % activeColors.length]} fill={activeColors[i % activeColors.length]} fillOpacity={0.4} />
              ))}
            </RadarChart>
          </ResponsiveContainer>
        );

      default:
        return (
          <div className={styles.emptyState}>
            <div className={styles.emptyStateIcon}>
              <BarChart2 size={32} />
            </div>
            <h3>Visualization Type</h3>
            <p>Select a chart type to preview your data distribution.</p>
          </div>
        );
    }
  };

  const displayTitle = config.xAxis && yAxisArray.length > 0 
    ? `${yAxisArray.join(' & ')} by ${config.xAxis} (${config.method.toUpperCase()})` 
    : config.title;

  const displayDesc = config.xAxis && yAxisArray.length > 0
    ? `Comprehensive ${config.type.toUpperCase()} visualization analyzing ${yAxisArray.join(' and ')} aggregated across ${config.xAxis}.`
    : config.description;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.workspace}>
        
        {/* Top Header */}
        <header className={styles.workspaceHeader}>
          <div className={styles.headerLeft}>
            <h2 className={styles.chartTitle}>{displayTitle}</h2>
            <p className={styles.chartDesc}>{displayDesc}</p>
          </div>
          <div className={styles.headerRight}>
            <button className={styles.secondaryBtn} onClick={() => window.print()}>
              <Printer size={18} /> Print
            </button>
            <button className={styles.primaryBtn} onClick={handleExport}>
              <Download size={18} /> Export Report
            </button>
            <div style={{ width: '1px', height: '24px', background: 'var(--border-light)', margin: '0 0.5rem' }}></div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close fullscreen">
              <X size={20} />
            </button>
          </div>
        </header>

        <div className={styles.workspaceBody}>
          
          {/* Settings Sidebar */}
          <aside className={styles.sidebar}>
            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Settings2 size={16} /> Visualization Type
              </div>
              <div className={styles.gridSelector}>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'bar' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'bar' }))}
                >
                  <BarChart2 size={22} />
                  <span>Bar</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'line' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'line' }))}
                >
                  <LineChartIcon size={22} />
                  <span>Line</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'area' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'area' }))}
                >
                  <AreaChartIcon size={22} />
                  <span>Area</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'pie' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'pie' }))}
                >
                  <PieChartIcon size={22} />
                  <span>Pie</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'scatter' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'scatter' }))}
                >
                  <ScatterChartIcon size={22} />
                  <span>Scatter</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'stackedBar' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'stackedBar' }))}
                >
                  <Layers size={22} />
                  <span>Stacked</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'composed' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'composed' }))}
                >
                  <Activity size={22} />
                  <span>Combo</span>
                </div>
                <div 
                  className={`${styles.gridBtn} ${config.type === 'radar' ? styles.gridBtnActive : ''}`}
                  onClick={() => setConfig(prev => ({ ...prev, type: 'radar' }))}
                >
                  <Activity size={22} />
                  <span>Radar</span>
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Database size={16} /> Data Configuration
              </div>
              
              <div className={styles.controlGroup}>
                <label className={styles.label}>Dimension (X-Axis)</label>
                <select 
                  className={styles.select} 
                  value={config.xAxis || ''} 
                  onChange={(e) => setConfig(prev => ({ ...prev, xAxis: e.target.value }))}
                >
                  <option value="" disabled>Select dimension...</option>
                  <optgroup label="Dimensions (Categories & Dates)">
                    {dimensionalCols.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Numerical Fields">
                    {metricCols.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className={styles.controlGroup}>
                <label className={styles.label}>Measure (Y-Axis)</label>
                <select 
                  className={styles.select} 
                  value={yAxisArray[0] || ''} 
                  onChange={(e) => setConfig(prev => ({ ...prev, yAxis: [e.target.value] }))}
                >
                  <option value="" disabled>Select measure...</option>
                  <optgroup label="Quantitative Measures">
                    {metricCols.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Other Columns (Count/Aggregate)">
                    {dimensionalCols.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Filter size={16} /> Aggregation
              </div>
              <div className={styles.controlGroup}>
                <select 
                  className={styles.select} 
                  value={config.method || 'sum'} 
                  onChange={(e) => setConfig(prev => ({ ...prev, method: e.target.value as any }))}
                  disabled={config.type === 'scatter'}
                >
                  <option value="sum">Sum (Total)</option>
                  <option value="avg">Average (Mean)</option>
                  <option value="count">Count (Records)</option>
                  <option value="min">Minimum</option>
                  <option value="max">Maximum</option>
                </select>
              </div>
            </div>

            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Palette size={16} /> Appearance
              </div>
              <div className={styles.controlGroup}>
                <select 
                  className={styles.select} 
                  value={palette} 
                  onChange={(e) => setPalette(e.target.value)}
                >
                  <option value="default">Default Modern</option>
                  <option value="monochrome">Monochrome Blue</option>
                  <option value="accessible">Accessible (Okabe-Ito)</option>
                  <option value="ocean">Ocean Depths</option>
                </select>
              </div>
            </div>
            
          </aside>

          {/* Main Chart Canvas & Key Insights */}
          <main className={styles.canvas} id="workspace-dashboard-view" style={{ overflowY: 'auto' }}>
            <div className={styles.chartContainer} id="workspace-chart">
              {renderChart()}
            </div>

            {/* Executive AI Chart Interpretation & Insights Card */}
            {chartSummaryInsights && (
              <div style={{
                marginTop: '1.25rem',
                padding: '1rem 1.25rem',
                background: 'var(--bg-panel, #ffffff)',
                border: '1px solid var(--border-light, #e2e8f0)',
                borderRadius: '10px',
                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.625rem', color: 'var(--primary, #4f46e5)', fontWeight: 600, fontSize: '14px' }}>
                  <Sparkles size={16} /> Executive Chart Insights & Analysis
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', fontSize: '13px', color: 'var(--text-secondary, #475569)' }}>
                  <div style={{ padding: '0.625rem 0.75rem', background: '#f8fafc', borderRadius: '6px', borderLeft: '3px solid #10b981' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 600, color: '#059669', marginBottom: '2px' }}>Peak Performer</div>
                    <strong>{chartSummaryInsights.highestLabel}</strong>: {chartSummaryInsights.highestVal}
                  </div>

                  <div style={{ padding: '0.625rem 0.75rem', background: '#f8fafc', borderRadius: '6px', borderLeft: '3px solid #ef4444' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 600, color: '#dc2626', marginBottom: '2px' }}>Lowest Segment</div>
                    <strong>{chartSummaryInsights.lowestLabel}</strong>: {chartSummaryInsights.lowestVal}
                  </div>

                  <div style={{ padding: '0.625rem 0.75rem', background: '#f8fafc', borderRadius: '6px', borderLeft: '3px solid #3b82f6' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 600, color: '#2563eb', marginBottom: '2px' }}>Distribution Average</div>
                    <strong>Average across {chartSummaryInsights.count} categories</strong>: {chartSummaryInsights.avgVal}
                  </div>
                </div>

                <div style={{ marginTop: '0.75rem', fontSize: '12px', color: 'var(--text-tertiary, #64748b)', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                  <HelpCircle size={14} />
                  <span><strong>Guide:</strong> The horizontal axis represents <strong>{config.xAxis}</strong> and the vertical axis represents <strong>{yAxisArray.join(', ')} ({config.method.toUpperCase()})</strong>. Hover over any bar or point for precise counts.</span>
                </div>
              </div>
            )}
          </main>

        </div>
      </div>
    </div>
  );
}
