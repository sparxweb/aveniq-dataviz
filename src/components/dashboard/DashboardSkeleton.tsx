import styles from './DashboardSkeleton.module.css';

/**
 * Lightweight Dashboard Content Skeleton
 * Renders the welcome banner, action cards, and widget grid placeholders
 * with pure CSS shimmer — zero JS overhead, ensuring immediate FCP and LCP.
 */
export function DashboardContentSkeleton() {
  return (
    <div className={styles.contentArea} aria-busy="true" aria-label="Loading dashboard workstation">
      {/* Welcome Banner Skeleton */}
      <div className={styles.welcomeBanner}>
        <div className={`${styles.bannerTitle} ${styles.shimmerBox}`} />
        <div className={`${styles.bannerSubtitle} ${styles.shimmerBox}`} />
        <div className={styles.bannerStats}>
          <div className={`${styles.statPill} ${styles.shimmerBox}`} />
          <div className={`${styles.statPill} ${styles.shimmerBox}`} />
          <div className={`${styles.statPill} ${styles.shimmerBox}`} />
        </div>
      </div>

      {/* Quick Actions Grid Skeleton */}
      <div className={styles.quickActionsGrid}>
        <div className={`${styles.actionCardSkeleton} ${styles.shimmerBox}`} />
        <div className={`${styles.actionCardSkeleton} ${styles.shimmerBox}`} />
        <div className={`${styles.actionCardSkeleton} ${styles.shimmerBox}`} />
      </div>

      {/* Widgets Grid Skeleton */}
      <div className={styles.widgetGrid}>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={styles.widgetCardSkeleton}>
            <div className={styles.widgetHeaderSkeleton}>
              <div className={`${styles.widgetHeaderTitle} ${styles.shimmerBox}`} />
              <div className={`${styles.widgetHeaderIcon} ${styles.shimmerBox}`} />
            </div>
            <div className={`${styles.widgetBodySkeleton} ${styles.shimmerBox}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Full Dashboard Shell Skeleton
 * Renders the entire authenticated layout (sidebar + topnav + content area)
 * to provide an instant visual paint when loading the authenticated routes.
 */
export default function DashboardSkeleton() {
  return (
    <div className={styles.shell} aria-busy="true" aria-label="Loading Aveniq DataViz Workstation">
      {/* Sidebar Navigation Skeleton */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <div className={`${styles.sidebarLogo} ${styles.shimmerBox}`} />
          <div className={`${styles.sidebarBrand} ${styles.shimmerBox}`} />
        </div>
        <nav className={styles.sidebarNav}>
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className={`${styles.sidebarItem} ${styles.shimmerBox}`} />
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <div className={`${styles.sidebarItem} ${styles.shimmerBox}`} style={{ height: '34px' }} />
        </div>
      </aside>

      {/* Main Area Skeleton */}
      <div className={styles.mainArea}>
        <header className={styles.topNav}>
          <div className={styles.topNavLeft}>
            <div className={`${styles.workspaceSelectSkeleton} ${styles.shimmerBox}`} />
          </div>
          <div className={styles.topNavRight}>
            <div className={`${styles.searchBarSkeleton} ${styles.shimmerBox}`} />
            <div className={`${styles.avatarSkeleton} ${styles.shimmerBox}`} />
          </div>
        </header>

        <DashboardContentSkeleton />
      </div>
    </div>
  );
}
