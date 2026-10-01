import { useState, useEffect, useRef, useMemo, Suspense, lazy } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  BarChart2, 
  PieChart, 
  Settings, 
  LogOut, 
  Menu, 
  X,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  UploadCloud,
  Box,
  Search,
  Bell,
  HelpCircle,
  User,
  BookOpen,
  Keyboard,
  Plus,
  CheckCircle,
  FileSpreadsheet,
  Layers,
  PhoneCall,
  Mail,
  Home,
  Shield,
  MessageSquare
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useProjectStore } from '../store/useProjectStore';
import { useExportStore } from '../store/useExportStore';
import { DashboardContentSkeleton } from '../components/dashboard/DashboardSkeleton';
import { submitContactForm } from '../services/api';
import styles from './DashboardLayout.module.css';

const ExportModal = lazy(() => import('../components/export/ExportModal'));

export default function DashboardLayout() {
  const { user, logout } = useAuthStore();
  const { isSidebarCollapsed, toggleSidebar } = useWorkspaceStore();
  const { projects, loadProjects, setActiveProject, activeProject } = useProjectStore();
  const isExportModalOpen = useExportStore(state => state.isModalOpen);
  
  const navigate = useNavigate();
  const location = useLocation();
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(true);

  // Global Quick Feedback State
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackName, setFeedbackName] = useState(user?.name || '');
  const [feedbackEmail, setFeedbackEmail] = useState(user?.email || '');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackName || !feedbackEmail || !feedbackMessage) return;

    setFeedbackStatus('loading');
    try {
      await submitContactForm({
        name: feedbackName,
        email: feedbackEmail,
        subject: 'User Feedback & Experience Query',
        message: feedbackMessage,
      });
      setFeedbackStatus('success');
      setFeedbackMessage('');
    } catch {
      setFeedbackStatus('error');
    }
  };
  
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsMobileMenuOpen(false);
      setIsProfileMenuOpen(false);
      setIsNotificationsOpen(false);
      setIsWorkspaceMenuOpen(false);
      setIsSearchOpen(false);
      setIsFeedbackOpen(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  // Initial load of projects
  useEffect(() => {
    if (user?.id) {
      loadProjects(user.id);
    }
  }, [user?.id, loadProjects]);

  useEffect(() => {
    if (projects.length > 0 && !activeProject && (location.pathname === '/dashboard/analysis' || location.pathname === '/dashboard/spreadsheet' || location.pathname === '/dashboard/compare')) {
      setActiveProject(projects[0].id);
    }
  }, [projects, activeProject, location.pathname, setActiveProject]);

  // Handle clicking outside menus
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(event.target as Node)) {
        setIsWorkspaceMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    
    // Keyboard shortcut for search (Ctrl+K / Cmd+K)
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleSelectProject = (projectId: string) => {
    setActiveProject(projectId);
    setIsWorkspaceMenuOpen(false);
    navigate('/dashboard/analysis');
  };

  // Search Commands & Navigation Catalog
  const allSearchItems = useMemo(() => [
    { type: 'Tool', name: 'Overview Dashboard', path: '/dashboard', icon: LayoutDashboard, desc: 'High-level workspace metrics and quick actions' },
    { type: 'Tool', name: 'Upload Dataset', path: '/dashboard/upload', icon: UploadCloud, desc: 'Upload CSV, JSON, or Excel spreadsheets' },
    { type: 'Tool', name: 'Data Viewer (Spreadsheet)', path: '/dashboard/spreadsheet', icon: FileSpreadsheet, desc: 'Inspect, filter, and sort tabular records' },
    { type: 'Tool', name: 'Analytics Studio (Charts)', path: '/dashboard/analysis', icon: BarChart2, desc: 'Interactive Bar, Pie, Line, Area, and Scatter charts' },
    { type: 'Tool', name: 'Comparison & Variance', path: '/dashboard/compare', icon: Layers, desc: 'Compare datasets and measure variances' },
    { type: 'Tool', name: 'Settings & Formatting', path: '/dashboard/settings', icon: Settings, desc: 'Configure currencies, regional number formats, and themes' },
    { type: 'Help', name: 'Getting Started Guide', path: '/dashboard/help', icon: BookOpen, desc: 'Platform overview and core workflow tutorial' },
    { type: 'Help', name: 'FAQ & Troubleshooting', path: '/dashboard/help', icon: HelpCircle, desc: 'Common questions and error resolution' },
    { type: 'Help', name: 'Contact Support', path: '/dashboard/help', icon: PhoneCall, desc: 'Reach engineering support (datavizstudioai@gmail.com)' },
    ...projects.map(p => ({
      type: 'Project',
      name: p.name,
      path: '/dashboard/analysis',
      projectId: p.id,
      icon: Box,
      desc: `Dataset: ${p.datasetName || 'Active Data'} • ${p.statistics?.rowCount || 0} rows`
    }))
  ], [projects]);

  const filteredSearchResults = useMemo(() => {
    if (!searchQuery.trim()) return allSearchItems.slice(0, 7);
    const q = searchQuery.toLowerCase();
    return allSearchItems.filter(item => 
      item.name.toLowerCase().includes(q) || 
      item.desc.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q)
    );
  }, [allSearchItems, searchQuery]);

  const handleSearchResultClick = (item: any) => {
    if (item.projectId) {
      setActiveProject(item.projectId);
    }
    navigate(item.path);
    setIsSearchOpen(false);
    setSearchQuery('');
  };

  const mainNavGroups = [
    {
      label: 'Workspace',
      items: [
        { path: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
        { path: '/dashboard/projects', icon: Layers, label: 'My Projects' },
        { path: '/dashboard/upload', icon: UploadCloud, label: 'Upload Data' },
        { path: '/dashboard/spreadsheet', icon: FolderOpen, label: 'Data Viewer' }
      ]
    },
    {
      label: 'Insights',
      items: [
        { path: '/dashboard/analysis', icon: BarChart2, label: 'Analysis' },
        { path: '/dashboard/compare', icon: PieChart, label: 'Compare' }
      ]
    },
    {
      label: 'Organization',
      items: [
        { path: '/dashboard/settings', icon: Settings, label: 'Settings' },
        ...(user?.role === 'Administrator' ? [{ path: '/dashboard/admin', icon: Shield, label: 'Admin Center' }] : []),
        { path: '/feedback', icon: MessageSquare, label: 'Feedback' }
      ]
    }
  ];

  return (
    <div className={styles.layout}>
      {/* Mobile Header */}
      <div className={styles.mobileHeader}>
        <Link to="/" className={styles.logo} style={{ textDecoration: 'none', color: 'inherit' }} title="Go to Home Page">
          <img src="/logo-64.webp" alt="Aveniq DataViz" width={32} height={32} className={styles.dashboardLogoImg} />
          <span>Aveniq DataViz</span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link 
            to="/" 
            style={{
              padding: '0.375rem 0.625rem',
              borderRadius: '6px',
              background: 'var(--bg-secondary, rgba(255,255,255,0.05))',
              color: 'var(--text-secondary, #94a3b8)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.25rem',
              fontSize: '0.75rem',
              textDecoration: 'none',
              border: '1px solid var(--border-light, rgba(255,255,255,0.1))'
            }}
            title="Return to Home Page"
          >
            <Home size={14} /> Home
          </Link>
          <button 
            className={styles.menuBtn}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? "Close mobile menu" : "Open mobile menu"}
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`${styles.sidebar} ${isMobileMenuOpen ? styles.sidebarOpen : ''} ${isSidebarCollapsed ? styles.sidebarCollapsed : ''}`}>
        <div className={styles.sidebarHeader}>
          <Link to="/" className={styles.logo} style={{ textDecoration: 'none', color: 'inherit' }} title="Go to Website Home Page">
            <img src="/logo-64.webp" alt="Aveniq DataViz" width={32} height={32} className={styles.dashboardLogoImg} />
            {!isSidebarCollapsed && <span>Aveniq DataViz</span>}
          </Link>
          <button 
            className={styles.collapseBtn} 
            onClick={toggleSidebar} 
            title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isSidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className={styles.workspaceSwitcher} ref={workspaceMenuRef} style={{ position: 'relative' }}>
          <button 
            className={styles.workspaceBtn}
            onClick={() => setIsWorkspaceMenuOpen(!isWorkspaceMenuOpen)}
            title="Switch workspace or dataset"
            aria-label="Switch workspace or dataset"
            aria-expanded={isWorkspaceMenuOpen}
          >
            <div className={styles.workspaceIcon}>
              <Box size={14} />
            </div>
            {!isSidebarCollapsed && (
              <>
                <div className={styles.workspaceName}>{activeProject?.name || 'Personal Workspace'}</div>
                <ChevronRight size={14} style={{ opacity: 0.5, transform: isWorkspaceMenuOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
              </>
            )}
            {isSidebarCollapsed && <div className={styles.tooltip}>{activeProject?.name || 'Personal Workspace'}</div>}
          </button>

          {/* Workspace Dropdown */}
          {isWorkspaceMenuOpen && !isSidebarCollapsed && (
            <div style={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              left: '0.875rem',
              right: '0.875rem',
              background: 'var(--bg-panel, #fff)',
              border: '1px solid var(--border-light)',
              borderRadius: '8px',
              boxShadow: 'var(--shadow-lg, 0 10px 15px -3px rgba(0,0,0,0.1))',
              zIndex: 100,
              padding: '0.5rem',
              maxHeight: '260px',
              overflowY: 'auto'
            }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', padding: '0.25rem 0.5rem', textTransform: 'uppercase' }}>
                Your Projects ({projects.length})
              </div>
              {projects.map(p => (
                <div 
                  key={p.id}
                  onClick={() => handleSelectProject(p.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.5rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    background: activeProject?.id === p.id ? 'var(--accent-subtle, rgba(99,102,241,0.1))' : 'transparent',
                    color: activeProject?.id === p.id ? 'var(--accent-primary)' : 'var(--text-primary)',
                    fontWeight: activeProject?.id === p.id ? 600 : 400
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  {activeProject?.id === p.id && <CheckCircle size={14} color="var(--accent-primary)" />}
                </div>
              ))}
              {projects.length === 0 && (
                <div style={{ padding: '0.5rem', fontSize: '0.8125rem', color: 'var(--text-tertiary)' }}>No saved projects yet.</div>
              )}
              <div style={{ height: '1px', background: 'var(--border-light)', margin: '0.375rem 0' }}></div>
              <button 
                onClick={() => { setIsWorkspaceMenuOpen(false); navigate('/dashboard/upload'); }}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--accent-primary)',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  borderRadius: '6px'
                }}
              >
                <Plus size={16} /> Create New Project
              </button>
            </div>
          )}
          
          <button 
            className={styles.newProjectBtn} 
            onClick={() => navigate('/dashboard/upload')}
            aria-label="Create new project"
          >
            <Plus size={16} />
            {!isSidebarCollapsed && <span>New Project</span>}
            {isSidebarCollapsed && <div className={styles.tooltip}>New Project</div>}
          </button>
        </div>

        <nav className={styles.nav}>
          {mainNavGroups.map((group, idx) => (
            <div key={idx} className={styles.navGroup}>
              {!isSidebarCollapsed && <div className={styles.navGroupLabel}>{group.label}</div>}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/dashboard'}
                  className={({ isActive }) => 
                    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
                  }
                >
                  <item.icon size={20} />
                  {!isSidebarCollapsed && <span>{item.label}</span>}
                  {isSidebarCollapsed && <div className={styles.tooltip}>{item.label}</div>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <Link to="/dashboard/help" className={styles.helpBtn} style={{ textDecoration: 'none' }}>
            <HelpCircle size={20} />
            {!isSidebarCollapsed && <span>Help & Support</span>}
            {isSidebarCollapsed && <div className={styles.tooltip}>Help & Support</div>}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={styles.mainWrapper}>
        {/* Top Navigation Bar */}
        <header className={styles.topNav}>
          <div className={styles.topNavLeft}>
            <div className={styles.breadcrumbs}>
              <span>Aveniq</span>
              <span>/</span>
              <span className={styles.breadcrumbCurrent}>
                {(() => {
                  if (location.pathname === '/dashboard') return 'Overview';
                  const seg = location.pathname.split('/').pop() || '';
                  return seg ? seg.charAt(0).toUpperCase() + seg.slice(1) : 'Workspace';
                })()}
              </span>
            </div>

            {/* Interactive Global Command Search Bar */}
            <div className={styles.searchBox} ref={searchRef} onClick={() => { setIsSearchOpen(true); setTimeout(() => searchInputRef.current?.focus(), 50); }}>
              <Search size={16} color="var(--text-tertiary)" />
              <input 
                ref={searchInputRef}
                type="text" 
                placeholder="Search commands, projects..." 
                className={styles.searchInput} 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchOpen(true)}
                aria-label="Search commands, projects, and workspaces"
              />
              <span className={styles.searchShortcut}>Ctrl K</span>
              
              {isSearchOpen && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  left: 0,
                  width: '380px',
                  background: 'var(--bg-panel, #fff)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '10px',
                  boxShadow: 'var(--shadow-xl, 0 20px 25px -5px rgba(0,0,0,0.15))',
                  padding: '0.5rem',
                  zIndex: 200,
                  maxHeight: '380px',
                  overflowY: 'auto'
                }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)', padding: '0.375rem 0.5rem', textTransform: 'uppercase' }}>
                    {searchQuery ? `Search Results (${filteredSearchResults.length})` : 'Quick Navigation & Commands'}
                  </div>

                  {filteredSearchResults.map((item, idx) => (
                    <div 
                      key={idx}
                      onClick={(e) => { e.stopPropagation(); handleSearchResultClick(item); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.625rem 0.75rem',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                        color: 'var(--text-primary)'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-panel-hover, rgba(99,102,241,0.06))')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--accent-subtle, rgba(99,102,241,0.1))', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <item.icon size={16} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                          <span>{item.name}</span>
                          <span style={{ fontSize: '0.6875rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: 'var(--bg-secondary)', color: 'var(--text-tertiary)' }}>{item.type}</span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  ))}

                  {filteredSearchResults.length === 0 && (
                    <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
                      No commands or projects matched "{searchQuery}"
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          
          <div className={styles.topNavRight}>
            {/* Website Home Page Quick Link */}
            <Link 
              to="/" 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                fontWeight: 500,
                color: 'var(--text-secondary, #94a3b8)',
                padding: '0.4rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid var(--border-light, rgba(255,255,255,0.1))',
                background: 'var(--bg-secondary, rgba(255,255,255,0.03))',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
              }}
              title="Return to Website Home Page"
            >
              <Home size={15} />
              <span>Home</span>
            </Link>

            <div className={styles.syncStatus}>
              <div className={styles.syncDot}></div>
              All changes saved
            </div>
            
            {/* Notification Bell & Dropdown */}
            <div className={styles.notificationsWrapper} ref={notificationsRef}>
              <button 
                className={styles.iconBtn} 
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                title="Notifications"
                aria-label="Notifications"
                aria-expanded={isNotificationsOpen}
              >
                <Bell size={20} />
                {hasUnreadNotifications && <div className={styles.badge}></div>}
              </button>
              
              {isNotificationsOpen && (
                <div className={styles.notificationsDropdown}>
                  <div className={styles.notificationsHeader}>
                    <h4>Notifications</h4>
                    <span 
                      className={styles.markRead} 
                      onClick={() => setHasUnreadNotifications(false)}
                    >
                      Mark all as read
                    </span>
                  </div>
                  <div className={styles.notificationsList}>
                    <div 
                      className={styles.notificationItem}
                      onClick={() => { setIsNotificationsOpen(false); navigate('/dashboard/analysis'); }}
                    >
                      <div className={styles.notificationIcon} style={{ background: 'var(--accent-subtle, rgba(99,102,241,0.1))', color: 'var(--accent-primary)' }}>
                        <BarChart2 size={16} />
                      </div>
                      <div className={styles.notificationContent}>
                        <p><strong>Visualizations Ready</strong></p>
                        <p>Executive Bar, Pie, Line, and Area charts generated.</p>
                        <span>Just now</span>
                      </div>
                    </div>
                    <div 
                      className={styles.notificationItem}
                      onClick={() => { setIsNotificationsOpen(false); navigate('/dashboard/spreadsheet'); }}
                    >
                      <div className={styles.notificationIcon} style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success, #10b981)' }}>
                        <UploadCloud size={16} />
                      </div>
                      <div className={styles.notificationContent}>
                        <p><strong>Dataset Profiled & Saved</strong></p>
                        <p>Records validated with 100% schema completeness.</p>
                        <span>2 mins ago</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* User Avatar & Dropdown */}
            <div className={styles.profileMenu} ref={profileMenuRef}>
              <button 
                className={styles.profileBtn} 
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                title="Account menu"
                aria-label="Account menu"
                aria-expanded={isProfileMenuOpen}
              >
                <div className={styles.avatar}>
                  {user?.name?.charAt(0).toUpperCase() || 'A'}
                </div>
              </button>
              
              {isProfileMenuOpen && (
                <div className={styles.profileDropdown}>
                  <div className={styles.dropdownHeader}>
                    <span className={styles.dropdownName}>{user?.name || 'Enterprise Admin'}</span>
                    <span className={styles.dropdownEmail}>{user?.email || 'datavizstudioai@gmail.com'}</span>
                    <span className={styles.dropdownPlan}>Enterprise Pro</span>
                  </div>
                  
                  <div className={styles.dropdownGroup}>
                    <Link 
                      to="/dashboard/settings" 
                      className={styles.dropdownItem}
                      onClick={() => setIsProfileMenuOpen(false)}
                    >
                      <User size={16} /> User Profile
                    </Link>
                  </div>
                  
                  <div className={styles.dropdownDivider}></div>
                  
                  <div className={styles.dropdownGroup}>
                    <Link to="/dashboard/help" className={styles.dropdownItem} onClick={() => setIsProfileMenuOpen(false)}>
                      <BookOpen size={16} /> Documentation
                    </Link>
                    <button 
                      className={styles.dropdownItem}
                      onClick={() => { setIsProfileMenuOpen(false); setIsSearchOpen(true); }}
                    >
                      <Keyboard size={16} /> Keyboard Shortcuts (Ctrl+K)
                    </button>
                  </div>
                  
                  <div className={styles.dropdownDivider}></div>
                  
                  <button onClick={handleLogout} className={`${styles.dropdownItem} ${styles.logoutItem}`}>
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className={styles.main} id="dashboard-main-content">
          <Suspense fallback={<DashboardContentSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Global Quick Feedback Floating Button */}
      <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 900 }}>
        <button
          onClick={() => setIsFeedbackOpen(true)}
          aria-label="Send feedback or ask help"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--primary, #4f46e5)',
            color: '#fff',
            border: 'none',
            borderRadius: '9999px',
            padding: '10px 18px',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 10px 25px -5px rgba(79, 70, 229, 0.4)',
            transition: 'all 0.2s ease'
          }}
          title="Send Feedback or Ask Help"
        >
          <Mail size={16} />
          <span>Feedback</span>
        </button>
      </div>

      {/* Global Feedback Modal */}
      {isFeedbackOpen && (
        <div className={styles.searchOverlay} onClick={() => setIsFeedbackOpen(false)}>
          <div 
            className={styles.searchModal} 
            style={{ maxWidth: '480px', padding: '1.5rem' }} 
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '16px' }}>
                <Mail size={20} color="var(--primary)" /> Send Feedback & Support
              </div>
              <button 
                onClick={() => setIsFeedbackOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
                aria-label="Close feedback modal"
              >
                <X size={18} />
              </button>
            </div>

            {feedbackStatus === 'success' ? (
              <div style={{ padding: '1.5rem', textAlign: 'center' }}>
                <CheckCircle size={40} color="#10b981" style={{ margin: '0 auto 1rem' }} />
                <h4 style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Feedback Saved & Dispatched!</h4>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Your feedback has been logged into the system and prepared for delivery to <strong>datavizstudioai@gmail.com</strong>.</p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '1.25rem' }}>
                  <a
                    href={`mailto:datavizstudioai@gmail.com?subject=${encodeURIComponent('[Feedback] ' + (feedbackName || 'User'))}&body=${encodeURIComponent('From: ' + feedbackName + ' (' + feedbackEmail + ')\n\n' + feedbackMessage)}`}
                    style={{ padding: '8px 16px', background: 'var(--primary)', color: '#fff', textDecoration: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600 }}
                  >
                    Open in Gmail App
                  </a>
                  <button
                    onClick={() => { setIsFeedbackOpen(false); setFeedbackStatus('idle'); }}
                    style={{ padding: '8px 16px', background: 'transparent', border: '1px solid var(--border-light)', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                <div>
                  <label htmlFor="dashboard-feedback-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px', color: 'var(--text-secondary)' }}>Your Name</label>
                  <input
                    id="dashboard-feedback-name"
                    type="text"
                    required
                    placeholder="Enter your name"
                    value={feedbackName}
                    onChange={(e) => setFeedbackName(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-input, #fff)', color: 'var(--text-primary)', fontSize: '13px' }}
                  />
                </div>

                <div>
                  <label htmlFor="dashboard-feedback-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px', color: 'var(--text-secondary)' }}>Email Address</label>
                  <input
                    id="dashboard-feedback-email"
                    type="email"
                    required
                    placeholder="your.email@company.com"
                    value={feedbackEmail}
                    onChange={(e) => setFeedbackEmail(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-input, #fff)', color: 'var(--text-primary)', fontSize: '13px' }}
                  />
                </div>

                <div>
                  <label htmlFor="dashboard-feedback-msg" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px', color: 'var(--text-secondary)' }}>Feedback / Request</label>
                  <textarea
                    id="dashboard-feedback-msg"
                    required
                    rows={4}
                    placeholder="Tell us what you like, what is confusing, or any issues you encountered..."
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-input, #fff)', color: 'var(--text-primary)', fontSize: '13px', resize: 'vertical' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setIsFeedbackOpen(false)}
                    style={{ padding: '8px 16px', background: 'transparent', border: '1px solid var(--border-light)', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={feedbackStatus === 'loading'}
                    style={{ padding: '8px 20px', background: 'var(--primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
                  >
                    {feedbackStatus === 'loading' ? 'Saving...' : 'Send Feedback'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Global Export Modal (Loaded On-Demand strictly when opened) */}
      {isExportModalOpen && (
        <Suspense fallback={null}>
          <ExportModal />
        </Suspense>
      )}
    </div>
  );
}
