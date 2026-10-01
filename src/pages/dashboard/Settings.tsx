import { useState, useMemo, useEffect } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { 
  User, 
  Globe, 
  Building, 
  CheckCircle, 
  Shield, 
  Download, 
  Trash2, 
  AlertTriangle, 
  LogOut, 
  Save, 
  Clock, 
  DollarSign, 
  Palette, 
  Bell, 
  Check, 
  Sliders,
  CheckCircle2
} from 'lucide-react';
import styles from './Settings.module.css';
import { exportUserDataApi, deleteAccountApi, logoutAllDevicesApi } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { useSEO } from '../../hooks/useSEO';

type SettingsTab = 'profile' | 'regional' | 'visualization' | 'notifications' | 'privacy';

interface ColorPaletteOption {
  id: string;
  name: string;
  desc: string;
  colors: string[];
}

const COLOR_PALETTES: ColorPaletteOption[] = [
  {
    id: 'modern',
    name: 'Aveniq Modern',
    desc: 'Vibrant, high-impact gradient spectrum optimized for executive dashboards',
    colors: ['#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'],
  },
  {
    id: 'corporate',
    name: 'Corporate Slate',
    desc: 'Subdued, authoritative slate and navy tones for board presentations',
    colors: ['#1e3a8a', '#2563eb', '#0284c7', '#0f766e', '#475569', '#64748b'],
  },
  {
    id: 'emerald',
    name: 'Emerald Wealth',
    desc: 'Fresh financial palette tailored for profitability, revenue, and margins',
    colors: ['#059669', '#10b981', '#34d399', '#f59e0b', '#047857', '#065f46'],
  },
  {
    id: 'accessible',
    name: 'Accessible Contrast',
    desc: 'W3C WCAG 2.1 AA certified colorblind-safe categorical differentiation',
    colors: ['#0072b2', '#e69f00', '#56b4e9', '#009e73', '#f0e442', '#d55e00'],
  },
  {
    id: 'sunset',
    name: 'Sunset Spectrum',
    desc: 'High-energy warm hues for marketing, sales velocity, and performance',
    colors: ['#f97316', '#ef4444', '#f59e0b', '#e11d48', '#8b5cf6', '#c026d3'],
  },
  {
    id: 'cyber',
    name: 'Electric Cyber',
    desc: 'Hyper-modern neon contrast for dark-mode analytical visualization',
    colors: ['#06b6d4', '#a855f7', '#22c55e', '#eab308', '#f43f5e', '#3b82f6'],
  },
];

