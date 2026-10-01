import { CheckCircle2, AlertTriangle, ShieldCheck, X, ArrowRight } from 'lucide-react';
import type { PreprocessingReport } from '../../utils/analyzer';
import styles from './PreprocessingReportModal.module.css';

interface Props {
  isOpen?: boolean;
  onClose: () => void;
  report: PreprocessingReport | null;
  onProceed?: () => void;
}

export default function PreprocessingReportModal({ isOpen = true, onClose, report, onProceed }: Props) {
  if (!isOpen || !report) return null;

  const { fileMetadata, qualityScore, qualityRating, detectedIssues, optimizationsApplied } = report;

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <ShieldCheck size={24} color="#10b981" />
            <h3>Data Ingestion & Preprocessing Audit</h3>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close Preprocessing Modal">
            <X size={20} />
          </button>
        </div>

        <div className={styles.body}>
          {/* Quality Score Banner */}
          <div className={styles.scoreBanner}>
            <div className={styles.scoreLeft}>
              <div className={styles.scoreNumber}>{qualityScore}%</div>
              <div className={styles.scoreMeta}>
                <h4>Data Quality Rating: {qualityRating}</h4>
                <p>Vectorized schema inspection and hygiene rules applied successfully.</p>
              </div>
            </div>
            <ShieldCheck size={40} color="#10b981" />
          </div>

          {/* Metadata Cards */}
          <div className={styles.metaGrid}>
            <div className={styles.metaCard}>
              <div className={styles.metaCardLabel}>Filename</div>
              <div className={styles.metaCardValue} style={{ fontSize: '0.9rem', wordBreak: 'break-all' }}>
                {fileMetadata.filename}
              </div>
            </div>
            <div className={styles.metaCard}>
              <div className={styles.metaCardLabel}>Total Observations</div>
              <div className={styles.metaCardValue}>{fileMetadata.rowCount.toLocaleString()}</div>
            </div>
            <div className={styles.metaCard}>
              <div className={styles.metaCardLabel}>Total Dimensions</div>
              <div className={styles.metaCardValue}>{fileMetadata.columnCount}</div>
            </div>
            <div className={styles.metaCard}>
              <div className={styles.metaCardLabel}>Encoding / Format</div>
              <div className={styles.metaCardValue}>{fileMetadata.encoding.toUpperCase()}</div>
            </div>
          </div>

          {/* Detected Issues */}
          <div>
            <div className={styles.sectionTitle}>
              <AlertTriangle size={18} color="#f59e0b" />
              Detected Data Volatility & Schema Notes ({detectedIssues.length})
            </div>
            {detectedIssues.length === 0 ? (
              <div className={styles.cleanItem}>
                <CheckCircle2 size={18} />
                No schema anomalies, duplicate headers, or missing cells detected in this file.
              </div>
            ) : (
              <div className={styles.issuesList}>
                {detectedIssues.map((issue, idx) => (
                  <div key={idx} className={styles.issueItem}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{issue}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Optimizations Applied */}
          <div>
            <div className={styles.sectionTitle}>
              <CheckCircle2 size={18} color="#10b981" />
              Automated Pipeline Sanitizations
            </div>
            <div className={styles.issuesList}>
              {optimizationsApplied.map((opt, idx) => (
                <div key={idx} className={styles.cleanItem}>
                  <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                  <span>{opt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.proceedBtn} onClick={onProceed || onClose}>
            {onProceed ? <>Launch Analytics Studio <ArrowRight size={16} /></> : 'Close Audit Report'}
          </button>
        </div>
      </div>
    </div>
  );
}
