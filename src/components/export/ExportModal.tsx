import { useState } from 'react';
import { useExportStore, type ExportConfig } from '../../store/useExportStore';
import { useAuthStore } from '../../store/useAuthStore';
import { processExport } from '../../utils/export';
import { X, FileText, Download, Settings, Image, Table, Loader2, Printer, Code, Sparkles } from 'lucide-react';
import styles from './ExportModal.module.css';

export default function ExportModal() {
  const { isModalOpen, closeModal, activeContext, queueExport, updateExportStatus } = useExportStore();
  const { user } = useAuthStore();

  const [config, setConfig] = useState<ExportConfig>({
    format: 'PDF',
    sections: ['summary', 'data', 'charts'],
    quality: 'hd',
    branding: true,
    orientation: 'portrait',
    pageSize: 'a4'
  });

  const [isProcessing, setIsProcessing] = useState(false);

  if (!isModalOpen || !activeContext) return null;

  const handleExport = async () => {
    setIsProcessing(true);
    
    // 1. Queue it in history (Background job simulation for UI)
    const exportRecord = await queueExport(
      user!.id,
      activeContext.projectId || 'unknown',
      activeContext.projectName || 'Untitled',
      config
    );

    try {
      // 2. Perform export
      await processExport(config.format, {
        filename: `${activeContext.projectName || 'export'}-${Date.now()}`,
        projectName: activeContext.projectName || 'Untitled Project',
        userName: user?.name || 'User',
        branding: config.branding,
        sections: config.sections,
        orientation: config.orientation,
        pageSize: config.pageSize,
        data: activeContext.data,
        columns: activeContext.columns,
        stats: activeContext.stats,
        elementId: activeContext.elementId,
        chartElements: activeContext.chartElements || [],
        numberFormat: user?.numberFormat || 'international'
      });

      // 3. Mark as complete
      await updateExportStatus(exportRecord.id, 'completed');
      closeModal();
    } catch {
      await updateExportStatus(exportRecord.id, 'failed');
      alert('Export failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleSection = (section: string) => {
    setConfig(prev => ({
      ...prev,
      sections: prev.sections.includes(section)
        ? prev.sections.filter(s => s !== section)
        : [...prev.sections, section]
    }));
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2><Download size={20} /> Export Center</h2>
          <button className={styles.closeBtn} onClick={closeModal} aria-label="Close export center modal"><X size={20} /></button>
        </div>

        <div className={styles.content}>
          {/* Format Selection */}
          <div className={styles.section}>
            <h3>Format</h3>
            <div className={styles.optionsGrid}>
              {['PDF', 'Excel', 'CSV', 'JSON', 'PNG', 'JPEG', 'SVG', 'HTML', 'Print'].map(fmt => (
                <button
                  key={fmt}
                  className={`${styles.optionBtn} ${config.format === fmt ? styles.active : ''}`}
                  onClick={() => setConfig({...config, format: fmt as any})}
                >
                  {fmt === 'PDF' && <FileText size={16} />}
                  {(fmt === 'Excel' || fmt === 'CSV') && <Table size={16} />}
                  {(fmt === 'PNG' || fmt === 'JPEG') && <Image size={16} />}
                  {fmt === 'JSON' && <Settings size={16} />}
                  {fmt === 'SVG' && <Sparkles size={16} />}
                  {fmt === 'HTML' && <Code size={16} />}
                  {fmt === 'Print' && <Printer size={16} />}
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Configuration */}
          <div className={styles.section}>
            <h3>Configuration</h3>
            
            {config.format === 'PDF' && (
              <>
                <div className={styles.configRow}>
                  <label>Include Sections:</label>
                  <div className={styles.checkboxGroup}>
                    <label>
                      <input type="checkbox" checked={config.sections.includes('summary')} onChange={() => toggleSection('summary')} />
                      Executive Summary
                    </label>
                    <label>
                      <input type="checkbox" checked={config.sections.includes('charts')} onChange={() => toggleSection('charts')} />
                      Charts
                    </label>
                    <label>
                      <input type="checkbox" checked={config.sections.includes('data')} onChange={() => toggleSection('data')} />
                      Raw Data Sample
                    </label>
                  </div>
                </div>
                
                <div className={styles.configRow}>
                  <label>Page Size:</label>
                  <select value={config.pageSize} onChange={(e) => setConfig({...config, pageSize: e.target.value as any})}>
                    <option value="a4">A4</option>
                    <option value="letter">Letter</option>
                  </select>
                </div>
              </>
            )}

            {(config.format === 'PNG' || config.format === 'JPEG') && (
              <div className={styles.configRow}>
                <label>Quality:</label>
                <select value={config.quality} onChange={(e) => setConfig({...config, quality: e.target.value as any})}>
                  <option value="standard">Standard (HD)</option>
                  <option value="hd">High (2K)</option>
                  <option value="4k">Ultra (4K)</option>
                </select>
              </div>
            )}

            <div className={styles.configRow}>
              <label>
                <input type="checkbox" checked={config.branding} onChange={(e) => setConfig({...config, branding: e.target.checked})} />
                Include Aveniq Branding
              </label>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className="btn-secondary" onClick={closeModal} disabled={isProcessing}>Cancel</button>
          <button className="btn-primary" onClick={handleExport} disabled={isProcessing}>
            {isProcessing ? (
              <><Loader2 size={16} className="spin" /> Generating...</>
            ) : (
              <><Download size={16} /> Export {config.format}</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
