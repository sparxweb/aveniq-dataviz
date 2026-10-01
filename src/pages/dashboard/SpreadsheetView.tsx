import { useState, useMemo } from 'react';
import type { ColumnMetadata } from '../../context/DataContext';
import { useData } from '../../hooks/useData';
import { useProjectStore } from '../../store/useProjectStore';
import { Search, ChevronLeft, ChevronRight, FileSpreadsheet, ArrowRight, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';
import styles from './SpreadsheetView.module.css';

export default function SpreadsheetView() {
  useSEO({
    title: 'Spreadsheet Grid | Aveniq DataViz',
    description: 'Inspect, sort, filter, and review tabular data in a high-performance grid.',
    noIndex: true,
  });

  const { fileName: contextFileName, parsedData: contextData, statistics: contextStats } = useData();
  const { activeProject, activeRawData } = useProjectStore();
  
  const parsedData = activeRawData || contextData;
  const statistics = activeProject?.statistics || contextStats;
  const fileName = activeProject?.datasetName || contextFileName || 'Dataset';

  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const rowsPerPage = 50;

  const filteredData = useMemo(() => {
    if (!parsedData) return [];
    let rows = [...parsedData];

    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      rows = rows.filter((row: Record<string, any>) =>
        Object.values(row).some((val) =>
          String(val ?? '').toLowerCase().includes(lowerSearch)
        )
      );
    }

    if (sortCol) {
      rows.sort((a: Record<string, any>, b: Record<string, any>) => {
        const valA = a[sortCol];
        const valB = b[sortCol];
        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortAsc ? valA - valB : valB - valA;
        }
        return sortAsc
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
    }

    return rows;
  }, [parsedData, searchTerm, sortCol, sortAsc]);

  if (!parsedData || !statistics) {
    return (
      <div className={styles.emptyState}>
        <FileSpreadsheet size={48} className={styles.emptyIcon} />
        <h2>No Data Available</h2>
        <p>Please upload a dataset first to inspect your data records.</p>
        <button onClick={() => navigate('/dashboard/upload')} className="btn-primary" style={{ marginTop: '1rem', padding: '0.5rem 1rem' }}>
          Go to Upload
        </button>
      </div>
    );
  }

  const totalPages = Math.ceil(filteredData.length / rowsPerPage) || 1;
  const currentData = filteredData.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setPage(0);
  };

  const handleSort = (colName: string) => {
    if (sortCol === colName) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(colName);
      setSortAsc(true);
    }
  };

  const handleExportCsv = () => {
    if (!parsedData || parsedData.length === 0) return;
    const headers = statistics.columns.map((c: ColumnMetadata) => c.name);
    const csvContent = [
      headers.join(','),
      ...parsedData.map((row: Record<string, any>) =>
        headers.map((h: string) => JSON.stringify(row[h] ?? '')).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${fileName.replace(/\.[^/.]+$/, '')}_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Data Viewer & Spreadsheet</h1>
          <p className={styles.subtitle}>
            {fileName} &bull; {statistics.rowCount.toLocaleString()} rows &bull; {statistics.columnCount} columns
          </p>
        </div>
        <div className={styles.actions}>
          <div className={styles.searchBox}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search in records..."
              value={searchTerm}
              onChange={handleSearch}
              className={styles.searchInput}
              aria-label="Search in records"
            />
          </div>
          <button className={styles.analyzeBtn} onClick={handleExportCsv} title="Export as CSV">
            <Download size={16} /> Export CSV
          </button>
          <button className={styles.analyzeBtn} onClick={() => navigate('/dashboard/analysis')}>
            Analytics Studio <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className={styles.tableContainer}>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                {statistics.columns.map((col: ColumnMetadata, idx: number) => (
                  <th
                    key={idx}
                    scope="col"
                    onClick={() => handleSort(col.name)}
                    style={{ cursor: 'pointer', userSelect: 'none' }}
                    title="Click to sort"
                    aria-sort={sortCol === col.name ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      <span>{col.name}</span>
                      <span className={styles.typeIndicator}>{col.type.charAt(0).toUpperCase()}</span>
                      {sortCol === col.name && (
                        <span style={{ fontSize: '10px' }}>{sortAsc ? '▲' : '▼'}</span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {currentData.map((row: Record<string, any>, rowIdx: number) => (
                <tr key={rowIdx}>
                  {statistics.columns.map((col: ColumnMetadata, colIdx: number) => (
                    <td key={colIdx} title={String(row[col.name] ?? '')}>
                      {row[col.name] !== null && row[col.name] !== undefined && row[col.name] !== '' ? (
                        String(row[col.name])
                      ) : (
                        <span style={{ color: 'var(--text-tertiary)' }}>--</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {currentData.length === 0 && (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              No matching records found.
            </div>
          )}
        </div>

        <div className={styles.pagination}>
          <div className={styles.pageInfo}>
            Showing {filteredData.length === 0 ? 0 : page * rowsPerPage + 1} to {Math.min((page + 1) * rowsPerPage, filteredData.length)} of {filteredData.length} entries
          </div>
          <div className={styles.pageControls}>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Page {page + 1} of {totalPages}
            </span>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
