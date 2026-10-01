import { useState, useMemo, useEffect } from 'react';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, ScatterChart, Scatter, 
  AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Treemap,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { Download, Maximize2, AlertTriangle, Grid, Activity, ArrowUpRight, MoreHorizontal, Plus, X, Save, Palette, FileText } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { useProjectStore } from '../../store/useProjectStore';
import { useExportStore } from '../../store/useExportStore';
import { aggregateData, generateCorrelationMatrix, type AggregationMethod } from '../../utils/aggregator';
import { formatMetric, formatDimensionLabel } from '../../utils/formatters';
import WorkspaceModal from '../../components/WorkspaceModal';
import styles from './Analysis.module.css';
import { useSEO } from '../../hooks/useSEO';

const PALETTES: Record<string, { name: string; colors: string[] }> = {
  enterprise: {
    name: 'Enterprise Classic',
    colors: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#7c3aed', '#3b82f6', '#f97316', '#ec4899']
  },
  okabeIto: {
    name: 'Colorblind-Safe (Okabe-Ito)',
    colors: ['#0072B2', '#E69F00', '#56B4E9', '#009E73', '#F0E442', '#D55E00', '#CC79A7', '#999999']
  },
  highContrast: {
    name: 'High Contrast',
    colors: ['#38bdf8', '#fbbf24', '#34d399', '#f87171', '#a78bfa', '#fb923c', '#e879f9', '#2dd4bf']
  }
};

