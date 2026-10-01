import { create } from 'zustand';
import { getDB, type Project } from '../services/db';
import {
  fetchProjectsApi,
  getProjectApi,
  createProjectApi,
  updateProjectApi,
  deleteProjectApi,
  fetchRecycleBinApi,
  restoreProjectApi,
  permanentDeleteProjectApi,
  emptyRecycleBinApi,
  createProjectVersionApi,
  restoreProjectVersionApi,
  saveProjectDataApi,
} from '../services/api';

export interface ProjectVersionSnapshot {
  id: string;
  project_id: string;
  version_number: number;
  name?: string;
  created_at?: string;
  charts_count: number;
  filters_count: number;
}

export interface RecycleBinProject {
  id: string;
  name: string;
  dataset_name?: string;
  dataset_size?: number;
  storage_usage?: number;
  deleted_at?: string;
  days_remaining: number;
}

interface ProjectState {
  projects: Project[];
  recycleBinProjects: RecycleBinProject[];
  activeProject: Project | null;
  activeRawData: any[] | null;
  isLoading: boolean;
  loadProjects: (userId: string) => Promise<void>;
  loadRecycleBin: () => Promise<void>;
  createProject: (userId: string, name: string, description?: string) => Promise<Project>;
  setActiveProject: (projectId: string) => Promise<void>;
  saveProjectData: (projectId: string, rawData: any[], statistics: any, insights: any, fileName: string, size: number) => Promise<void>;
  updateProjectConfig: (projectId: string, updates: Partial<Project>) => Promise<void>;
  autoSaveProjectConfig: (projectId: string, updates: Partial<Project>) => void;
  deleteProject: (projectId: string) => Promise<void>;
  restoreProject: (projectId: string) => Promise<void>;
  permanentDeleteProject: (projectId: string) => Promise<void>;
  emptyRecycleBin: () => Promise<void>;
  createVersionSnapshot: (projectId: string, name?: string) => Promise<void>;
  restoreVersion: (projectId: string, versionId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<void>;
  archiveProject: (projectId: string) => Promise<void>;
}

// In-flight promise tracker for deduplicating simultaneous project requests
let activeLoadProjectsPromise: Promise<void> | null = null;

// Debounce map for automatic background persistence
const autoSaveTimers: Record<string, ReturnType<typeof setTimeout>> = {};

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  recycleBinProjects: [],
  activeProject: null,
  activeRawData: null,
  isLoading: false,

  loadProjects: async (userId: string) => {
    if (activeLoadProjectsPromise) {
      return activeLoadProjectsPromise;
    }

    activeLoadProjectsPromise = (async () => {
      if (get().projects.length === 0) {
        set({ isLoading: true });
      }
      let localProjects: Project[] = [];

      // 1. Load from local IndexedDB first for instant UI response
      try {
        const db = await getDB();
        localProjects = await db.getAllFromIndex('projects', 'by-userId', userId);
        if (localProjects.length > 0) {
          set({ projects: localProjects.sort((a, b) => b.updatedAt - a.updatedAt) });
        }
      } catch (e) {
        console.warn('Local indexedDB load note:', e);
      }

      // 2. Fetch latest projects from Backend DB if authenticated
      const token = localStorage.getItem('auth_token');
      if (token) {
        try {
          const backendProjects = await fetchProjectsApi();
          if (Array.isArray(backendProjects)) {
            const mapped: Project[] = backendProjects.map((bp: any) => ({
              id: bp.id,
              userId: bp.user_id || userId,
              name: bp.name,
              createdAt: bp.created_at ? new Date(bp.created_at).getTime() : Date.now(),
              updatedAt: bp.updated_at ? new Date(bp.updated_at).getTime() : Date.now(),
              datasetName: bp.dataset_name,
              datasetSize: bp.dataset_size,
              statistics: bp.statistics,
              insights: bp.insights,
              charts: bp.charts || [],
              layout: bp.layout || {},
              filters: bp.filters || [],
              archived: bp.archived || false,
            }));

            set({ projects: mapped });

            // Sync into IndexedDB cache asynchronously
            try {
              const db = await getDB();
              for (const p of mapped) {
                await db.put('projects', p);
              }
            } catch (idbErr) {
              console.warn('IndexedDB cache sync note:', idbErr);
            }
          }
        } catch (e) {
          console.info('Backend projects fetch note (offline fallback active):', e);
        }
      }

      set({ isLoading: false });
    })().finally(() => {
      activeLoadProjectsPromise = null;
    });

    return activeLoadProjectsPromise;
  },

