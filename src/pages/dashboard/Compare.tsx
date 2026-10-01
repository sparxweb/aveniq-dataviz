import { useState, useMemo, useEffect } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useExportStore } from '../../store/useExportStore';
import { getDB } from '../../services/db';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { Layers, AlertTriangle, ArrowRight, Database, Download, ArrowUpRight, ArrowDownRight, GitCompare, Share2 } from 'lucide-react';
import { formatMetric } from '../../utils/formatters';
import { useSEO } from '../../hooks/useSEO';
import styles from './Compare.module.css';

export default function Compare() {
  useSEO({
    title: 'Compare Datasets | Aveniq DataViz',
    description: 'Compare multiple datasets, statistical summaries, and metrics side-by-side.',
    noIndex: true,
  });

  const { projects, activeProject, activeRawData } = useProjectStore();
  const { openModal } = useExportStore();
  
  const [selectedProject1Id, setSelectedProject1Id] = useState<string>(activeProject?.id || '');
  const [selectedProject2Id, setSelectedProject2Id] = useState<string>('');
  
  const [data1, setData1] = useState<any[] | null>(activeRawData);
  const [data2, setData2] = useState<any[] | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');


  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError('');
      try {
        const db = await getDB();
        if (selectedProject1Id && selectedProject1Id !== activeProject?.id) {
          const raw = await db.get('rawData', selectedProject1Id);
          setData1(raw?.data || null);
        } else if (selectedProject1Id === activeProject?.id) {
          setData1(activeRawData);
        } else {
          setData1(null);
        }

        if (selectedProject2Id) {
          const raw = await db.get('rawData', selectedProject2Id);
          setData2(raw?.data || null);
        } else {
          setData2(null);
        }
      } catch {
        setError('Failed to load comparison data.');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [selectedProject1Id, selectedProject2Id, activeProject?.id, activeRawData]);

  const p1 = projects.find(p => p.id === selectedProject1Id);
  const p2 = projects.find(p => p.id === selectedProject2Id);

  const comparison = useMemo(() => {
    if (!p1 || !p2 || !p1.statistics || !p2.statistics) return null;

    const s1 = p1.statistics;
    const s2 = p2.statistics;

    const rowGrowth = ((s2.rowCount - s1.rowCount) / s1.rowCount) * 100;
    
    const commonNumericCols = s1.columns.filter((c1: any) => 
      c1.type === 'number' && s2.columns.find((c2: any) => c2.name === c1.name && c2.type === 'number')
    );

    const metrics = commonNumericCols.map((c1: any) => {
      const c2 = s2.columns.find((c: any) => c.name === c1.name)!;
      const meanDiff = c2.mean! - c1.mean!;
      const meanGrowth = (meanDiff / c1.mean!) * 100;
      
      return {
        name: c1.name,
        p1Mean: c1.mean,
        p2Mean: c2.mean,
        diff: meanDiff,
        growth: meanGrowth
      };
    });

    return { rowGrowth, metrics };
  }, [p1, p2]);

  const chartData = useMemo(() => {
    if (!data1 || !data2 || !comparison || comparison.metrics.length === 0) return [];
    
    return comparison.metrics.map((m: any) => ({
      name: m.name,
      [`${p1?.datasetName}`]: m.p1Mean,
      [`${p2?.datasetName}`]: m.p2Mean,
    }));
  }, [data1, data2, comparison, p1, p2]);

  const handleExport = () => {
    if (!comparison) return;
    openModal({
      projectId: p1?.id,
      projectName: `Comparison-${p1?.name}-vs-${p2?.name}`,
      data: comparison.metrics,
      columns: [{name: 'name'}, {name: 'p1Mean'}, {name: 'p2Mean'}, {name: 'diff'}, {name: 'growth'}],
      stats: null,
      chartElements: [{ id: 'compare-report', title: 'Compare Report' }]
    });
  };

  return (
    <div className={styles.container} id="compare-report">
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Comparison Workspace</h1>
          <p className={styles.subtitle}>Cross-analyze datasets to uncover hidden variances and growth metrics.</p>
        </div>
        <div className={styles.actions}>
          <button className="btn-secondary" data-html2canvas-ignore>
            <Share2 size={16} /> Share
          </button>
          <button className="btn-primary" disabled={!comparison} onClick={handleExport} data-html2canvas-ignore>
            <Download size={16} /> Export Center
          </button>
        </div>
      </div>

      <div className={styles.selectorGrid}>
        <div className={styles.selectorCard}>
          <div className={styles.selectorHeader}>
            <div className={styles.selectorIconBox} style={{background: 'rgba(129, 140, 248, 0.1)', color: '#818CF8'}}>
              <Database size={20} />
            </div>
            <label className={styles.label}>Baseline Dataset</label>
          </div>
          <div className={styles.selectWrapper}>
            <select 
              value={selectedProject1Id} 
              onChange={(e) => setSelectedProject1Id(e.target.value)}
              className={styles.select}
            >
              <option value="" disabled>Select baseline project</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.datasetName || p.name}</option>
              ))}
            </select>
          </div>
          {p1 && p1.statistics && (
            <div className={styles.datasetStats}>
              <span className={styles.statPill}>{p1.statistics.rowCount.toLocaleString()} rows</span>
              <span className={styles.statPill}>{p1.statistics.columnCount} columns</span>
            </div>
          )}
        </div>

        <div className={styles.vsCircleContainer}>
          <div className={styles.vsCircle}>
            <GitCompare size={20} />
          </div>
        </div>

        <div className={styles.selectorCard}>
          <div className={styles.selectorHeader}>
            <div className={styles.selectorIconBox} style={{background: 'rgba(52, 211, 153, 0.1)', color: '#34D399'}}>
              <Database size={20} />
            </div>
            <label className={styles.label}>Comparison Dataset</label>
          </div>
          <div className={styles.selectWrapper}>
            <select 
              value={selectedProject2Id} 
              onChange={(e) => setSelectedProject2Id(e.target.value)}
              className={styles.select}
            >
              <option value="" disabled>Select comparison project</option>
              {projects.filter(p => p.id !== selectedProject1Id).map(p => (
                <option key={p.id} value={p.id}>{p.datasetName || p.name}</option>
              ))}
            </select>
          </div>
          {p2 && p2.statistics && (
            <div className={styles.datasetStats}>
              <span className={styles.statPill}>{p2.statistics.rowCount.toLocaleString()} rows</span>
              <span className={styles.statPill}>{p2.statistics.columnCount} columns</span>
            </div>
          )}
        </div>
      </div>

      {isLoading && (
        <div className={styles.loadingState}>
          <div className="skeleton" style={{height: '100px', width: '100%', borderRadius: '8px', marginBottom: '24px'}}></div>
          <div className="skeleton" style={{height: '300px', width: '100%', borderRadius: '8px'}}></div>
        </div>
      )}

      {error && (
        <div className={styles.errorState}>
          <AlertTriangle size={24} color="var(--error)" />
          <p>{error}</p>
        </div>
      )}

      {!isLoading && comparison && p1 && p2 && (
        <div className={styles.resultsContainer}>
          
          <div className={styles.execSummary}>
            <div className={styles.summaryGlow}></div>
            <div className={styles.summaryIcon}><Layers size={24} color="var(--bg-primary)" /></div>
            <div className={styles.summaryContent}>
              <h3>Variance Report</h3>
              <p>
                Comparing <strong>{p1.datasetName}</strong> to <strong>{p2.datasetName}</strong> reveals a volume change of <span className={comparison.rowGrowth >= 0 ? styles.textPos : styles.textNeg}>{Math.abs(comparison.rowGrowth).toFixed(1)}%</span> in data entries. 
                Among the {comparison.metrics.length} shared numeric metrics, we identified several significant shifts outlined below.
              </p>
            </div>
          </div>

          <div className={styles.metricsGrid}>
            {comparison.metrics.map((m: any) => (
              <div key={m.name} className={styles.metricCard}>
                <div className={styles.metricName}>{m.name}</div>
                <div className={styles.metricValues}>
                  <div className={styles.metricCol}>
                    <div className={styles.smallLabel}>Baseline</div>
                    <div className={styles.valueText}>{formatMetric(m.p1Mean)}</div>
                  </div>
                  <ArrowRight size={16} color="var(--text-tertiary)" className={styles.arrowIcon} />
                  <div className={styles.metricCol}>
                    <div className={styles.smallLabel}>Comparison</div>
                    <div className={styles.valueText}>{formatMetric(m.p2Mean)}</div>
                  </div>
                </div>
                
                <div className={`${styles.growthBadge} ${m.growth > 0 ? styles.growthPos : m.growth < 0 ? styles.growthNeg : styles.growthNeutral}`}>
                  {m.growth > 0 ? <ArrowUpRight size={14} /> : m.growth < 0 ? <ArrowDownRight size={14} /> : null}
                  {Math.abs(m.growth).toFixed(2)}%
                </div>
              </div>
            ))}
          </div>

          {chartData.length > 0 && (
            <div className={styles.chartSection}>
              <div className={styles.chartHeader}>
                <h3 className={styles.chartTitle}>Metric Variance Analysis</h3>
                <p>Side-by-side comparison of numeric averages.</p>
              </div>
              <div className={styles.chartWrapper}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
                    <XAxis dataKey="name" stroke="var(--text-tertiary)" tick={{fill: 'var(--text-secondary)', fontSize: 12}} axisLine={{stroke: 'var(--border-light)'}} tickLine={{stroke: 'transparent'}} />
                    <YAxis tickFormatter={(val) => formatMetric(val)} stroke="var(--text-tertiary)" tick={{fill: 'var(--text-secondary)', fontSize: 12}} axisLine={{stroke: 'var(--border-light)'}} tickLine={{stroke: 'transparent'}} />
                    <Tooltip 
                      formatter={(val: any) => [formatMetric(val), '']}
                      contentStyle={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-light)', borderRadius: '8px', boxShadow: 'var(--shadow-lg)' }}
                      itemStyle={{ fontWeight: 500 }}
                    />
                    <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '12px' }} iconType="circle" />
                    <Bar dataKey={p1.datasetName!} fill="var(--accent-primary)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey={p2.datasetName!} fill="var(--success)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {!isLoading && (!selectedProject1Id || !selectedProject2Id) && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIconContainer}>
            <GitCompare size={40} color="var(--accent-primary)" />
          </div>
          <h3>Select Datasets to Compare</h3>
          <p>Choose two parsed datasets from your project history to generate a side-by-side visual and statistical analysis.</p>
        </div>
      )}
    </div>
  );
}
