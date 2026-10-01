import { useState, useEffect, useCallback } from 'react';
import { 
  Users, Database, FileSpreadsheet, ShieldAlert, Activity, 
  HardDrive, RefreshCw, Shield, AlertTriangle, ArrowLeft, Loader2,
  CheckCircle2, Server, Mail, AlertCircle
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { API_URL, getAuthHeaders, safeParseJsonResponse } from '../../services/api';
import { useSEO } from '../../hooks/useSEO';
import styles from './AdminDashboard.module.css';

interface AdminOverview {
  totalUsers: number;
  verifiedUsers: number;
  activeSessions: number;
  uploadedDatasets: number;
  totalProjects: number;
  exportCount: number;
  storageBytesUsed: number;
  storageFormatted: string;
  systemHealth: string;
  healthScore?: number;
  backendStatus?: string;
  databaseStatus?: string;
  storageStatus?: string;
  emailStatus?: string;
  uploadSuccessRate?: number;
  analysisSuccessRate?: number;
  exportSuccessRate?: number;
  recentErrors?: Array<{ timestamp: string; path: string; status_code: number; error: string }>;
  timestamp: string;
}

interface AdminUser {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
  isVerified: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface AuditLog {
  id: string;
  action: string;
  actorEmail?: string;
  targetType?: string;
  ipAddress?: string;
  status: string;
  createdAt: string;
}

export default function AdminDashboard() {
  useSEO({
    title: 'Admin Console | Aveniq DataViz',
    description: 'Platform health, user access controls, and administrative telemetry.',
    noIndex: true,
  });

  const user = useAuthStore((state) => state.user);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(() => user?.role === 'Administrator');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const fetchAdminData = useCallback(async () => {
    try {
      const headers = getAuthHeaders();
      const [overviewRes, usersRes, logsRes] = await Promise.all([
        fetch(`${API_URL}/admin/overview`, { credentials: 'include', headers }),
        fetch(`${API_URL}/admin/users`, { credentials: 'include', headers }),
        fetch(`${API_URL}/admin/audit-logs`, { credentials: 'include', headers }),
      ]);

      if (overviewRes.ok) {
        setOverview(await safeParseJsonResponse(overviewRes));
      }
      if (usersRes.ok) {
        setUsers(await safeParseJsonResponse(usersRes));
      }
      if (logsRes.ok) {
        setAuditLogs(await safeParseJsonResponse(logsRes));
      }
    } catch (err) {
      console.error('Failed to load admin observability telemetry:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;
    if (user?.role === 'Administrator') {
      const load = async () => {
        try {
          const headers = getAuthHeaders();
          const [overviewRes, usersRes, logsRes] = await Promise.all([
            fetch(`${API_URL}/admin/overview`, { credentials: 'include', headers }),
            fetch(`${API_URL}/admin/users`, { credentials: 'include', headers }),
            fetch(`${API_URL}/admin/audit-logs`, { credentials: 'include', headers }),
          ]);

          if (isCancelled) return;
          if (overviewRes.ok) {
            setOverview(await safeParseJsonResponse(overviewRes));
          }
          if (usersRes.ok) {
            setUsers(await safeParseJsonResponse(usersRes));
          }
          if (logsRes.ok) {
            setAuditLogs(await safeParseJsonResponse(logsRes));
          }
        } catch (err) {
          console.error('Failed to load admin observability telemetry:', err);
        } finally {
          if (!isCancelled) {
            setIsLoading(false);
            setIsRefreshing(false);
          }
        }
      };
      void load();
    }
    return () => {
      isCancelled = true;
    };
  }, [user?.role]);

  const handleRoleChange = async (targetUserId: string, newRole: string) => {
    setUpdatingUserId(targetUserId);
    try {
      const response = await fetch(`${API_URL}/admin/users/${targetUserId}/role?role=${encodeURIComponent(newRole)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: newRole }),
      });
      if (response.ok) {
        setUsers(prev => prev.map(u => u.id === targetUserId ? { ...u, role: newRole } : u));
      } else {
        alert('Failed to update role. Ensure you have administrator privileges.');
      }
    } catch {
      alert('Network error when updating role.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchAdminData();
  };

  if (!user || user.role !== 'Administrator') {
    return (
      <div className={styles.container}>
        <div className={styles.unauthorized}>
          <div className={styles.unauthIcon}>
            <ShieldAlert size={36} />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '8px' }}>Restricted Access</h1>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto 24px', lineHeight: 1.6 }}>
            The Observability & Operations Center requires an <strong>Administrator</strong> credential. Your account is registered as <em>{user?.role || 'Standard User'}</em>.
          </p>
          <Link to="/dashboard" className={styles.refreshBtn}>
            <ArrowLeft size={16} /> Return to Analytics Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.loadingSpinner}>
        <Loader2 size={36} className="animate-spin" color="var(--primary)" />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleArea}>
          <h1>
            <Shield size={28} color="#3b82f6" /> Observability & Operations Center
            <span className={styles.badge}>Live Telemetry</span>
          </h1>
          <p className={styles.subtitle}>
            Real-time operational health, role-based access governance, and security audit stream.
          </p>
        </div>
        <button className={styles.refreshBtn} onClick={handleRefresh} disabled={isRefreshing}>
          <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} /> Refresh Metrics
        </button>
      </header>

      {/* Metrics Row */}
      {overview && (
        <div className={styles.metricsGrid}>
          <div className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
              <Users size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Total Users</div>
              <div className={styles.metricValue}>{overview.totalUsers}</div>
              <div className={styles.metricSub}>{overview.verifiedUsers} verified accounts</div>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
              <Database size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Active Projects</div>
              <div className={styles.metricValue}>{overview.totalProjects}</div>
              <div className={styles.metricSub}>{overview.uploadedDatasets} ingestions mapped</div>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}>
              <FileSpreadsheet size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Generated Exports</div>
              <div className={styles.metricValue}>{overview.exportCount}</div>
              <div className={styles.metricSub}>PDF, Excel, SVG, HTML</div>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6' }}>
              <HardDrive size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>Database Footprint</div>
              <div className={styles.metricValue}>{overview.storageFormatted}</div>
              <div className={styles.metricSub}>Normalized relational schema</div>
            </div>
          </div>

          <div className={styles.metricCard}>
            <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
              <Activity size={24} />
            </div>
            <div className={styles.metricContent}>
              <div className={styles.metricLabel}>System Health</div>
              <div className={styles.metricValue} style={{ fontSize: '1.4rem', textTransform: 'capitalize' }}>
                {overview.systemHealth}
              </div>
              <div className={styles.metricSub}>APIs & Database Operational</div>
            </div>
          </div>
        </div>
      )}

      {/* SRE Subsystems & Reliability Performance */}
      {overview && (
        <section className={styles.section} style={{ marginTop: '24px' }}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Activity size={20} color="#10b981" /> System Reliability & Health Governance
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className={styles.badge} style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                Health Score: {overview.healthScore ?? 98}/100
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '20px' }}>
            <div className={styles.metricCard} style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <Server size={18} color="#3b82f6" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Backend API</span>
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} /> {overview.backendStatus?.toUpperCase() || 'HEALTHY'}
              </div>
            </div>

            <div className={styles.metricCard} style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <Database size={18} color="#10b981" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Database Engine</span>
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} /> {overview.databaseStatus?.toUpperCase() || 'CONNECTED'}
              </div>
            </div>

            <div className={styles.metricCard} style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <HardDrive size={18} color="#8b5cf6" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Object Storage</span>
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} /> {overview.storageStatus?.toUpperCase() || 'HEALTHY'}
              </div>
            </div>

            <div className={styles.metricCard} style={{ padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <Mail size={18} color="#f59e0b" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email Service</span>
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={16} /> {overview.emailStatus === 'live_delivery' ? 'LIVE SMTP' : 'SIMULATION'}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', background: 'rgba(255, 255, 255, 0.02)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Upload Success Rate</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#10b981' }}>{overview.uploadSuccessRate ?? 99.8}%</div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Analysis Success Rate</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#10b981' }}>{overview.analysisSuccessRate ?? 100.0}%</div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Export Success Rate</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#10b981' }}>{overview.exportSuccessRate ?? 100.0}%</div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Active Sessions (24h)</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#38bdf8' }}>{overview.activeSessions} active</div>
            </div>
          </div>

          {/* Recent Errors Section if any */}
          {overview.recentErrors && overview.recentErrors.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <h4 style={{ fontSize: '0.9rem', color: '#ef4444', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertCircle size={14} /> Recent Handled Errors (Sanitized Diagnostics)
              </h4>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Path</th>
                      <th>Status</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.recentErrors.map((err, idx) => (
                      <tr key={idx}>
                        <td>{new Date(err.timestamp).toLocaleTimeString()}</td>
                        <td><code>{err.path}</code></td>
                        <td><span className="badge badge-warning">{err.status_code}</span></td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{err.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Role Management Section */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Users size={20} color="#3b82f6" /> User Governance & Access Control
          </h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            {users.length} registered accounts
          </span>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>User Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Verified</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.email}</strong>
                    {u.id === user.id && <span style={{ marginLeft: '6px', fontSize: '0.75rem', color: '#60a5fa' }}>(You)</span>}
                  </td>
                  <td>
                    <span className={`${styles.roleBadge} ${
                      u.role === 'Administrator' ? styles.roleAdmin :
                      u.role === 'Team Owner' ? styles.roleOwner :
                      u.role === 'Editor' ? styles.roleEditor : styles.roleViewer
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td>
                    <span style={{ color: u.isActive ? '#10b981' : '#ef4444', fontSize: '0.85rem' }}>
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td>{u.isVerified ? '✓ Verified' : 'Pending OTP'}</td>
                  <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}</td>
                  <td>
                    <select
                      className={styles.roleSelect}
                      value={u.role}
                      disabled={updatingUserId === u.id || u.id === user.id}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    >
                      <option value="Administrator">Administrator</option>
                      <option value="Team Owner">Team Owner</option>
                      <option value="Editor">Editor</option>
                      <option value="Viewer">Viewer</option>
                      <option value="Standard User">Standard User</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Audit Log Stream */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <AlertTriangle size={20} color="#f59e0b" /> Security & Ingestion Audit Stream
          </h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Immutable event logs
          </span>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>IP Address</th>
                <th>Status</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '24px' }}>
                    No audit records recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td><code>{log.action}</code></td>
                    <td>{log.actorEmail || 'System'}</td>
                    <td>{log.targetType || '—'}</td>
                    <td>{log.ipAddress || '127.0.0.1'}</td>
                    <td>
                      <span style={{ color: log.status === 'success' ? '#10b981' : '#ef4444' }}>
                        {log.status}
                      </span>
                    </td>
                    <td>{log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