  loadRecycleBin: async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;
    try {
      const data = await fetchRecycleBinApi();
      if (Array.isArray(data)) {
        set({ recycleBinProjects: data });
      }
    } catch (e) {
      console.warn('Failed to load recycle bin:', e);
    }
  },

  createProject: async (userId: string, name: string, description?: string) => {
    const newId = crypto.randomUUID();
    const newProject: Project = {
      id: newId,
      userId,
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Save to IndexedDB
    try {
      const db = await getDB();
      await db.put('projects', newProject);
    } catch (e) {
      console.warn('IndexedDB save project error:', e);
    }

    set((state) => ({ projects: [newProject, ...state.projects] }));

    // Sync to Backend
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await createProjectApi({ name, description });
      } catch (e) {
        console.warn('Backend project creation sync error:', e);
      }
    }

    return newProject;
  },

  setActiveProject: async (projectId: string) => {
    set({ isLoading: true });
    try {
      const db = await getDB();
      let project = await db.get('projects', projectId);
      let rawDataEntry = await db.get('rawData', projectId);

      // If not present in local IndexedDB (e.g. cold load or browser refresh), restore from backend
      if (!project) {
        const token = localStorage.getItem('auth_token');
        if (token) {
          try {
            const bp = await getProjectApi(projectId);
            if (bp && bp.id) {
              project = {
                id: bp.id,
                userId: bp.user_id,
                name: bp.name,
                createdAt: bp.created_at ? new Date(bp.created_at).getTime() : Date.now(),
                updatedAt: bp.updated_at ? new Date(bp.updated_at).getTime() : Date.now(),
                datasetName: bp.dataset_name,
                datasetSize: bp.dataset_size,
                statistics: bp.statistics,
                insights: bp.insights,
                charts: bp.charts || [],
                layout: bp.layout || {},
                filters: bp.filters || [],
                archived: bp.archived || false,
              };
              await db.put('projects', project);
            }
          } catch (fetchErr) {
            console.warn('Backend project hydration note:', fetchErr);
          }
        }
      }

      if (project) {
        try {
          localStorage.setItem('aveniq_active_project_id', projectId);
          // Check for any unsaved local draft from sudden browser crash
          const savedDraft = localStorage.getItem(`aveniq_draft_${projectId}`);
          if (savedDraft) {
            try {
              const draftObj = JSON.parse(savedDraft);
              project = { ...project, ...draftObj };
            } catch (err) {
              console.warn('Failed to parse draft snapshot:', err);
            }
          }
        } catch {
          // Ignore localStorage availability issues
        }
      }

      set({
        activeProject: project || null,
        activeRawData: rawDataEntry?.data || null,
      });
    } catch (e) {
      console.error('Failed to set active project', e);
    }
    set({ isLoading: false });
  },

  saveProjectData: async (projectId, rawData, statistics, insights, fileName, size) => {
    const db = await getDB();
    const project = await db.get('projects', projectId);
    if (!project) return;

    project.datasetName = fileName;
    project.datasetSize = size;
    project.statistics = statistics;
    project.insights = insights;
    project.updatedAt = Date.now();

    await db.put('projects', project);
    await db.put('rawData', { projectId, data: rawData });

    set((state) => ({
      activeProject: state.activeProject?.id === projectId ? project : state.activeProject,
      activeRawData: state.activeProject?.id === projectId ? rawData : state.activeRawData,
      projects: state.projects.map((p) => (p.id === projectId ? project : p)),
    }));

    // Sync to Backend
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await saveProjectDataApi(projectId, {
          raw_data: rawData.slice(0, 1000),
          statistics,
          insights,
          filename: fileName,
          file_size: size,
        });
      } catch (e) {
        console.warn('Backend save project data sync error:', e);
      }
    }
  },

  updateProjectConfig: async (projectId: string, updates: Partial<Project>) => {
    const db = await getDB();
    const project = await db.get('projects', projectId);
    if (!project) return;

    const updatedProject = { ...project, ...updates, updatedAt: Date.now() };
    await db.put('projects', updatedProject);

    set((state) => ({
      activeProject: state.activeProject?.id === projectId ? updatedProject : state.activeProject,
      projects: state.projects.map((p) => (p.id === projectId ? updatedProject : p)),
    }));

    // Sync to Backend
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await updateProjectApi(projectId, {
          name: updates.name,
          dataset_name: updates.datasetName,
          dataset_size: updates.datasetSize,
          statistics: updates.statistics,
          insights: updates.insights,
          charts: updates.charts,
          layout: updates.layout,
          filters: updates.filters,
          archived: updates.archived,
        });
      } catch (e) {
        console.warn('Backend update project sync error:', e);
      }
    }
  },

  autoSaveProjectConfig: (projectId: string, updates: Partial<Project>) => {
    // Immediately persist local draft in case browser closes before debounce fires
    try {
      const existingDraftStr = localStorage.getItem(`aveniq_draft_${projectId}`);
      const existingDraft = existingDraftStr ? JSON.parse(existingDraftStr) : {};
      localStorage.setItem(`aveniq_draft_${projectId}`, JSON.stringify({ ...existingDraft, ...updates }));
    } catch {
      // Storage full or unavailable
    }

    // Clear previous timer for debouncing
    if (autoSaveTimers[projectId]) {
      clearTimeout(autoSaveTimers[projectId]);
    }

    // Schedule debounced auto-save (1200ms delay)
    autoSaveTimers[projectId] = setTimeout(async () => {
      await get().updateProjectConfig(projectId, updates);
      try {
        localStorage.removeItem(`aveniq_draft_${projectId}`);
      } catch {
        // Ignore
      }
      delete autoSaveTimers[projectId];
    }, 1200);
  },

  deleteProject: async (projectId: string) => {
    // Soft Delete: Move to Recycle Bin
    const db = await getDB();
    await db.delete('projects', projectId);
    await db.delete('rawData', projectId);
    set((state) => ({
      projects: state.projects.filter((p) => p.id !== projectId),
      activeProject: state.activeProject?.id === projectId ? null : state.activeProject,
      activeRawData: state.activeProject?.id === projectId ? null : state.activeRawData,
    }));

    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await deleteProjectApi(projectId);
      } catch (e) {
        console.warn('Backend soft delete project sync error:', e);
      }
    }
    get().loadRecycleBin();
  },

  restoreProject: async (projectId: string) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await restoreProjectApi(projectId);
      } catch (e) {
        console.warn('Backend restore project sync error:', e);
      }
    }
    const user_id = get().activeProject?.userId || '';
    if (user_id) {
      await get().loadProjects(user_id);
    }
    await get().loadRecycleBin();
  },

  permanentDeleteProject: async (projectId: string) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await permanentDeleteProjectApi(projectId);
      } catch (e) {
        console.warn('Backend permanent delete error:', e);
      }
    }
    set((state) => ({
      recycleBinProjects: state.recycleBinProjects.filter((p) => p.id !== projectId),
    }));
  },

  emptyRecycleBin: async () => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await emptyRecycleBinApi();
      } catch (e) {
        console.warn('Backend empty recycle bin error:', e);
      }
    }
    set({ recycleBinProjects: [] });
  },

  createVersionSnapshot: async (projectId: string, name?: string) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await createProjectVersionApi(projectId, name);
      } catch (e) {
        console.warn('Failed to snapshot version:', e);
      }
    }
  },

  restoreVersion: async (projectId: string, versionId: string) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        const res = await restoreProjectVersionApi(projectId, versionId);
        if (res && res.project) {
          await get().setActiveProject(projectId);
        }
      } catch (e) {
        console.warn('Failed to restore version snapshot:', e);
      }
    }
  },

  duplicateProject: async (projectId: string) => {
    const db = await getDB();
    const project = await db.get('projects', projectId);
    const rawDataEntry = await db.get('rawData', projectId);
    if (!project) return;

    const duplicatedProject = {
      ...project,
      id: crypto.randomUUID(),
      name: `${project.name} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await db.put('projects', duplicatedProject);
    if (rawDataEntry) {
      await db.put('rawData', { projectId: duplicatedProject.id, data: rawDataEntry.data });
    }

    set((state) => ({ projects: [duplicatedProject, ...state.projects] }));

    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await createProjectApi({ name: duplicatedProject.name, layout: duplicatedProject.layout });
      } catch (e) {
        console.warn('Backend duplicate project sync error:', e);
      }
    }
  },

  archiveProject: async (projectId: string) => {
    const db = await getDB();
    const project = await db.get('projects', projectId);
    if (!project) return;

    const archivedState = !project.archived;
    const updatedProject = { ...project, archived: archivedState, updatedAt: Date.now() };
    await db.put('projects', updatedProject);

    set((state) => ({
      projects: state.projects.map((p) => (p.id === projectId ? updatedProject : p)),
    }));

    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await updateProjectApi(projectId, { archived: archivedState });
      } catch (e) {
        console.warn('Backend archive project sync error:', e);
      }
    }
  },
}));