export default function Settings() {
  useSEO({
    title: 'Settings & Preferences | Aveniq DataViz',
    description: 'Customize user profile, visualization defaults, organization settings, and data privacy options.',
    noIndex: true,
  });

  const { user, updateProfile, logout } = useAuthStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');

  // GDPR & Account Management States
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoggingOutAll, setIsLoggingOutAll] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Primary Business User Settings Form Data
  const [formData, setFormData] = useState(() => ({
    name: user?.name || '',
    company: user?.company || '',
    designation: user?.designation || '',
    mobile: user?.mobile || '',
    country: user?.country || 'US',
    timezone: user?.timezone || 'UTC',
    language: user?.language || 'English',
    currency: user?.currency || 'USD',
    numberFormat: (user?.numberFormat || 'international') as 'international' | 'indian',
    palette: user?.palette || 'modern',
    chartTheme: (user?.chartTheme || 'glass') as 'glass' | 'dark' | 'light',
    decimalPrecision: (user?.decimalPrecision || 'auto') as 'auto' | '0' | '2' | '4',
    dateFormat: (user?.dateFormat || 'YYYY-MM-DD') as 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD-MMM-YYYY',
    outlierSensitivity: (user?.outlierSensitivity || 'standard') as 'standard' | 'strict' | 'relaxed',
    defaultAggregation: (user?.defaultAggregation || 'sum') as 'sum' | 'mean' | 'median' | 'count',
    emailAlertsOnAnomalies: user?.emailAlertsOnAnomalies ?? true,
    weeklyExecutiveDigest: user?.weeklyExecutiveDigest ?? false,
  }));

  // Update live preview clock
  useEffect(() => {
    const updateClock = () => {
      try {
        const now = new Date();
        const formatted = new Intl.DateTimeFormat('en-US', {
          timeZone: formData.timezone === 'IST' ? 'Asia/Kolkata' : formData.timezone === 'EST' ? 'America/New_York' : formData.timezone === 'PST' ? 'America/Los_Angeles' : formData.timezone === 'CET' ? 'Europe/Berlin' : 'UTC',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }).format(now);
        setCurrentTime(formatted);
      } catch {
        setCurrentTime(new Date().toLocaleTimeString());
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [formData.timezone]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    setSuccess(false);
  };

  const handlePaletteSelect = (paletteId: string) => {
    setFormData((prev) => ({ ...prev, palette: paletteId }));
    setSuccess(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    // Sanitize user inputs to prevent stored XSS and script injections
    const sanitizeStr = (s: string) => s.replace(/<[^>]*>?/gm, '').trim();
    const cleanPayload = {
      ...formData,
      name: sanitizeStr(formData.name),
      company: sanitizeStr(formData.company),
      designation: sanitizeStr(formData.designation),
      mobile: sanitizeStr(formData.mobile),
    };

    await updateProfile(cleanPayload);
    setTimeout(() => {
      setIsSaving(false);
      setSuccess(true);
    }, 450);
  };

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const data = await exportUserDataApi();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aveniq_workspace_export_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`Export failed: ${err.message || 'Unable to generate export'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      alert("Please type 'DELETE' to confirm account deletion.");
      return;
    }
    setIsDeleting(true);
    try {
      await deleteAccountApi();
      logout();
      navigate('/login');
    } catch (err: any) {
      alert(`Account deletion failed: ${err.message || 'Error deleting account'}`);
      setIsDeleting(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    if (!window.confirm('Are you sure you want to sign out from all devices and sessions? You will need to sign in again.')) {
      return;
    }
    setIsLoggingOutAll(true);
    try {
      await logoutAllDevicesApi();
      logout();
      navigate('/login');
    } catch (err: any) {
      alert(`Sign out failed: ${err.message || 'Error signing out from all devices'}`);
      setIsLoggingOutAll(false);
    }
  };

  // Live Currency & Number Formatting Sample Calculation
  const sampleFormattedValue = useMemo(() => {
    const currencySymbols: Record<string, string> = {
      USD: '$',
      INR: '₹',
      EUR: '€',
      GBP: '£',
      JPY: '¥',
      CAD: 'CA$',
      AUD: 'AU$',
    };
    const symbol = currencySymbols[formData.currency] || '$';
    const sampleRawNumber = 2450890.5;

    let numStr = '';
    const decimals = formData.decimalPrecision === '0' ? 0 : formData.decimalPrecision === '4' ? 4 : 2;

    if (formData.numberFormat === 'indian') {
      numStr = sampleRawNumber.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    } else {
      numStr = sampleRawNumber.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    }

    return `${symbol}${numStr}`;
  }, [formData.currency, formData.numberFormat, formData.decimalPrecision]);

  const userInitials = useMemo(() => {
    if (!user?.name) return 'U';
    return user.name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }, [user]);

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <h1 className={styles.pageTitle}>Workspace Settings</h1>
          <p className={styles.pageSubtitle}>
            Configure your professional profile, regional number formatting, visualization palettes, and governance.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button 
            type="submit" 
            form="settings-form" 
            disabled={isSaving} 
            className={styles.primarySaveBtn}
          >
            <Save size={16} /> {isSaving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <nav className={styles.tabNav} aria-label="Settings Navigation">
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'profile' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <User size={16} /> Profile &amp; Organization
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'regional' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('regional')}
        >
          <Globe size={16} /> Regional &amp; Formatting
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'visualization' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('visualization')}
        >
          <Palette size={16} /> Visualization Defaults
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'notifications' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('notifications')}
        >
          <Bell size={16} /> Notifications &amp; Alerts
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'privacy' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('privacy')}
        >
          <Shield size={16} /> Security &amp; Governance
        </button>
      </nav>

      <form id="settings-form" onSubmit={handleSave}>
        {/* TAB 1: PROFILE & ORGANIZATION */}
        {activeTab === 'profile' && (
          <div className={styles.tabContent}>
            <section className={styles.section}>
              <div className={styles.profileHeader}>
                <div className={styles.avatarCircle}>{userInitials}</div>
                <div className={styles.profileDetails}>
                  <div className={styles.profileName}>
                    {formData.name || user?.email?.split('@')[0] || 'Aveniq User'}
                    <span className={styles.verifiedPill}>
                      <CheckCircle2 size={12} /> Verified
                    </span>
                  </div>
                  <div className={styles.profileMeta}>
                    <span><strong>Email:</strong> {user?.email}</span>
                    <span>&bull;</span>
                    <span><strong>Role:</strong> {user?.role || 'Standard User'}</span>
                    <span>&bull;</span>
                    <span><strong>Plan:</strong> {user?.subscription_plan || 'Professional Enterprise'}</span>
                  </div>
                </div>
              </div>

              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <User size={18} /> Personal Information
                </h2>
                <span className={styles.sectionBadge}>Identity</span>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="name">
                    Full Name *
                  </label>
                  <input
                    id="name"
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className={styles.input}
                    placeholder="e.g. Alex Morgan"
                  />
                  <span className={styles.inputHelp}>Displayed on executive reports and shared visualization workspaces.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="email">
                    Account Email (Verified)
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className={styles.input}
                  />
                  <span className={styles.inputHelp}>Email address used for security login, password recovery, and alerts.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="mobile">
                    Contact / Mobile Number
                  </label>
                  <input
                    id="mobile"
                    type="tel"
                    name="mobile"
                    value={formData.mobile}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="+1 (555) 019-2834"
                  />
                  <span className={styles.inputHelp}>Used for security notifications and multi-factor authentication.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="designation">
                    Professional Title / Designation
                  </label>
                  <input
                    id="designation"
                    type="text"
                    name="designation"
                    value={formData.designation}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="e.g. Lead BI Analyst / VP Finance"
                  />
                  <span className={styles.inputHelp}>Informs automated domain KPI recommendations.</span>
                </div>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Building size={18} /> Enterprise Organization
                </h2>
                <span className={styles.sectionBadge}>Workspace</span>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="company">
                    Company / Organization Name
                  </label>
                  <input
                    id="company"
                    type="text"
                    name="company"
                    value={formData.company}
                    onChange={handleChange}
                    className={styles.input}
                    placeholder="e.g. A&W Pvt. Ltd. / Acme Global"
                  />
                  <span className={styles.inputHelp}>Featured on PDF briefings, headers, and presentation exports.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="country">
                    Primary Operational Territory
                  </label>
                  <select id="country" name="country" value={formData.country} onChange={handleChange} className={styles.select}>
                    <option value="US">United States</option>
                    <option value="IN">India</option>
                    <option value="GB">United Kingdom</option>
                    <option value="DE">Germany</option>
                    <option value="CA">Canada</option>
                    <option value="AU">Australia</option>
                    <option value="SG">Singapore</option>
                    <option value="AE">United Arab Emirates</option>
                    <option value="JP">Japan</option>
                  </select>
                  <span className={styles.inputHelp}>Establishes compliance territory and currency defaults.</span>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: REGIONAL & NUMBER FORMATTING */}
        {activeTab === 'regional' && (
          <div className={styles.tabContent}>
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Globe size={18} /> Currency &amp; Number Systems
                </h2>
                <span className={styles.sectionBadge}>Analytics</span>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="currency">
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <DollarSign size={14} /> Currency Formatting
                    </span>
                  </label>
                  <select id="currency" name="currency" value={formData.currency} onChange={handleChange} className={styles.select}>
                    <option value="USD">USD ($) — US Dollar</option>
                    <option value="INR">INR (₹) — Indian Rupee</option>
                    <option value="EUR">EUR (€) — Euro</option>
                    <option value="GBP">GBP (£) — British Pound</option>
                    <option value="JPY">JPY (¥) — Japanese Yen</option>
                    <option value="CAD">CAD (CA$) — Canadian Dollar</option>
                    <option value="AUD">AUD (AU$) — Australian Dollar</option>
                  </select>
                  <span className={styles.inputHelp}>Automatically applied to revenue, profit, and financial metric columns.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="numberFormat">
                    Number Notation System
                  </label>
                  <select id="numberFormat" name="numberFormat" value={formData.numberFormat} onChange={handleChange} className={styles.select}>
                    <option value="international">International System (Millions, Billions: 1,000,000)</option>
                    <option value="indian">Indian System (Lakhs, Crores: 10,00,000)</option>
                  </select>
                  <span className={styles.inputHelp}>Formats large magnitudes on chart axes and executive metric KPI cards.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="decimalPrecision">
                    Decimal Precision
                  </label>
                  <select id="decimalPrecision" name="decimalPrecision" value={formData.decimalPrecision} onChange={handleChange} className={styles.select}>
                    <option value="auto">Adaptive Auto (Smart Precision)</option>
                    <option value="0">Whole Numbers Only (0 decimals)</option>
                    <option value="2">Standard Business (2 decimals)</option>
                    <option value="4">High Precision Scientific (4 decimals)</option>
                  </select>
                  <span className={styles.inputHelp}>Default rounding applied across tables, tooltips, and statistical calculations.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="dateFormat">
                    Date &amp; Timestamp Display Format
                  </label>
                  <select id="dateFormat" name="dateFormat" value={formData.dateFormat} onChange={handleChange} className={styles.select}>
                    <option value="YYYY-MM-DD">ISO Standard (YYYY-MM-DD) — 2026-09-11</option>
                    <option value="DD/MM/YYYY">British / International (DD/MM/YYYY) — 11/09/2026</option>
                    <option value="MM/DD/YYYY">US Standard (MM/DD/YYYY) — 09/11/2026</option>
                    <option value="DD-MMM-YYYY">Formal Executive (DD-MMM-YYYY) — 11-Sep-2026</option>
                  </select>
                  <span className={styles.inputHelp}>Standardizes chronological axes and time-series decomposition charts.</span>
                </div>
              </div>

              {/* Real-time Formatting Preview */}
              <div className={styles.previewBox}>
                <div>
                  <div className={styles.previewLabel}>Active Format Sample (Preview)</div>
                  <div className={styles.inputHelp} style={{ marginTop: '2px' }}>
                    Calculated from your active currency, number system, and precision
                  </div>
                </div>
                <div className={styles.previewValue}>{sampleFormattedValue}</div>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Clock size={18} /> Timezone &amp; Temporal Intelligence
                </h2>
                <span className={styles.sectionBadge}>Temporal</span>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="timezone">
                    Workspace Timezone
                  </label>
                  <select id="timezone" name="timezone" value={formData.timezone} onChange={handleChange} className={styles.select}>
                    <option value="UTC">UTC (Coordinated Universal Time)</option>
                    <option value="IST">IST (Indian Standard Time, UTC+5:30)</option>
                    <option value="EST">EST (Eastern Standard Time, UTC-5:00)</option>
                    <option value="PST">PST (Pacific Standard Time, UTC-8:00)</option>
                    <option value="CET">CET (Central European Time, UTC+1:00)</option>
                  </select>
                  <span className={styles.inputHelp}>All dataset timestamps are normalized to this timezone for longitudinal trend lines.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="language">
                    Primary Language
                  </label>
                  <select id="language" name="language" value={formData.language} onChange={handleChange} className={styles.select}>
                    <option value="English">English (US / UK)</option>
                    <option value="Spanish">Español (Spanish)</option>
                    <option value="German">Deutsch (German)</option>
                    <option value="French">Français (French)</option>
                    <option value="Hindi">हिन्दी (Hindi)</option>
                  </select>
                  <span className={styles.inputHelp}>Interface language for statistical annotations and automated summary insights.</span>
                </div>
              </div>

              <div className={styles.previewBox} style={{ marginTop: '1.25rem' }}>
                <div className={styles.previewLabel}>Current Workspace Local Time</div>
                <div className={styles.previewValue}>{currentTime || 'Syncing...'}</div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: VISUALIZATION DEFAULTS */}
        {activeTab === 'visualization' && (
          <div className={styles.tabContent}>
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Palette size={18} /> Default Chart Color Palette
                </h2>
                <span className={styles.sectionBadge}>Branding</span>
              </div>
              <p className={styles.sectionDesc}>
                Select the primary color palette automatically assigned to multi-series Bar, Line, Pie, and Scatter visualizations.
              </p>

              <div className={styles.paletteGrid}>
                {COLOR_PALETTES.map((pal) => (
                  <div
                    key={pal.id}
                    className={`${styles.paletteCard} ${formData.palette === pal.id ? styles.paletteCardSelected : ''}`}
                    onClick={() => handlePaletteSelect(pal.id)}
                  >
                    <div className={styles.paletteHeader}>
                      <span className={styles.paletteName}>{pal.name}</span>
                      {formData.palette === pal.id && (
                        <span style={{ color: 'var(--accent-primary)' }}>
                          <Check size={18} />
                        </span>
                      )}
                    </div>
                    <div className={styles.paletteDesc}>{pal.desc}</div>
                    <div className={styles.swatchRow}>
                      {pal.colors.map((c, i) => (
                        <div key={i} className={styles.swatchDot} style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Sliders size={18} /> Analytical Engine Sensitivity
                </h2>
                <span className={styles.sectionBadge}>Statistics</span>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="outlierSensitivity">
                    Statistical Outlier Sensitivity
                  </label>
                  <select id="outlierSensitivity" name="outlierSensitivity" value={formData.outlierSensitivity} onChange={handleChange} className={styles.select}>
                    <option value="standard">Standard Tukey (1.5× IQR) — Balanced detection for general business data</option>
                    <option value="strict">Strict Tukey (2.0× IQR) — Flags only high-magnitude extreme anomalies</option>
                    <option value="relaxed">Relaxed Tukey (1.0× IQR) — Broad volatility detection for quality audits</option>
                  </select>
                  <span className={styles.inputHelp}>Governs Tukey interquartile range threshold on Stage 4 Outlier Engine.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="defaultAggregation">
                    Default Metric Aggregation Function
                  </label>
                  <select id="defaultAggregation" name="defaultAggregation" value={formData.defaultAggregation} onChange={handleChange} className={styles.select}>
                    <option value="sum">Sum (Total Aggregate)</option>
                    <option value="mean">Arithmetic Mean (Average)</option>
                    <option value="median">Median (50th Percentile / Central Tendency)</option>
                    <option value="count">Record Count (Frequency)</option>
                  </select>
                  <span className={styles.inputHelp}>Initial mathematical function applied when drag-and-dropping Y-axis metrics.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="chartTheme">
                    Chart Canvas Theme
                  </label>
                  <select id="chartTheme" name="chartTheme" value={formData.chartTheme} onChange={handleChange} className={styles.select}>
                    <option value="glass">Subtle Glass Dark (Enterprise Glassmorphism)</option>
                    <option value="dark">Pure Obsidian Dark (High Contrast OLED)</option>
                    <option value="light">Clean Corporate Light (Print / Document Friendly)</option>
                  </select>
                  <span className={styles.inputHelp}>Sets the default canvas backdrop and gridlines for chart exports.</span>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: NOTIFICATIONS & ALERTS */}
        {activeTab === 'notifications' && (
          <div className={styles.tabContent}>
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Bell size={18} /> Automated Email Notifications
                </h2>
                <span className={styles.sectionBadge}>Alerts</span>
              </div>

              <div className={styles.toggleGroup}>
                <div className={styles.toggleInfo}>
                  <div className={styles.toggleTitle}>Statistical Anomaly &amp; Volatility Alerts</div>
                  <div className={styles.toggleDesc}>
                    Receive an immediate email alert when an uploaded dataset exhibits greater than 10% outlier volume or severe distribution skew.
                  </div>
                </div>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    name="emailAlertsOnAnomalies"
                    checked={formData.emailAlertsOnAnomalies}
                    onChange={handleChange}
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className={styles.toggleGroup}>
                <div className={styles.toggleInfo}>
                  <div className={styles.toggleTitle}>Weekly Executive Dataset Digest</div>
                  <div className={styles.toggleDesc}>
                    Receive a weekly summary detailing workspace ingestion volume, data health scores, and top metric movements across saved projects.
                  </div>
                </div>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    name="weeklyExecutiveDigest"
                    checked={formData.weeklyExecutiveDigest}
                    onChange={handleChange}
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: SECURITY & DATA GOVERNANCE */}
        {activeTab === 'privacy' && (
          <div className={styles.tabContent}>
            {/* Enterprise Security Posture */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Shield size={18} /> Platform Security &amp; Compliance Posture
                </h2>
                <span className={styles.sectionBadge}>Active Shield</span>
              </div>
              <p className={styles.sectionDesc}>
                Aveniq DataViz implements enterprise-grade zero-trust data protection standards across all analytical pipelines and storage tiers.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '0.5rem' }}>
                <div style={{ padding: '0.875rem 1rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: '4px' }}>Transport Security</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)' }}></span>
                    TLS 1.3 Strict HTTPS
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>HSTS enforced across all API endpoints</div>
                </div>

                <div style={{ padding: '0.875rem 1rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: '4px' }}>Storage Encryption</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)' }}></span>
                    AES-256 at Rest
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>FIPS 140-2 validated cryptographic storage</div>
                </div>

                <div style={{ padding: '0.875rem 1rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: '4px' }}>Multi-Tenant Isolation</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)' }}></span>
                    Postgres RLS Active
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Row-level security segregates all tenant data</div>
                </div>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Shield size={18} /> Data Governance &amp; Portability (GDPR Art. 20)
                </h2>
                <span className={styles.sectionBadge}>Compliance</span>
              </div>
              <p className={styles.sectionDesc}>
                You retain complete, unencumbered ownership of all uploaded datasets, computed statistical profiles, and project metadata. You may export your entire workspace archive at any time.
              </p>

              <div className={styles.btnGroup}>
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={isExporting}
                  className={styles.secondaryBtn}
                >
                  <Download size={16} /> {isExporting ? 'Preparing Archive…' : 'Export My Workspace Data (JSON)'}
                </button>

                <button
                  type="button"
                  onClick={handleLogoutAllDevices}
                  disabled={isLoggingOutAll}
                  className={styles.secondaryBtn}
                >
                  <LogOut size={16} /> {isLoggingOutAll ? 'Revoking Sessions…' : 'Sign Out of All Devices'}
                </button>
              </div>
            </section>

            <section className={styles.dangerSection}>
              <div className={styles.dangerSectionHeader}>
                <h2 className={styles.dangerTitle}>
                  <AlertTriangle size={18} /> Danger Zone: Account Deletion (GDPR Art. 17)
                </h2>
                <span className={styles.dangerBadge}>
                  Irreversible
                </span>
              </div>
              <p className={styles.sectionDesc}>
                Permanently deletes your account, personal data, project metadata, uploaded dataset records, and saved visualization charts. This action cannot be reversed.
              </p>

              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className={styles.dangerBtn}
              >
                <Trash2 size={16} /> Delete Account &amp; Workspace Permanently
              </button>
            </section>
          </div>
        )}

        {/* Inline Bottom Form Action Bar */}
        <div className={styles.bottomBar}>
          <div>
            {success ? (
              <span className={styles.savedFeedback}>
                <CheckCircle size={16} /> Preferences saved &amp; synchronized across workspaces!
              </span>
            ) : (
              <span className={styles.inputHelp}>
                Changes apply instantly across all dashboard charts, export engines, and dataset profiles.
              </span>
            )}
          </div>
          <button type="submit" disabled={isSaving} className={styles.primarySaveBtn}>
            <Save size={16} /> {isSaving ? 'Saving Changes…' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className={styles.modalOverlay} onClick={() => { setShowDeleteModal(false); setDeleteConfirmText(''); }}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <AlertTriangle size={24} />
              <h3 className={styles.modalTitle}>Delete Account Permanently</h3>
            </div>
            <div className={styles.modalBody}>
              <p className={styles.modalText}>
                This action is permanent and cannot be undone. All your saved datasets, custom visualizations, audit logs, and organization settings will be permanently erased.
              </p>
              <div className={styles.modalConfirmPrompt}>
                Please type <strong style={{ color: '#ef4444' }}>DELETE</strong> to confirm:
              </div>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className={styles.modalInput}
                autoFocus
              />
            </div>
            <div className={styles.modalActions}>
              <button
                type="button"
                onClick={() => { setShowDeleteModal(false); setDeleteConfirmText(''); }}
                className={styles.secondaryBtn}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== 'DELETE' || isDeleting}
                className={styles.dangerConfirmBtn}
              >
                {isDeleting ? 'Erasing Account…' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