export default function Analysis() {
  useSEO({
    title: 'Analytics Studio — Interactive Charts & Reports',
    description: 'Build interactive charts, explore statistical distributions, correlations, and business KPIs. Generate executive-grade PDF reports from your uploaded dataset.',
    canonical: '/dashboard/analysis',
    noIndex: true,
  });

  const { parsedData: contextData, statistics: contextStats } = useData();
  const { activeRawData, activeProject, autoSaveProjectConfig } = useProjectStore();
  
  const data = activeRawData || contextData;
  const stats = activeProject?.statistics || contextStats;

  const { openModal } = useExportStore();

  const [activeChartIndex, setActiveChartIndex] = useState<number | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [activeReportTab, setActiveReportTab] = useState<'executive' | 'business' | 'statistical' | 'technical' | 'quality'>('executive');
  const [paletteKey, setPaletteKey] = useState<string>('enterprise');

  const [customChart, setCustomChart] = useState(() => {
    if (activeProject?.charts && activeProject.charts.length > 0) {
      return activeProject.charts[0];
    }
    return {
      type: 'bar',
      xAxis: '',
      yAxis: '',
      method: 'sum' as AggregationMethod
    };
  });

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const currentColors = PALETTES[paletteKey]?.colors || PALETTES.enterprise.colors;

  const numericColumns = useMemo(() => {
    if (!stats?.columns) return [];
    return stats.columns.filter((c: any) => c.type === 'number').map((c: any) => c.name);
  }, [stats]);

  const correlationMatrix = useMemo(() => {
    if (!data || numericColumns.length === 0) return [];
    return generateCorrelationMatrix(data, numericColumns);
  }, [data, numericColumns]);

  // Automated Project Save: debounced auto-save for charts, layout, and palette updates
  useEffect(() => {
    if (!data || !stats) return;
    if (activeProject?.id && customChart && (customChart.xAxis || customChart.yAxis)) {
      const saveTimer = setTimeout(() => {
        setSaveStatus('saving');
        autoSaveProjectConfig(activeProject.id, {
          charts: [customChart],
          layout: { paletteKey, reportTab: activeReportTab }
        });
        const timer = setTimeout(() => setSaveStatus('saved'), 1300);
        return () => clearTimeout(timer);
      }, 400);
      return () => clearTimeout(saveTimer);
    }
  }, [data, stats, activeProject?.id, customChart, paletteKey, activeReportTab, autoSaveProjectConfig]);

  if (!data || !stats) {
    return (
      <div className={styles.emptyContainer}>
        <Grid size={48} color="var(--text-tertiary)" />
        <h2>Analytics Studio Empty</h2>
        <p>No data available for analysis. Please upload a dataset first.</p>
      </div>
    );
  }

  const renderChart = (chartConfig: any, isFullscreen = false) => {
    const { type, xAxis, yAxis, method } = chartConfig;
    const yAxisArray = Array.isArray(yAxis) ? yAxis : [yAxis].filter(Boolean);
    
    if (!xAxis || yAxisArray.length === 0) {
      if (type !== 'correlation') {
        return <div className={styles.unsupportedChart}>Please select axes to render chart.</div>;
      }
    }

    // Advanced Aggregation Engine applied before rendering
    let chartData = data;
    if (type !== 'correlation' && type !== 'scatter' && xAxis && yAxisArray.length > 0) {
       chartData = aggregateData(data, {
         xAxis, 
         yAxis: yAxisArray, 
         method: method || 'sum'
       });
       
       if (!isFullscreen && chartData.length > 100) chartData = chartData.slice(0, 100);
    } else if (type === 'scatter') {
       chartData = data.slice(0, 2000); // Max points for scatter
    }

    const formatYAxisTick = (tickItem: any) => formatMetric(tickItem);
    const formatTooltipValue = (value: any) => [formatMetric(value), ''];

    const commonAxisProps = {
      stroke: "var(--text-tertiary)",
      tick: { fill: 'var(--text-secondary)', fontSize: isFullscreen ? 14 : 12 },
      tickLine: { stroke: 'transparent' },
      axisLine: { stroke: 'var(--border-light)' }
    };

    const validateChart = (config: any) => {
      if (!stats || !config.xAxis || !config.yAxis || config.yAxis.length === 0) return { valid: true };
      
      const xAxisMeta = stats.columns.find((c: any) => c.name === config.xAxis);
      const yAxisMeta = stats.columns.find((c: any) => c.name === config.yAxis[0] || c.name === config.yAxis);
      
      if (!xAxisMeta || !yAxisMeta) return { valid: true };

      if (config.type === 'scatter') {
        if (xAxisMeta.type !== 'number' || yAxisMeta.type !== 'number') {
          return { valid: false, error: 'Scatter Plots require two numerical fields. Please select numerical columns for both X and Y axes.' };
        }
      }
      
      if (config.type === 'pie' || config.type === 'treemap') {
        if (xAxisMeta.uniqueValues > 50) {
          return { valid: false, error: 'Pie Charts and Treemaps are not recommended for dimensions with more than 50 unique categories as they become unreadable.' };
        }
        if (xAxisMeta.type === 'number' && xAxisMeta.uniqueValues > 20) {
          return { valid: false, error: 'Pie Charts are incompatible with continuous numerical X axes. Try a Bar Chart or Histogram.' };
        }
      }
      
      if (config.type === 'line' || config.type === 'area') {
        if (xAxisMeta.type === 'string' && xAxisMeta.uniqueValues > 20) {
          return { valid: false, error: 'Line/Area charts are intended for temporal (time-series) or strictly ordinal data. Large categorical dimensions will render poorly.' };
        }
      }

      return { valid: true };
    };

    const validationResult = validateChart(chartConfig);

    if (!validationResult.valid && chartConfig === customChart) {
      return (
        <div className={styles.emptyContainer} style={{ height: '300px' }}>
          <AlertTriangle size={32} color="var(--error)" />
          <h3 style={{ color: 'var(--error)', marginTop: '1rem' }}>Incompatible Visualization</h3>
          <p style={{ maxWidth: '400px', textAlign: 'center', marginTop: '0.5rem' }}>{validationResult.error}</p>
        </div>
      );
    }

    const commonTooltip = (
      <Tooltip 
        formatter={formatTooltipValue}
        contentStyle={{ 
          backgroundColor: 'var(--bg-panel)', 
          borderColor: 'var(--border-light)', 
          borderRadius: '8px',
          boxShadow: 'var(--shadow-lg)',
          color: 'var(--text-primary)',
          fontSize: isFullscreen ? '16px' : '12px'
        }}
        itemStyle={{ color: 'var(--text-primary)', fontWeight: 500 }}
        labelStyle={{ color: 'var(--text-secondary)', marginBottom: '4px' }}
      />
    );

    const legendProps = { wrapperStyle: { paddingTop: '10px', fontSize: isFullscreen ? '16px' : '12px' }, iconType: "circle" as any };

    const shouldRotateLabels = chartData.length > 7;
    const xAxisLabelProps = shouldRotateLabels ? {
      angle: -30,
      textAnchor: "end" as const,
      height: 50,
      interval: chartData.length > 24 ? ('preserveStartEnd' as const) : 0,
      tickMargin: 4
    } : {
      interval: 'preserveStartEnd' as const,
      tickMargin: 8
    };

    switch (type) {
      case 'bar':
      case 'groupedBar':
      case 'stackedBar':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: shouldRotateLabels ? 30 : 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={(v) => formatDimensionLabel(v, xAxis)} {...commonAxisProps} {...xAxisLabelProps} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} />
              {commonTooltip}
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Bar 
                  key={y} 
                  dataKey={y} 
                  stackId={type === 'stackedBar' ? "a" : undefined}
                  fill={currentColors[i % currentColors.length]} 
                  maxBarSize={45}
                  radius={type === 'bar' ? [6, 6, 0, 0] : [0,0,0,0]} 
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        );

      case 'horizontal-bar':
      case 'horizontalBar':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.slice(0, 15)} layout="vertical" margin={{ top: 20, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" horizontal={false} />
              <XAxis type="number" {...commonAxisProps} tickFormatter={formatYAxisTick} />
              <YAxis dataKey={xAxis} type="category" width={90} {...commonAxisProps} tickFormatter={(v) => formatDimensionLabel(v, xAxis)} />
              {commonTooltip}
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Bar 
                  key={y} 
                  dataKey={y} 
                  fill={currentColors[i % currentColors.length]} 
                  maxBarSize={30}
                  radius={[0, 4, 4, 0]} 
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: shouldRotateLabels ? 30 : 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={(v) => formatDimensionLabel(v, xAxis)} {...commonAxisProps} {...xAxisLabelProps} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} />
              {commonTooltip}
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Line 
                  key={y} 
                  type="monotone" 
                  dataKey={y} 
                  stroke={currentColors[i % currentColors.length]} 
                  strokeWidth={3} 
                  dot={{ r: 3, fill: currentColors[i % currentColors.length] }} 
                  activeDot={{ r: 6, strokeWidth: 0, fill: currentColors[i % currentColors.length] }} 
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: shouldRotateLabels ? 30 : 20 }}>
              <defs>
                {yAxisArray.map((y: string, i: number) => {
                  const gradId = `analysis-grad-${i}-${y.replace(/[^a-zA-Z0-9]/g, '_')}`;
                  return (
                    <linearGradient key={gradId} id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={currentColors[i % currentColors.length]} stopOpacity={0.5}/>
                      <stop offset="95%" stopColor={currentColors[i % currentColors.length]} stopOpacity={0.05}/>
                    </linearGradient>
                  );
                })}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} tickFormatter={(v) => formatDimensionLabel(v, xAxis)} {...commonAxisProps} {...xAxisLabelProps} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} />
              {commonTooltip}
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => {
                const gradId = `analysis-grad-${i}-${y.replace(/[^a-zA-Z0-9]/g, '_')}`;
                return (
                  <Area 
                    key={y} 
                    type="monotone" 
                    dataKey={y} 
                    stroke={currentColors[i % currentColors.length]} 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill={`url(#${gradId})`} 
                  />
                );
              })}
            </AreaChart>
          </ResponsiveContainer>
        );
        
      case 'composed':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey={xAxis} {...commonAxisProps} />
              <YAxis {...commonAxisProps} tickFormatter={formatYAxisTick} />
              {commonTooltip}
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => {
                if (i === 0) return <Bar key={y} dataKey={y} fill={currentColors[0]} radius={[4, 4, 0, 0]} />;
                return <Line key={y} type="monotone" dataKey={y} stroke={currentColors[i % currentColors.length]} strokeWidth={3} dot={false} />;
              })}
            </ComposedChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.slice(0, 10)}
                cx="50%" cy="50%"
                innerRadius={isFullscreen ? 120 : 60}
                outerRadius={isFullscreen ? 180 : 100}
                paddingAngle={4}
                dataKey={yAxisArray[0]}
                nameKey={xAxis}
                stroke="none"
                labelLine={false}
              >
                {chartData.slice(0, 10).map((_, index) => (
                  <Cell key={`cell-${index}`} fill={currentColors[index % currentColors.length]} />
                ))}
              </Pie>
              {commonTooltip}
              <Legend {...legendProps} />
            </PieChart>
          </ResponsiveContainer>
        );

      case 'donut':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.slice(0, 10)}
                cx="50%" cy="50%"
                innerRadius={isFullscreen ? 110 : 65}
                outerRadius={isFullscreen ? 170 : 100}
                paddingAngle={4}
                dataKey={yAxisArray[0]}
                nameKey={xAxis}
                stroke="none"
              >
                {chartData.slice(0, 10).map((_, index) => (
                  <Cell key={`cell-${index}`} fill={currentColors[index % currentColors.length]} />
                ))}
              </Pie>
              {commonTooltip}
              <Legend {...legendProps} />
            </PieChart>
          </ResponsiveContainer>
        );
        
      case 'radar':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart outerRadius={isFullscreen ? 180 : 90} data={chartData.slice(0, 8)}>
              <PolarGrid stroke="var(--border-light)" />
              <PolarAngleAxis dataKey={xAxis} tick={{ fill: 'var(--text-secondary)' }} />
              <PolarRadiusAxis angle={30} domain={['auto', 'auto']} />
              {commonTooltip}
              <Legend {...legendProps} />
              {yAxisArray.map((y: string, i: number) => (
                <Radar key={y} name={y} dataKey={y} stroke={currentColors[i % currentColors.length]} fill={currentColors[i % currentColors.length]} fillOpacity={0.4} />
              ))}
            </RadarChart>
          </ResponsiveContainer>
        );
        
      case 'treemap':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={chartData.map(c => ({ name: c[xAxis], size: c[yAxisArray[0]] }))}
              dataKey="size"
              aspectRatio={4 / 3}
              stroke="#fff"
              fill={currentColors[0]}
            >
              {commonTooltip}
            </Treemap>
          </ResponsiveContainer>
        );

      case 'histogram': {
        const metricCol = yAxisArray[0] || (stats.columns.find((c: any) => c.type === 'number')?.name);
        if (!metricCol) return <div className={styles.unsupportedChart}>Select a numeric measure for histogram.</div>;
        const vals = data.map((d: any) => Number(d[metricCol])).filter((v: number) => !isNaN(v)).sort((a: number, b: number) => a - b);
        if (vals.length === 0) return <div className={styles.unsupportedChart}>No valid numeric data for distribution.</div>;
        const min = vals[0];
        const max = vals[vals.length - 1];
        const binsCount = Math.min(10, Math.max(5, Math.floor(Math.sqrt(vals.length))));
        const step = (max - min) / binsCount || 1;
        const histData = Array.from({ length: binsCount }, (_, idx) => {
          const bMin = min + idx * step;
          const bMax = bMin + step;
          return {
            binRange: `${formatMetric(bMin)} - ${formatMetric(bMax)}`,
            frequency: vals.filter((v: number) => (idx === binsCount - 1 ? v >= bMin && v <= bMax : v >= bMin && v < bMax)).length
          };
        });
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={histData} margin={{ top: 20, right: 30, left: 20, bottom: 35 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
              <XAxis dataKey="binRange" {...commonAxisProps} angle={-25} textAnchor="end" height={45} />
              <YAxis {...commonAxisProps} />
              {commonTooltip}
              <Bar dataKey="frequency" fill={currentColors[0]} radius={[4, 4, 0, 0]} maxBarSize={45} />
            </BarChart>
          </ResponsiveContainer>
        );
      }

      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
              <XAxis dataKey={xAxis} type="number" name={xAxis} {...commonAxisProps} />
              <YAxis dataKey={yAxisArray[0]} type="number" name={yAxisArray[0]} {...commonAxisProps} tickFormatter={formatYAxisTick} />
              {commonTooltip}
              <Scatter name="Data" data={chartData} fill={currentColors[0]} opacity={0.6} />
            </ScatterChart>
          </ResponsiveContainer>
        );

      case 'correlation':
        return (
          <div className={styles.correlationTableWrapper}>
            <table className={styles.correlationTable}>
              <thead>
                <tr>
                  <th>Metric</th>
                  {numericColumns.map((col: string) => <th key={col}>{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {correlationMatrix.map((row: any) => (
                  <tr key={row.metric}>
                    <td className={styles.rowHeader}>{row.metric}</td>
                    {numericColumns.map((col: string) => {
                      const val = row[col];
                      const opacity = Math.abs(val);
                      const bg = val > 0 ? `rgba(16, 185, 129, ${opacity})` : `rgba(239, 68, 68, ${opacity})`;
                      const textCol = opacity > 0.5 ? '#fff' : 'var(--text-primary)';
                      return (
                        <td key={col} style={{ backgroundColor: val === 1 ? 'transparent' : bg, color: textCol }}>
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      default:
        return <div className={styles.unsupportedChart}>Select axes and chart type to preview.</div>;
    }
  };

  const warnings = stats.insights.filter((i: any) => i.type === 'warning');

  const handleExport = () => {
    openModal({
      projectId: activeProject?.id,
      projectName: activeProject?.name || 'Enterprise Visualization Suite',
      data,
      columns: stats.columns,
      stats,
      chartElements: [
        { id: 'analysis-report', title: 'Complete Executive Analytics Suite' },
        ...stats.recommendedCharts.map((c: any) => ({ id: c.id, title: c.title }))
      ]
    });
  };

  return (
    <div className={styles.container} id="analysis-report">
      
      {/* Studio Header */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Visualization Studio</h1>
          <div className={styles.subtitleWrapper}>
            <span className={styles.badge}>{activeProject?.name || 'Untitled Dataset'}</span>
            <span className={styles.metaText}>{stats.rowCount.toLocaleString()} records • {stats.columnCount} features</span>
          </div>
        </div>
        <div className={styles.actions}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }} data-html2canvas-ignore>
            <label style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Palette size={15} /> Palette:
            </label>
            <select 
              value={paletteKey} 
              onChange={(e) => setPaletteKey(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: 'var(--bg-panel)',
                border: '1px solid var(--border-light)',
                color: 'var(--text-primary)',
                fontSize: '0.82rem'
              }}
            >
              {Object.entries(PALETTES).map(([k, v]) => (
                <option key={k} value={k}>{v.name}</option>
              ))}
            </select>
          </div>
          <button className="btn-secondary" onClick={() => setShowBuilder(!showBuilder)} data-html2canvas-ignore>
            {showBuilder ? <><X size={16} /> Close Builder</> : <><Plus size={16} /> Visualization Builder</>}
          </button>
          <button className="btn-primary" onClick={handleExport} data-html2canvas-ignore>
            <Download size={16} /> Export Center
          </button>
        </div>
      </div>

      {/* Manual Chart Builder */}
      {showBuilder && (
        <div className={styles.builderSection} data-html2canvas-ignore>
          <div className={styles.builderHeader}>
            <h3>Visualization Builder</h3>
            <div 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.8rem',
                color: saveStatus === 'saving' ? '#38bdf8' : saveStatus === 'saved' ? '#10b981' : 'var(--text-tertiary)',
                fontWeight: 500,
                background: 'rgba(255, 255, 255, 0.04)',
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid var(--border-light)'
              }}
              title="Changes are automatically persisted"
            >
              <Save size={13} />
              {saveStatus === 'saving' ? 'Auto-saving...' : saveStatus === 'saved' ? '✓ Auto-saved' : 'Auto-save active'}
            </div>
          </div>
          <div className={styles.builderControls}>
            <div className={styles.controlGroup}>
              <label>Chart Type</label>
              <select value={customChart.type} onChange={(e) => setCustomChart({...customChart, type: e.target.value})}>
                <option value="bar">Bar Chart</option>
                <option value="groupedBar">Grouped Bar Chart</option>
                <option value="horizontal-bar">Horizontal Bar Chart</option>
                <option value="stackedBar">Stacked Bar Chart</option>
                <option value="line">Line Chart</option>
                <option value="area">Area Chart</option>
                <option value="composed">Composed (Bar + Line)</option>
                <option value="pie">Pie Chart</option>
                <option value="donut">Donut Chart</option>
                <option value="histogram">Histogram (Distribution)</option>
                <option value="scatter">Scatter Plot</option>
                <option value="radar">Radar Chart</option>
                <option value="treemap">Treemap</option>
                <option value="correlation">Correlation Matrix</option>
              </select>
            </div>
            
            {customChart.type !== 'correlation' && (
              <>
                <div className={styles.controlGroup}>
                  <label>X-Axis (Dimension)</label>
                  <select value={customChart.xAxis} onChange={(e) => setCustomChart({...customChart, xAxis: e.target.value})}>
                    <option value="">Select Column</option>
                    {stats.columns.map((c: any) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div className={styles.controlGroup}>
                  <label>Y-Axis (Measure)</label>
                  <select value={customChart.yAxis} onChange={(e) => setCustomChart({...customChart, yAxis: e.target.value})}>
                    <option value="">Select Column</option>
                    {stats.columns.filter((c: any) => c.type === 'number').map((c: any) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div className={styles.controlGroup}>
                  <label>Aggregation</label>
                  <select value={customChart.method} onChange={(e) => setCustomChart({...customChart, method: e.target.value as AggregationMethod})}>
                    <option value="sum">Sum</option>
                    <option value="avg">Average</option>
                    <option value="median">Median</option>
                    <option value="count">Count</option>
                    <option value="max">Max</option>
                    <option value="min">Min</option>
                  </select>
                </div>
              </>
            )}
          </div>
          <div className={styles.builderPreview}>
            {renderChart(customChart)}
          </div>
        </div>
      )}

      {/* Premium KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiHeader}>
            <span className={styles.kpiTitle}>Total Records</span>
            <Activity size={16} color="var(--text-tertiary)" />
          </div>
          <div className={styles.kpiValue}>{formatMetric(stats.rowCount)}</div>
          <div className={styles.kpiTrend} style={{color: 'var(--success)'}}>
            <ArrowUpRight size={14} /> 100% processing
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiHeader}>
            <span className={styles.kpiTitle}>Features Modeled</span>
            <Grid size={16} color="var(--text-tertiary)" />
          </div>
          <div className={styles.kpiValue}>{formatMetric(stats.columnCount)}</div>
          <div className={styles.kpiTrend} style={{color: 'var(--success)'}}>
            <ArrowUpRight size={14} /> Schema mapped
          </div>
        </div>
        {warnings.length > 0 && (
          <div className={styles.kpiCard}>
            <div className={styles.kpiHeader}>
              <span className={styles.kpiTitle}>Anomalies Detected</span>
              <AlertTriangle size={16} color="var(--warning)" />
            </div>
            <div className={styles.kpiValue}>{warnings.length}</div>
            <div className={styles.kpiTrend} style={{color: 'var(--warning)'}}>
              Review outliers below
            </div>
          </div>
        )}
      </div>

      {/* Multi-Level Reports Engine */}
      {stats.reports && (
        <div className={styles.reportsSection}>
          <div className={styles.reportsTabs}>
            <button className={activeReportTab === 'executive' ? styles.activeTab : ''} onClick={() => setActiveReportTab('executive')}>Executive</button>
            <button className={activeReportTab === 'business' ? styles.activeTab : ''} onClick={() => setActiveReportTab('business')}>Business</button>
            <button className={activeReportTab === 'statistical' ? styles.activeTab : ''} onClick={() => setActiveReportTab('statistical')}>Statistical</button>
            <button className={activeReportTab === 'technical' ? styles.activeTab : ''} onClick={() => setActiveReportTab('technical')}>Technical</button>
            <button className={activeReportTab === 'quality' ? styles.activeTab : ''} onClick={() => setActiveReportTab('quality')}>Data Quality</button>
          </div>
          
          <div className={styles.execSummary}>
            <div className={styles.summaryGlow}></div>
            <div className={styles.summaryIcon}><FileText size={24} color="var(--accent-primary)" /></div>
            <div className={styles.summaryContent}>
              <h3>{activeReportTab.charAt(0).toUpperCase() + activeReportTab.slice(1)} Intelligence Report</h3>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem', lineHeight: '1.6', marginTop: '0.5rem' }}>
                {(() => {
                  const r = stats.reports;
                  let content: any = '';
                  if (activeReportTab === 'executive') content = r.executiveSummary;
                  else if (activeReportTab === 'business') content = r.businessSummary;
                  else if (activeReportTab === 'statistical') content = r.statisticalSummary;
                  else if (activeReportTab === 'technical') content = r.technicalSummary;
                  else if (activeReportTab === 'quality') content = r.dataQualityReport;

                  if (!content) return <span>Standard statistical analysis report ready.</span>;
                  if (typeof content === 'string') return <span>{content}</span>;
                  if (typeof content === 'object') {
                    return (
                      <div>
                        {content.summary && <div style={{ marginBottom: '0.5rem', fontWeight: 500 }}>{content.summary}</div>}
                        {content.trendAnalysis && <div style={{ marginBottom: '0.5rem' }}><strong>Trends:</strong> {content.trendAnalysis}</div>}
                        {content.anomalies && <div style={{ marginBottom: '0.5rem' }}><strong>Anomalies:</strong> {content.anomalies}</div>}
                        {content.schemaInference && <div style={{ marginBottom: '0.5rem' }}><strong>Schema:</strong> {content.schemaInference}</div>}
                        {content.performanceMetrics && <div style={{ marginBottom: '0.5rem' }}><strong>Metrics:</strong> {content.performanceMetrics}</div>}
                        {Array.isArray(content.keyTakeaways) && (
                          <ul style={{ paddingLeft: '1.25rem', marginTop: '0.5rem' }}>
                            {content.keyTakeaways.map((item: any, i: number) => (
                              <li key={i}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
                            ))}
                          </ul>
                        )}
                        {Array.isArray(content.recommendations) && (
                          <ul style={{ paddingLeft: '1.25rem', marginTop: '0.5rem' }}>
                            {content.recommendations.map((item: any, i: number) => (
                              <li key={i}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  }
                  return <span>{String(content)}</span>;
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className={styles.warningsList}>
          {warnings.map((w: any, idx: number) => (
            <div key={idx} className={styles.warningItem}>
              <div className={styles.warningIcon}><AlertTriangle size={16} /></div>
              <div className={styles.warningText}>
                <strong>{w.title}:</strong> {w.description}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Auto-Generated Dashboard Grid */}
      <h3 className={styles.sectionHeader}>Recommended Visualizations</h3>
      <div className={styles.builderGrid}>
        {stats.recommendedCharts.map((chart: any, index: number) => (
          <div 
            key={chart.id} 
            className={`${styles.chartCard} ${activeChartIndex === index ? styles.chartFullscreen : ''}`}
          >
            <div className={styles.chartHeader}>
              <div className={styles.chartTitleBox}>
                <h3>{chart.title}</h3>
                <p>{chart.description}</p>
                {chart.reason && (
                  <div style={{ fontSize: '0.78rem', color: '#60a5fa', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>★ Reason: {chart.reason}</span>
                  </div>
                )}
              </div>
              <div className={styles.chartActions}>
                <button className={styles.iconBtn} data-html2canvas-ignore aria-label="More chart options">
                  <MoreHorizontal size={16} />
                </button>
                <button 
                  className={styles.iconBtn} 
                  onClick={() => setActiveChartIndex(activeChartIndex === index ? null : index)}
                  data-html2canvas-ignore
                  aria-label={activeChartIndex === index ? 'Restore chart size' : 'Maximize chart'}
                >
                  {activeChartIndex === index ? <X size={16} /> : <Maximize2 size={16} />}
                </button>
              </div>
            </div>
            <div className={styles.chartBody}>
              {renderChart(chart, activeChartIndex === index)}
            </div>
          </div>
        ))}
      </div>
      
      {/* Fullscreen Overlay */}
      {activeChartIndex !== null && (
        <WorkspaceModal 
          chartConfig={stats.recommendedCharts[activeChartIndex]} 
          data={data}
          stats={stats}
          onClose={() => setActiveChartIndex(null)}
        />
      )}
    </div>
  );
}
