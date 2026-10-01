import { useState, useEffect } from 'react';
import { UploadCloud, FileSpreadsheet, LayoutDashboard, Database, Activity, Download } from 'lucide-react';
import styles from './HeroPreview.module.css';

export default function HeroPreview() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((prev) => (prev + 1) % 3);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={styles.container}>
      {/* Cinematic Glare Effect */}
      <div className={styles.glare}></div>

      {/* Mock Browser Header */}
      <div className={styles.browserHeader}>
        <div className={styles.dots}>
          <div className={styles.dotRed}></div>
          <div className={styles.dotYellow}></div>
          <div className={styles.dotGreen}></div>
        </div>
        <div className={styles.urlBar}>
          <Activity size={14} color="var(--accent-primary)" />
          dataviz.aveniq.com/project/q3-analysis
        </div>
      </div>

      <div className={styles.bodyArea}>
        {/* Mock Sidebar */}
        <div className={styles.sidebar}>
          <div className={`${styles.sidebarIcon} ${step === 0 ? styles.sidebarIconActive : ''}`}>
            <UploadCloud size={20} />
          </div>
          <div className={`${styles.sidebarIcon} ${step === 1 ? styles.sidebarIconActive : ''}`}>
            <FileSpreadsheet size={20} />
          </div>
          <div className={`${styles.sidebarIcon} ${step === 2 ? styles.sidebarIconActive : ''}`}>
            <LayoutDashboard size={20} />
          </div>
        </div>

        {/* Content Area */}
        <div className={styles.contentArea}>
          {/* Step 0: Upload */}
          <div className={`${styles.stepPane} ${step === 0 ? styles.stepPaneActive : ''}`}>
            <div className={styles.uploadCenter}>
              <div className={styles.uploadBox}>
                <div className={styles.bouncingCloud}>
                  <UploadCloud size={48} />
                </div>
                <div style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '0.5rem', fontWeight: 600 }}>
                  Drop dataset here
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
                  Q3_Financials_Final.csv (4.2 MB)
                </p>
                <div className={styles.progressBar} />
                <div style={{ position: 'absolute', bottom: '16px', fontSize: '12px', color: 'var(--accent-primary)', fontWeight: 600 }}>
                  Analyzing structure...
                </div>
              </div>
            </div>
          </div>

          {/* Step 1: Schema / Table Preview */}
          <div className={`${styles.stepPane} ${step === 1 ? styles.stepPaneActive : ''}`}>
            <div className={styles.schemaHeader}>
              <div style={{ color: 'var(--text-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.15rem' }}>
                <Database size={18} color="var(--accent-primary)" /> Schema Detected
              </div>
              <div style={{ background: 'rgba(52, 211, 153, 0.1)', color: 'var(--success)', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 600 }}>
                1,245 Rows Validated
              </div>
            </div>
            
            <div className={styles.tableCard}>
              <table className={styles.previewTable}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Revenue</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} style={{ color: 'var(--text-primary)' }}>
                      <td>2023-09-{10 + i}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{['Enterprise', 'SMB', 'Consumer', 'Enterprise', 'SMB'][i - 1]}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>${(1245.5 * i).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      <td>
                        <span style={{ background: 'rgba(52, 211, 153, 0.1)', color: 'var(--success)', padding: '2px 8px', borderRadius: '4px', fontSize: '11px' }}>
                          Clean
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Step 2: Executive Summary Dashboard */}
          <div className={`${styles.stepPane} ${step === 2 ? styles.stepPaneActive : ''}`}>
            <div className={styles.summaryHeader}>
              <div style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '1.15rem' }}>Executive Summary</div>
              <button className={styles.exportBtn} aria-label="Export Report (Mockup)">
                <Download size={14} /> Export Report
              </button>
            </div>
            
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Total Revenue</div>
                <div style={{ fontSize: '28px', fontWeight: 'bold', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>$124,500</div>
                <div style={{ fontSize: '13px', color: 'var(--success)', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  ↑ 14.5% vs last month
                </div>
              </div>
              
              <div className={styles.kpiCard}>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Active Users</div>
                <div style={{ fontSize: '28px', fontWeight: 'bold', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>12,842</div>
                <div style={{ fontSize: '13px', color: 'var(--success)', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  ↑ 8.2% vs last month
                </div>
              </div>
            </div>

            <div className={styles.chartsRow}>
              <div className={styles.chartCardLine}>
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'flex-end' }}>
                  <svg viewBox="0 0 400 140" width="100%" height="100%" preserveAspectRatio="none" style={{ overflow: 'visible' }}>
                    <defs>
                      <linearGradient id="colorValPreview" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 0,100 C 60,90 100,105 150,55 C 200,20 260,35 320,15 C 360,5 380,25 400,10 L 400,140 L 0,140 Z"
                      fill="url(#colorValPreview)"
                    />
                    <path
                      d="M 0,100 C 60,90 100,105 150,55 C 200,20 260,35 320,15 C 360,5 380,25 400,10"
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="3"
                    />
                  </svg>
                </div>
              </div>
              
              <div className={styles.chartCardBar}>
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                  <svg viewBox="0 0 200 140" width="100%" height="100%">
                    <rect x="20" y="50" width="28" height="90" rx="4" fill="var(--success)" opacity="0.9" />
                    <rect x="65" y="75" width="28" height="65" rx="4" fill="var(--success)" opacity="0.9" />
                    <rect x="110" y="25" width="28" height="115" rx="4" fill="var(--success)" opacity="0.9" />
                    <rect x="155" y="10" width="28" height="130" rx="4" fill="var(--success)" opacity="0.9" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
