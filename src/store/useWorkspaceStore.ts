import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface WorkspaceState {
  isSidebarCollapsed: boolean;
  widgetOrder: string[];
  theme: 'light' | 'dark' | 'system';
  
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setWidgetOrder: (order: string[]) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
}

const DEFAULT_WIDGET_ORDER = ['recentProjects', 'quickUpload', 'activity', 'favoriteDashboards'];

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false,
      widgetOrder: DEFAULT_WIDGET_ORDER,
      theme: 'light', // explicitly defaulting to light per requirements
      
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
      setWidgetOrder: (order) => set({ widgetOrder: order }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'aveniq-workspace-storage',
      // only persist specific UI preferences
      partialize: (state) => ({ 
        isSidebarCollapsed: state.isSidebarCollapsed,
        widgetOrder: state.widgetOrder,
        theme: state.theme
      }),
    }
  )
);
