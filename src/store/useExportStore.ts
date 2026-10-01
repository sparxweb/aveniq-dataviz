import { create } from 'zustand';
import { getDB, type ExportRecord } from '../services/db';

export interface ExportConfig {
  format: ExportRecord['format'];
  sections: string[]; // e.g., ['summary', 'data', 'charts']
  quality: 'standard' | 'hd' | '4k';
  branding: boolean;
  orientation: 'portrait' | 'landscape';
  pageSize: 'a4' | 'letter';
}

interface ExportState {
  isModalOpen: boolean;
  activeContext: any; // e.g. project data, specific chart, etc
  exportQueue: ExportRecord[];
  history: ExportRecord[];
  isLoadingHistory: boolean;
  
  openModal: (context: any) => void;
  closeModal: () => void;
  
  loadHistory: (userId: string) => Promise<void>;
  queueExport: (userId: string, projectId: string, projectName: string, config: ExportConfig) => Promise<ExportRecord>;
  updateExportStatus: (id: string, status: ExportRecord['status'], downloadUrl?: string) => Promise<void>;
  deleteExport: (id: string) => Promise<void>;
}

export const useExportStore = create<ExportState>((set) => ({
  isModalOpen: false,
  activeContext: null,
  exportQueue: [],
  history: [],
  isLoadingHistory: false,

  openModal: (context) => set({ isModalOpen: true, activeContext: context }),
  closeModal: () => set({ isModalOpen: false, activeContext: null }),

  loadHistory: async (userId: string) => {
    set({ isLoadingHistory: true });
    try {
      const db = await getDB();
      const allExports = await db.getAllFromIndex('exports', 'by-userId', userId);
      set({ history: allExports.sort((a, b) => b.createdAt - a.createdAt) });
    } catch (e) {
      console.error('Failed to load export history', e);
    }
    set({ isLoadingHistory: false });
  },

  queueExport: async (userId: string, projectId: string, projectName: string, config: ExportConfig) => {
    const db = await getDB();
    const newExport: ExportRecord = {
      id: crypto.randomUUID(),
      userId,
      projectId,
      projectName,
      format: config.format,
      status: 'processing',
      createdAt: Date.now()
    };
    
    await db.put('exports', newExport);
    
    set((state) => ({ 
      history: [newExport, ...state.history],
      exportQueue: [...state.exportQueue, newExport] 
    }));
    
    return newExport;
  },

  updateExportStatus: async (id: string, status: ExportRecord['status'], downloadUrl?: string) => {
    const db = await getDB();
    const record = await db.get('exports', id);
    if (!record) return;

    record.status = status;
    if (status === 'completed') {
      record.completedAt = Date.now();
      record.downloadUrl = downloadUrl;
    }

    await db.put('exports', record);
    
    set((state) => ({
      history: state.history.map(r => r.id === id ? record : r),
      exportQueue: status === 'completed' || status === 'failed' 
        ? state.exportQueue.filter(r => r.id !== id)
        : state.exportQueue.map(r => r.id === id ? record : r)
    }));
  },

  deleteExport: async (id: string) => {
    const db = await getDB();
    await db.delete('exports', id);
    set((state) => ({
      history: state.history.filter(r => r.id !== id)
    }));
  }
}));
