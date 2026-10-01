import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderOpen,
  UploadCloud,
  Search,
  Trash2,
  RotateCcw,
  Archive,
  Download,
  Play,
  Edit2,
  Clock,
  History,
  HardDrive,
  CheckCircle,
  AlertCircle,
  X,
  Layers
} from 'lucide-react';
import styles from './MyProjects.module.css';
import { useAuthStore } from '../../store/useAuthStore';
import { useProjectStore, type RecycleBinProject } from '../../store/useProjectStore';
import {
  fetchProjectVersionsApi,
  createProjectVersionApi,
  restoreProjectVersionApi,
  API_URL
} from '../../services/api';
import { useSEO } from '../../hooks/useSEO';

export default function MyProjects() {
  useSEO({
    title: 'My Projects | Aveniq DataViz',
    description: 'Manage saved datasets, analytics workflows, and visualization projects.',
    noIndex: true,
  });

  const user = useAuthStore((state) => state.user);
  const {
    projects,
    recycleBinProjects,
    loadProjects,
    loadRecycleBin,
    setActiveProject,
    updateProjectConfig,
    deleteProject,
    restoreProject,
    permanentDeleteProject,
    emptyRecycleBin,
    archiveProject,
  } = useProjectStore();

  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'active' | 'all' | 'archived' | 'trash'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'name' | 'size'>('updated');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Rename Modal State
  const [renamingProject, setRenamingProject] = useState<{ id: string; name: string } | null>(null);
  const [newProjectName, setNewProjectName] = useState('');

  // Version History Modal State
  const [versionModalProject, setVersionModalProject] = useState<{ id: string; name: string } | null>(null);
  const [projectVersions, setProjectVersions] = useState<any[]>([]);
  const [isLoadingVersions, setIsLoadingVersions] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadProjects(user.id);
      loadRecycleBin();
    }
  }, [user?.id, loadProjects, loadRecycleBin]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleOpenProject = async (projectId: string) => {
    await setActiveProject(projectId);
    navigate('/dashboard/analysis');
  };

  const handleDownloadDataset = (projectId: string) => {
    const token = localStorage.getItem('auth_token');
    const downloadUrl = `${API_URL}/projects/${projectId}/datasets/active/download`;
    // Trigger download via direct window opening with token header or fallback
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.setAttribute('download', 'dataset');
    // Using fetch with auth for file download
    fetch(downloadUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('File download unavailable');
        return res.blob();
      })
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dataset_${projectId.slice(0, 8)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast('Dataset download started.');
      })
      .catch((err) => {
        showToast(err.message || 'Dataset download failed.', 'error');
      });
  };

  const handleRetryAnalysis = async (projectId: string) => {
    const token = localStorage.getItem('auth_token');
    try {
      showToast('Re-running analytical pipeline...');
      const res = await fetch(`${API_URL}/projects/${projectId}/datasets/active/retry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Analysis retry failed.');
      showToast('Analytical pipeline recomputed successfully!');
      if (user?.id) loadProjects(user.id);
    } catch (err: any) {
      showToast(err.message || 'Analysis retry failed.', 'error');
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingProject || !newProjectName.trim()) return;
    await updateProjectConfig(renamingProject.id, { name: newProjectName.trim() });
    showToast(`Project renamed to '${newProjectName.trim()}'.`);
    setRenamingProject(null);
    setNewProjectName('');
  };

  const handleOpenVersions = async (project: { id: string; name: string }) => {
    setVersionModalProject(project);
    setIsLoadingVersions(true);
    try {
      const data = await fetchProjectVersionsApi(project.id);
      setProjectVersions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load versions:', err);
    } finally {
      setIsLoadingVersions(false);
    }
  };

  const handleCreateSnapshot = async () => {
    if (!versionModalProject) return;
    try {
      await createProjectVersionApi(versionModalProject.id, `Snapshot ${new Date().toLocaleTimeString()}`);
      showToast('Project version snapshot created.');
      const data = await fetchProjectVersionsApi(versionModalProject.id);
      setProjectVersions(Array.isArray(data) ? data : []);
    } catch {
      showToast('Failed to create snapshot.', 'error');
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!versionModalProject) return;
    try {
      await restoreProjectVersionApi(versionModalProject.id, versionId);
      showToast('Project rolled back to selected version!');
      setVersionModalProject(null);
      if (user?.id) loadProjects(user.id);
    } catch {
      showToast('Failed to restore version.', 'error');
    }
  };

  // Filter & Sort Logic
  const filteredProjects = useMemo(() => {
    if (activeTab === 'trash') {
      return recycleBinProjects.filter((p) =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    let list = projects;
    if (activeTab === 'active') {
      list = list.filter((p) => !p.archived);
    } else if (activeTab === 'archived') {
      list = list.filter((p) => p.archived);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.datasetName && p.datasetName.toLowerCase().includes(q))
      );
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'created') return b.createdAt - a.createdAt;
      if (sortBy === 'size') return (b.datasetSize || 0) - (a.datasetSize || 0);
      return b.updatedAt - a.updatedAt;
    });
  }, [projects, recycleBinProjects, activeTab, searchQuery, sortBy]);

  const totalStorageBytes = useMemo(() => {
    return projects.reduce((acc, p) => acc + (p.datasetSize || 0), 0);
  }, [projects]);

  const formatSize = (bytes: number = 0) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className={styles.container}>
      {/* Toast Notification */}
      {notification && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 9999,
            padding: '12px 20px',
            borderRadius: '8px',
            background: notification.type === 'success' ? '#10b981' : '#ef4444',
            color: '#fff',
            fontWeight: 600,
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
          }}
        >
          {notification.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {notification.message}
        </div>
      )}

      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleArea}>
          <h1>
            <Layers size={28} className={styles.titleIcon} />
            My Projects
          </h1>
          <p className={styles.subtitle}>
            Manage your persistent analytical workspaces, version snapshots, and data recovery lifecycle.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={() => navigate('/dashboard/upload')} className={styles.primaryBtn}>
            <UploadCloud size={16} /> New Upload
          </button>
        </div>
      </div>

      {/* Stats Bar */}
      <div className={styles.statsBar}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statIconProjects}`}>
            <FolderOpen size={20} />
          </div>
          <div>
            <div className={styles.statValue}>{projects.length}</div>
            <div className={styles.statLabel}>Total Projects</div>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statIconActive}`}>
            <CheckCircle size={20} />
          </div>
          <div>
            <div className={styles.statValue}>{projects.filter((p) => !p.archived).length}</div>
            <div className={styles.statLabel}>Active Workspaces</div>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statIconStorage}`}>
            <HardDrive size={20} />
          </div>
          <div>
            <div className={styles.statValue}>{formatSize(totalStorageBytes)}</div>
            <div className={styles.statLabel}>Encrypted Storage</div>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statIconTrash}`}>
            <Trash2 size={20} />
          </div>
          <div>
            <div className={styles.statValue}>{recycleBinProjects.length}</div>
            <div className={styles.statLabel}>Recycle Bin (30-Day Retention)</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className={styles.filterBar}>
        <div className={styles.tabs}>
          <button
            className={`${styles.tabBtn} ${activeTab === 'active' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('active')}
          >
            Active <span className={styles.tabCount}>{projects.filter((p) => !p.archived).length}</span>
          </button>
          <button
            className={`${styles.tabBtn} ${activeTab === 'all' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('all')}
          >
            All <span className={styles.tabCount}>{projects.length}</span>
          </button>
          <button
            className={`${styles.tabBtn} ${activeTab === 'archived' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('archived')}
          >
            Archived <span className={styles.tabCount}>{projects.filter((p) => p.archived).length}</span>
          </button>
          <button
            className={`${styles.tabBtn} ${activeTab === 'trash' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('trash')}
          >
            <Trash2 size={14} /> Recycle Bin{' '}
            <span className={styles.tabCount}>{recycleBinProjects.length}</span>
          </button>
        </div>

        <div className={styles.searchSortGroup}>
          <div className={styles.searchBox}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          {activeTab !== 'trash' && (
            <select
              className={styles.sortSelect}
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
            >
              <option value="updated">Recently Modified</option>
              <option value="created">Created Date</option>
              <option value="name">Alphabetical</option>
              <option value="size">Dataset Size</option>
            </select>
          )}
          {activeTab === 'trash' && recycleBinProjects.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm('Permanently purge all projects in the Recycle Bin? This cannot be undone.')) {
                  emptyRecycleBin();
                  showToast('Recycle Bin emptied.');
                }
              }}
              className={styles.dangerBtn}
            >
              Empty Bin
            </button>
          )}
        </div>
      </div>

      {/* Projects Grid / Recycle Bin View */}
      {filteredProjects.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            {activeTab === 'trash' ? <Trash2 size={32} /> : <FolderOpen size={32} />}
          </div>
          <h3>{activeTab === 'trash' ? 'Recycle Bin is empty' : 'No projects found'}</h3>
          <p>
            {activeTab === 'trash'
              ? 'Soft-deleted projects are kept for 30 days before permanent purging.'
              : searchQuery
              ? 'No projects match your search query.'
              : 'Upload a dataset to create your first analytical workspace.'}
          </p>
          {activeTab !== 'trash' && !searchQuery && (
            <button onClick={() => navigate('/dashboard/upload')} className={styles.primaryBtn}>
              <UploadCloud size={16} /> Upload First Dataset
            </button>
          )}
        </div>
      ) : activeTab === 'trash' ? (
        /* Recycle Bin List */
        <div className={styles.grid}>
          {(filteredProjects as RecycleBinProject[]).map((proj) => (
            <div key={proj.id} className={styles.card} style={{ borderColor: 'rgba(220, 38, 38, 0.25)' }}>
              <div className={styles.cardHeader}>
                <div className={styles.cardTitleWrapper}>
                  <div className={styles.cardFolderIcon} style={{ background: 'var(--error-light, rgba(220, 38, 38, 0.08))', color: 'var(--error, #dc2626)' }}>
                    <Trash2 size={16} />
                  </div>
                  <h3 className={styles.cardTitle} title={proj.name}>{proj.name}</h3>
                </div>
                <span className={`${styles.badge} ${styles.badgeTrash}`}>In Bin</span>
              </div>
              <div className={styles.cardMetaGrid}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Dataset</span>
                  <span className={styles.metaValue} title={proj.dataset_name || 'N/A'}>
                    {proj.dataset_name || 'N/A'}
                  </span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Size</span>
                  <span className={styles.metaValue}>{formatSize(proj.dataset_size || proj.storage_usage)}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Retention Left</span>
                  <span className={styles.metaValue} style={{ color: 'var(--error, #dc2626)' }}>
                    {proj.days_remaining} Days
                  </span>
                </div>
              </div>
              <div className={styles.cardActions}>
                <button onClick={() => restoreProject(proj.id)} className={styles.openBtn}>
                  <RotateCcw size={14} /> Restore
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Permanently delete '${proj.name}'? All files will be purged.`)) {
                      permanentDeleteProject(proj.id);
                    }
                  }}
                  className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                  title="Delete Permanently"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Active / Standard Projects List */
        <div className={styles.grid}>
          {filteredProjects.map((proj: any) => {
            const rowCount = proj.statistics?.rowCount || 0;
            const colCount = proj.statistics?.columnCount || 0;
            const qualityScore = proj.statistics?.dataQualityScore;

            return (
              <div key={proj.id} className={styles.card}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardTitleWrapper}>
                    <div className={styles.cardFolderIcon}>
                      <FolderOpen size={16} />
                    </div>
                    <h3
                      className={styles.cardTitle}
                      onClick={() => handleOpenProject(proj.id)}
                      title={proj.name}
                    >
                      {proj.name}
                    </h3>
                  </div>
                  <div className={styles.badgeGroup}>
                    {proj.archived ? (
                      <span className={`${styles.badge} ${styles.badgeArchived}`}>Archived</span>
                    ) : (
                      <span className={`${styles.badge} ${styles.badgeActive}`}>Active</span>
                    )}
                    {qualityScore !== undefined && (
                      <span className={`${styles.badge} ${styles.badgeQuality}`}>
                        Score: {qualityScore}%
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.cardMetaGrid}>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>Dataset</span>
                    <span className={styles.metaValue} title={proj.datasetName}>
                      {proj.datasetName || 'No Dataset'}
                    </span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>Dimensions</span>
                    <span className={styles.metaValue}>
                      {rowCount > 0 ? `${rowCount.toLocaleString()} × ${colCount}` : '0 × 0'}
                    </span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>Storage Size</span>
                    <span className={styles.metaValue}>{formatSize(proj.datasetSize)}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>Modified</span>
                    <span className={styles.metaValue}>
                      {new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(new Date(proj.updatedAt))}
                    </span>
                  </div>
                </div>

                <div className={styles.cardActions}>
                  <button onClick={() => handleOpenProject(proj.id)} className={styles.openBtn}>
                    <Play size={14} /> Open
                  </button>

                  <div className={styles.iconBtnGroup}>
                    {proj.datasetName && (
                      <button
                        onClick={() => handleDownloadDataset(proj.id)}
                        className={styles.iconBtn}
                        title="Download Raw Dataset"
                      >
                        <Download size={16} />
                      </button>
                    )}
                    {proj.datasetName && (
                      <button
                        onClick={() => handleRetryAnalysis(proj.id)}
                        className={styles.iconBtn}
                        title="Re-run Analytical Pipeline"
                      >
                        <RotateCcw size={16} />
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenVersions({ id: proj.id, name: proj.name })}
                      className={styles.iconBtn}
                      title="Version Snapshots"
                    >
                      <History size={16} />
                    </button>
                    <button
                      onClick={() => {
                        setRenamingProject({ id: proj.id, name: proj.name });
                        setNewProjectName(proj.name);
                      }}
                      className={styles.iconBtn}
                      title="Rename Project"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => archiveProject(proj.id)}
                      className={styles.iconBtn}
                      title={proj.archived ? 'Unarchive' : 'Archive'}
                    >
                      <Archive size={16} />
                    </button>
                    <button
                      onClick={() => deleteProject(proj.id)}
                      className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                      title="Move to Recycle Bin (30-day retention)"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename Modal */}
      {renamingProject && (
        <div className={styles.modalOverlay} onClick={() => setRenamingProject(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Rename Project</h3>
              <button
                className={styles.modalCloseBtn}
                onClick={() => setRenamingProject(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRenameSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <input
                type="text"
                className={styles.modalInput}
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                autoFocus
              />
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setRenamingProject(null)} className={styles.secondaryBtn}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn}>
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {versionModalProject && (
        <div className={styles.modalOverlay} onClick={() => setVersionModalProject(null)}>
          <div className={styles.modal} style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3>Version History</h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.825rem', color: 'var(--text-secondary, #4b5563)' }}>
                  {versionModalProject.name}
                </p>
              </div>
              <button
                className={styles.modalCloseBtn}
                onClick={() => setVersionModalProject(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={handleCreateSnapshot} className={styles.secondaryBtn} style={{ fontSize: '0.8rem' }}>
                <Clock size={14} /> Create Snapshot Now
              </button>
            </div>

            <div className={styles.versionList}>
              {isLoadingVersions ? (
                <p style={{ color: 'var(--text-secondary, #6b7280)', textAlign: 'center', padding: '1rem' }}>Loading version history...</p>
              ) : projectVersions.length === 0 ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary, #6b7280)', fontSize: '0.875rem' }}>
                  No historical snapshots found. Click &quot;Create Snapshot Now&quot; to preserve your current configuration.
                </div>
              ) : (
                projectVersions.map((ver) => (
                  <div key={ver.id} className={styles.versionItem}>
                    <div>
                      <div className={styles.versionName}>
                        {ver.name || `Version ${ver.version_number}`}
                      </div>
                      <div className={styles.versionMeta}>
                        {ver.created_at ? new Date(ver.created_at).toLocaleString() : 'Recent'} &bull; {ver.charts_count} charts &bull; {ver.filters_count} filters
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestoreVersion(ver.id)}
                      className={styles.openBtn}
                      style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }}
                    >
                      <RotateCcw size={12} /> Rollback
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className={styles.modalActions}>
              <button onClick={() => setVersionModalProject(null)} className={styles.secondaryBtn}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
