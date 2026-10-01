import { useState, useRef } from 'react';
import { 
  UploadCloud, FileType, CheckCircle, AlertCircle, Database, BarChart, Server, 
  Lock, Shield, FileSpreadsheet, FileJson, ArrowRight, Activity, Percent, Eye, Hash, Calendar, Type, ShieldCheck, X,
  Layers
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../../hooks/useData';
import { useProjectStore } from '../../store/useProjectStore';
import { useAuthStore } from '../../store/useAuthStore';
import { analyzeData, getExcelSheetNames } from '../../utils/analyzer';
import PreprocessingReportModal from '../../components/upload/PreprocessingReportModal';
import CreativeLoader from '../../components/CreativeLoader';
import { useSEO } from '../../hooks/useSEO';
import styles from './UploadData.module.css';

export default function UploadData() {
  useSEO({
    title: 'Upload Dataset | Aveniq DataViz',
    description: 'Ingest CSV, XLSX, XLS, and JSON datasets with automatic schema detection, validation, and profiling.',
    noIndex: true,
  });

  const [dragActive, setDragActive] = useState(false);
  const [uploadState, setUploadState] = useState<'idle' | 'uploading' | 'processing' | 'profile' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedSheets, setDetectedSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<{title: string, desc: string}[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const navigate = useNavigate();
  
  const { setDataset } = useData();
  const { createProject, saveProjectData, setActiveProject } = useProjectStore();
  const user = useAuthStore(state => state.user);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleSelectFile = async (file: File) => {
    const validExtensions = ['.csv', '.xlsx', '.xls', '.tsv', '.json'];
    const fileName = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValid) {
      setErrorMessage('Please upload a valid CSV or Excel file (.csv, .xlsx, .xls). Folders and unsupported formats are not accepted.');
      setUploadState('error');
      return;
    }

    setSelectedFile(file);
    setErrorMessage('');
    setUploadState('uploading');

    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      try {
        const sheets = await getExcelSheetNames(file);
        setDetectedSheets(sheets);
        setSelectedSheet(sheets[0] || '');
      } catch (sheetErr) {
        console.warn('Sheet detection note:', sheetErr);
        setDetectedSheets([]);
        setSelectedSheet('');
      }
    } else {
      setDetectedSheets([]);
      setSelectedSheet('');
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await handleSelectFile(file);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      await handleSelectFile(file);
    }
  };

  const cancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setSelectedFile(null);
    setDetectedSheets([]);
    setSelectedSheet('');
    setUploadState('idle');
    setErrorMessage('');
    setCreatedProjectId(null);
    setCompletedSteps([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCancelAnalysis = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setUploadState('uploading');
    setCompletedSteps([]);
  };


  const processFile = async () => {
    if (!selectedFile) return;
    
    const controller = new AbortController();
    abortControllerRef.current = controller;
    
    try {
      setUploadState('processing');
      const sheetNotice = selectedSheet ? ` (Sheet: ${selectedSheet})` : '';
      setCompletedSteps([{ title: 'Dataset Parsing', desc: `Reading ${selectedFile.name}${sheetNotice} and detecting schema...` }]);
      
      const result: any = await analyzeData(
        selectedFile, 
        (step, message) => {
          setCompletedSteps(prev => {
            if (prev.length === 0 || prev[prev.length-1].title !== step) {
              return [...prev, { title: step, desc: message }];
            }
            return prev;
          });
        },
        controller.signal,
        { sheetName: selectedSheet }
      );
      
      setAnalysisResult(result);
      const data = result.data || [];
      
      setCompletedSteps(prev => [...prev, { title: 'Saving to Workspace', desc: 'Persisting processed data to your encrypted local project store.' }]);
      
      if (user) {
        const projectName = selectedSheet 
          ? `${selectedFile.name.split('.')[0]} - ${selectedSheet}` 
          : (selectedFile.name.split('.')[0] || 'New Project');
        const project = await createProject(user.id, projectName);
        await saveProjectData(
          project.id, 
          data, 
          result, 
          result.insights, 
          selectedFile.name, 
          selectedFile.size
        );
        setCreatedProjectId(project.id);
      }
      
      setDataset(selectedFile, data, result);
      setUploadState('profile');
      
    } catch (err: any) {
      if (err.name === 'AbortError' || err.message?.includes('cancelled')) {
        setUploadState('uploading');
        setCompletedSteps([]);
        return;
      }
      console.error(err);
      setErrorMessage(err.message || 'Failed to process dataset.');
      setUploadState('error');
    } finally {
      abortControllerRef.current = null;
    }
  };

  const proceedToDashboard = async () => {
    if (selectedFile && analysisResult) {
      if (createdProjectId) {
        await setActiveProject(createdProjectId);
      }
      setDataset(selectedFile, analysisResult.data, analysisResult);
      navigate('/dashboard/analysis');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getColumnIcon = (type: string) => {
    switch(type) {
      case 'number': return <Hash size={20} />;
      case 'date': return <Calendar size={20} />;
      case 'string': return <Type size={20} />;
      default: return <FileSpreadsheet size={20} />;
    }
  };

  const loadSampleData = () => {
    const sampleCsv = `Date,Region,Product,Sales,Profit,Discount\n2023-01-01,North,Widget A,1500,200,0.05\n2023-01-02,South,Widget B,2000,300,0\n2023-01-03,East,Widget C,1800,250,0.1\n2023-01-04,West,Widget A,2200,400,0.05\n2023-01-05,North,Widget B,1600,150,0\n2023-01-06,South,Widget C,2100,350,0.15`;
    const blob = new Blob([sampleCsv], { type: 'text/csv' });
    const file = new File([blob], 'sample_sales_data.csv', { type: 'text/csv' });
    handleSelectFile(file);
  };

  return (
    <div className={styles.uploadContainer}>
      <div className={styles.header}>
        <div className={styles.titleWrapper}>
          <h1 className={styles.title}>Data Ingestion &amp; Engineering</h1>
          <span className={styles.badge}>Stage 1 &bull; Enterprise Pipeline</span>
        </div>
        <p className={styles.subtitle}>
          Upload CSV or Excel spreadsheets for high-throughput vectorized data quality scoring, statistical profiling, and automated business intelligence.
        </p>
      </div>

      {errorMessage && (
        <div className={styles.errorBanner}>
          <AlertCircle size={20} />
          <span>{errorMessage}</span>
          <button onClick={() => setErrorMessage('')} className={styles.closeErrorBtn} aria-label="Close error message"><X size={16} /></button>
        </div>
      )}

      {uploadState === 'idle' && (
        <>
          <div className={styles.welcomeSection}>
            <div className={styles.workflowCard}>
              <h3 className={styles.workflowTitle}>How it works</h3>
              <div className={styles.workflowSteps}>
                <div className={`${styles.step} ${styles.active}`}>
                  <div className={styles.stepIcon}><UploadCloud size={24} /></div>
                  <span className={styles.stepTitle}>1. Upload &amp; Parse</span>
                </div>
                <div className={styles.step}>
                  <div className={styles.stepIcon}><Activity size={24} /></div>
                  <span className={styles.stepTitle}>2. Intelligent Profiling</span>
                </div>
                <div className={styles.step}>
                  <div className={styles.stepIcon}><BarChart size={24} /></div>
                  <span className={styles.stepTitle}>3. Visual Exploration</span>
                </div>
              </div>
            </div>

            <div className={styles.infoCard}>
              <h3>Supported Formats</h3>
              <div className={styles.formatList}>
                <div className={styles.formatBadge}><FileType size={16} /> CSV / TSV</div>
                <div className={styles.formatBadge}><FileSpreadsheet size={16} /> XLSX / XLS</div>
                <div className={styles.formatBadge}><FileJson size={16} /> JSON</div>
              </div>
              <button className={styles.sampleDataBtn} onClick={loadSampleData}>
                <Database size={16} /> Load Sample Dataset
              </button>
            </div>
          </div>

          <div 
            className={`${styles.dropZone} ${dragActive ? styles.dropZoneActive : ''}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            {/* Single input for CSV / Excel files only */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,.tsv,.json"
              onChange={handleFileInputChange}
              style={{ display: 'none' }}
              aria-label="Upload dataset file"
            />
            
            <div className={styles.uploadIcon}>
              <UploadCloud size={36} />
            </div>
            
            <h3 className={styles.dropTitle}>Drag &amp; Drop CSV or Excel file here</h3>
            <p className={styles.dropDesc}>Upload .csv, .xlsx, or .xls spreadsheets from your computer for instant analysis</p>
            
            <div className={styles.uploadActionsGroup}>
              <button 
                type="button" 
                className={styles.fileBrowseBtn}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileSpreadsheet size={18} /> Choose CSV or Excel File
              </button>
            </div>

            <p className={styles.dropDesc} style={{ fontSize: '0.8125rem', marginTop: '12px' }}>
              Maximum file size: 50MB &bull; Instant client-side memory parsing &amp; AES-256 local isolation
            </p>
          </div>
        </>
      )}

      {uploadState === 'uploading' && selectedFile && (
        <div className={styles.fileQueue}>
          <div className={styles.queueHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h3 className={styles.queueTitle}>Dataset Ready for Ingestion</h3>
            </div>
            <button className={styles.cancelBtn} onClick={cancelUpload}>Change File</button>
          </div>

          <div className={styles.queueItem}>
            <div className={styles.fileTypeIcon}>
              {selectedFile.name.endsWith('json') ? <FileJson size={24} /> : <FileSpreadsheet size={24} />}
            </div>
            <div className={styles.fileDetails}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h4 className={styles.fileName}>{selectedFile.name}</h4>
                <span className={styles.badge} style={{ fontSize: '0.7rem', padding: '2px 8px' }}>Active Dataset</span>
              </div>
              
              <div className={styles.fileMeta}>
                <span className={styles.metaItem}><Database size={14} /> {formatSize(selectedFile.size)}</span>
                <span className={styles.metaItem}><CheckCircle size={14} color="var(--success)" /> Validated format</span>
              </div>

              {/* Multi-Sheet Selector for Excel Files */}
              {detectedSheets.length > 1 && (
                <div className={styles.sheetSelector}>
                  <Layers size={16} color="var(--accent-primary)" />
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Select Sheet ({detectedSheets.length} available):
                  </span>
                  <select 
                    value={selectedSheet} 
                    onChange={(e) => setSelectedSheet(e.target.value)}
                    className={styles.sheetSelectInput}
                    aria-label="Select Excel Sheet"
                  >
                    {detectedSheets.map((sheet) => (
                      <option key={sheet} value={sheet}>
                        {sheet}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className={styles.queueActions}>
              <button className={styles.processBtn} onClick={processFile}>
                Process Dataset <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {uploadState === 'processing' && (
        <div className={styles.pipelineUI}>
          {/* Creative High-Tech Animated Data Loader */}
          <CreativeLoader 
            title="Vectorized Analytical Engine"
            subtitle={completedSteps[completedSteps.length - 1]?.desc || "Vectorizing dataset and computing multi-dimensional statistical models..."}
          />
          
          <div className={styles.stepper} style={{ marginTop: '24px' }}>
            {completedSteps.map((step, idx) => (
              <div key={idx} className={`${styles.stepItem} ${idx < completedSteps.length - 1 ? styles.completed : styles.active}`}>
                <div className={styles.stepIndicator}>
                  {idx < completedSteps.length - 1 ? <CheckCircle size={18} /> : <div className={styles.spinnerSmall}><Activity size={18}/></div>}
                </div>
                <div className={styles.stepContent}>
                  <h4>{step.title}</h4>
                  <p>{step.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'center' }}>
            <button 
              className={styles.cancelBtn} 
              onClick={handleCancelAnalysis}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '10px 20px', borderRadius: '8px' }}
            >
              <X size={16} /> Cancel Analysis
            </button>
          </div>
        </div>
      )}

      {uploadState === 'profile' && analysisResult && (
        <div className={styles.profileView}>
          <div className={styles.profileHeader}>
            <div className={styles.profileHeaderLeft}>
              <h2>Data Executive Summary</h2>
              <p>{selectedFile?.name}</p>
            </div>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              {analysisResult.preprocessingReport && (
                <button 
                  className={styles.sampleDataBtn} 
                  onClick={() => setShowReportModal(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '8px' }}
                >
                  <ShieldCheck size={18} /> Preprocessing Report
                </button>
              )}
              <button className={styles.proceedBtn} onClick={proceedToDashboard}>
                Open Workspace <ArrowRight size={18} />
              </button>
            </div>
          </div>

          <div className={styles.summaryCards}>
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
                <Database size={24} />
              </div>
              <div>
                <h3 className={styles.statValue}>{analysisResult.rowCount.toLocaleString()}</h3>
                <p className={styles.statLabel}>Total Rows Validated</p>
              </div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ background: 'rgba(99, 102, 241, 0.1)', color: '#6366f1' }}>
                <BarChart size={24} />
              </div>
              <div>
                <h3 className={styles.statValue}>{analysisResult.columnCount}</h3>
                <p className={styles.statLabel}>Total Columns Detected</p>
              </div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                <Percent size={24} />
              </div>
              <div>
                <h3 className={styles.statValue}>
                  {Math.round(100 - (analysisResult.columns.reduce((acc: number, col: any) => acc + col.missingValues, 0) / (analysisResult.rowCount * analysisResult.columnCount)) * 100)}%
                </h3>
                <p className={styles.statLabel}>Overall Data Completeness</p>
              </div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statIconWrapper} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}>
                <Eye size={24} />
              </div>
              <div>
                <h3 className={styles.statValue}>{analysisResult.insights.length}</h3>
                <p className={styles.statLabel}>Key Insights Found</p>
              </div>
            </div>
          </div>

          <div className={styles.dataDictionary}>
            <h3>Detected Schema & Column Types</h3>
            <div className={styles.columnGrid}>
              {analysisResult.columns.map((col: any, idx: number) => (
                <div key={idx} className={styles.columnCard}>
                  <div className={styles.columnTypeIcon}>
                    {getColumnIcon(col.type)}
                  </div>
                  <div className={styles.columnInfo}>
                    <h4 className={styles.columnName} title={col.name}>{col.name}</h4>
                    <p className={styles.columnStats}>
                      <span>{col.type.charAt(0).toUpperCase() + col.type.slice(1)}</span>
                      {col.missingValues > 0 && <span style={{color: 'var(--warning)'}}>{col.missingValues} nulls</span>}
                      {col.uniqueValues !== undefined && <span>{col.uniqueValues} unique</span>}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {uploadState === 'error' && (
        <div className={styles.fileQueue} style={{textAlign: 'center', padding: '48px'}}>
          <AlertCircle size={48} color="var(--error)" style={{marginBottom: '16px'}} />
          <h3 style={{fontSize: '1.5rem', marginBottom: '8px', color: 'var(--text-primary)'}}>Ingestion Failed</h3>
          <p style={{color: 'var(--text-secondary)', marginBottom: '24px'}}>{errorMessage}</p>
          <button className={styles.browseButton} onClick={cancelUpload}>Try Again</button>
        </div>
      )}

      <footer className={styles.securityFooter}>
        <div className={styles.securityBadge}>
          <Lock size={16} /> End-to-end Local Processing
        </div>
        <div className={styles.securityBadge}>
          <Shield size={16} /> IndexedDB Encryption Active
        </div>
        <div className={styles.securityBadge}>
          <Server size={16} /> Dedicated Web Worker Thread
        </div>
      </footer>

      {showReportModal && analysisResult?.preprocessingReport && (
        <PreprocessingReportModal 
          report={analysisResult.preprocessingReport}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
