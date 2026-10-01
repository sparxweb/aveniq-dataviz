import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FolderOpen, 
  UploadCloud, 
  ChevronRight, 
  Star, 
  BarChart2,
  Database,
  Activity,
  GripHorizontal
} from 'lucide-react';
import type { DragEndEvent } from '@dnd-kit/core';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  rectSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import styles from './Overview.module.css';
import { useAuthStore } from '../../store/useAuthStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { formatMetric } from '../../utils/formatters';
import { useSEO } from '../../hooks/useSEO';

// --- Sortable Widget Component ---
interface SortableWidgetProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}

function SortableWidget({ id, title, icon, children, wide = false }: SortableWidgetProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.8 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={`${styles.widget} ${wide ? styles.widgetWide : ''}`}>
      <div className={styles.widgetHeader}>
        <h2 className={styles.widgetTitle}>
          {icon}
          <span>{title}</span>
        </h2>
        <div 
          className={styles.dragHandle} 
          aria-label={`Reorder ${title} widget`}
          {...attributes} 
          {...listeners}
        >
          <GripHorizontal size={18} />
        </div>
      </div>
      <div className={styles.widgetContent}>
        {children}
      </div>
    </div>
  );
}

// --- Main Overview Component ---
export default function Overview() {
  useSEO({
    title: 'Dashboard Overview',
    description: 'Your Aveniq DataViz dashboard: view recent projects, analytics summaries, and quick access to your latest datasets and business intelligence reports.',
    canonical: 'https://amz8z8u9.insforge.site/dashboard',
  });

  const user = useAuthStore(state => state.user);
  const { projects, loadProjects, setActiveProject, isLoading } = useProjectStore();
  const { widgetOrder, setWidgetOrder } = useWorkspaceStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.id) {
      loadProjects(user.id);
    }
  }, [user?.id, loadProjects]);

  const handleOpenProject = async (projectId: string) => {
    await setActiveProject(projectId);
    navigate('/dashboard/analysis');
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = widgetOrder.indexOf(active.id as string);
      const newIndex = widgetOrder.indexOf(over.id as string);
      
      setWidgetOrder(arrayMove(widgetOrder, oldIndex, newIndex));
    }
  };

  // --- Widget Rendering Map ---
  const renderWidgetContent = (id: string) => {
    switch(id) {
      case 'recentProjects':
        if (isLoading && projects.length === 0) {
          return (
            <div className={styles.recentProjectsList}>
              {[1, 2, 3].map(i => (
                <div key={i} style={{ height: '56px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '8px', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', padding: '0 1rem', opacity: 0.7 }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--border-light)', marginRight: '12px' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ width: '120px', height: '14px', background: 'var(--border-light)', borderRadius: '4px', marginBottom: '6px' }} />
                    <div style={{ width: '70px', height: '10px', background: 'var(--border-light)', borderRadius: '4px' }} />
                  </div>
                </div>
              ))}
            </div>
          );
        }
        if (projects.length === 0) {
          return (
            <div className={styles.emptyState}>
              <div className={styles.emptyStateIcon}>
                <FolderOpen size={32} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, margin: '0.5rem 0' }}>No projects yet</h3>
              <p>Get started by creating your first analysis project or uploading a dataset.</p>
              <Link to="/dashboard/upload" className={styles.newProjectBtn}>
                Create Project
              </Link>
            </div>
          );
        }
        return (
          <div className={styles.recentProjectsList}>
            {projects.slice(0, 3).map(project => (
              <button 
                key={project.id} 
                type="button"
                onClick={() => handleOpenProject(project.id)}
                className={styles.projectCard}
                aria-label={`Open project ${project.name}`}
              >
                <div className={styles.projectInfo}>
                  <div className={styles.projectIcon}>
                    <BarChart2 size={20} />
                  </div>
                  <div>
                    <div className={styles.projectName}>{project.name}</div>
                    <div className={styles.projectMeta}>
                      Updated {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(project.updatedAt))}
                    </div>
                  </div>
                </div>
                <div className={styles.projectAction}>
                  <ChevronRight size={20} />
                </div>
              </button>
            ))}
          </div>
        );
        
      case 'quickUpload':
        return (
          <Link to="/dashboard/upload" className={styles.quickUploadArea}>
            <UploadCloud size={48} className={styles.uploadIcon} />
            <span style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)', fontSize: '1.125rem', fontWeight: 600, display: 'block' }}>Upload New Dataset</span>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Drag & drop CSV or Excel files here, or click to browse.</p>
          </Link>
        );

      case 'activity':
        return (
          <div className={styles.activityList}>
            {projects.length === 0 ? (
              <div className={styles.emptyState} style={{ padding: '1rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>No recent activity to display.</p>
              </div>
            ) : (
              projects.slice(0, 5).map(project => (
                <div key={project.id} className={styles.activityItem}>
                  <div className={styles.activityDot}></div>
                  <div className={styles.activityContent}>
                    <p>Modified project <strong>{project.name}</strong></p>
                    <span className={styles.activityTime}>
                      {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(project.updatedAt))}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        );

      case 'favoriteDashboards':
        return (
          <div className={styles.emptyState} style={{ padding: '2rem 1rem' }}>
            <Star size={32} style={{ color: 'var(--text-tertiary)', marginBottom: '1rem' }} />
            <p>Star your most important projects and reports to see them here.</p>
          </div>
        );

      default:
        return <div>Widget Content</div>;
    }
  };

  const widgetDefinitions: Record<string, { title: string, icon: React.ReactNode, wide: boolean }> = {
    recentProjects: { title: 'Recent Projects', icon: <FolderOpen size={18} />, wide: false },
    quickUpload: { title: 'Quick Upload', icon: <UploadCloud size={18} />, wide: false },
    activity: { title: 'Recent Activity', icon: <Activity size={18} />, wide: false },
    favoriteDashboards: { title: 'Favorite Dashboards', icon: <Star size={18} />, wide: true }
  };

  // Ensure all configured widgets exist in definition
  const validWidgets = widgetOrder.filter(id => widgetDefinitions[id]);

  return (
    <div className={styles.container}>
      {/* Welcome Banner */}
      <div className={styles.welcomeBanner}>
        <div className={styles.welcomeContent}>
          <h1 className={styles.welcomeTitle}>Welcome back, {user?.name?.split(' ')[0] || 'User'}</h1>
          <p className={styles.welcomeSubtitle}>Here is your personalized workspace overview.</p>
          <div className={styles.welcomeStats}>
            <div className={styles.welcomeStat}>
              <FolderOpen size={20} />
              <span><strong>{projects.length}</strong> Active Projects</span>
            </div>
            <div className={styles.welcomeStat}>
              <Activity size={20} />
              <span><strong>Last active:</strong> {projects.length > 0 ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(projects[0].updatedAt)) : 'New Account'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiInfo}>
            <span className={styles.kpiLabel}>Total Projects</span>
            <span className={styles.kpiValue}>{projects.length}</span>
          </div>
          <div className={styles.kpiIcon} style={{ background: 'rgba(99, 102, 241, 0.1)', color: 'var(--accent-primary)' }}>
            <FolderOpen size={24} />
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiInfo}>
            <span className={styles.kpiLabel}>Records Processed</span>
            <span className={styles.kpiValue}>{formatMetric(projects.reduce((acc, p) => acc + (p.statistics?.totalRows || 0), 0))}</span>
          </div>
          <div className={styles.kpiIcon} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
            <Database size={24} />
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiInfo}>
            <span className={styles.kpiLabel}>Completed Analyses</span>
            <span className={styles.kpiValue}>{projects.filter(p => !!p.datasetName).length}</span>
          </div>
          <div className={styles.kpiIcon} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}>
            <BarChart2 size={24} />
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiInfo}>
            <span className={styles.kpiLabel}>Storage Usage</span>
            <span className={styles.kpiValue}>
              {formatMetric(projects.reduce((acc, p) => acc + (p.datasetSize || 0), 0) / (1024 * 1024))} MB
            </span>
          </div>
          <div className={styles.kpiIcon} style={{ background: 'rgba(124, 58, 237, 0.1)', color: '#7c3aed' }}>
            <Database size={24} />
          </div>
        </div>
      </div>

      {/* Sortable Modular Grid */}
      <DndContext 
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <div className={styles.widgetGrid}>
          <SortableContext 
            items={validWidgets}
            strategy={rectSortingStrategy}
          >
            {validWidgets.map(id => (
              <SortableWidget 
                key={id} 
                id={id} 
                title={widgetDefinitions[id].title} 
                icon={widgetDefinitions[id].icon}
                wide={widgetDefinitions[id].wide}
              >
                {renderWidgetContent(id)}
              </SortableWidget>
            ))}
          </SortableContext>
        </div>
      </DndContext>
    </div>
  );
}
