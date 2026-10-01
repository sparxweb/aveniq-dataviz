import { useEffect } from 'react';
import { useExportStore } from '../../store/useExportStore';
import { useAuthStore } from '../../store/useAuthStore';
import { FileText, Table, Image, Settings, Loader2, CheckCircle, XCircle } from 'lucide-react';
import styles from './ExportHistory.module.css';

export default function ExportHistory() {
  const { user } = useAuthStore();
  const { history, isLoadingHistory, loadHistory, deleteExport } = useExportStore();

  useEffect(() => {
    if (user) {
      loadHistory(user.id);
    }
  }, [user, loadHistory]);

  if (isLoadingHistory) {
    return <div className={styles.loading}><Loader2 className="spin" /> Loading history...</div>;
  }

  if (history.length === 0) {
    return (
      <div className={styles.empty}>
        No export history found.
      </div>
    );
  }

  const getIcon = (format: string) => {
    switch (format) {
      case 'PDF': return <FileText size={18} />;
      case 'Excel':
      case 'CSV': return <Table size={18} />;
      case 'PNG':
      case 'JPEG':
      case 'SVG': return <Image size={18} />;
      case 'JSON': return <Settings size={18} />;
      default: return <FileText size={18} />;
    }
  };

  return (
    <div className={styles.container}>
      <h3>Recent Exports</h3>
      <div className={styles.list}>
        {history.map(record => (
          <div key={record.id} className={styles.record}>
            <div className={styles.iconWrapper}>
              {getIcon(record.format)}
            </div>
            <div className={styles.details}>
              <h4>{record.projectName || 'Untitled'} - {record.format}</h4>
              <span className={styles.meta}>
                {new Date(record.createdAt).toLocaleString()}
              </span>
            </div>
            <div className={styles.status}>
              {record.status === 'processing' && <Loader2 size={16} className="spin" color="var(--primary)" />}
              {record.status === 'completed' && <CheckCircle size={16} color="var(--success)" />}
              {record.status === 'failed' && <XCircle size={16} color="var(--danger)" />}
            </div>
            <div className={styles.actions}>
              {record.status === 'completed' && record.downloadUrl && (
                <a href={record.downloadUrl} download className="btn-secondary btn-small">Download</a>
              )}
              <button className="btn-secondary btn-small" onClick={() => deleteExport(record.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
