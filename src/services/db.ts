import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string; // In a real app this is on the backend
  verified: boolean;
  role?: string;
  createdAt: number;
  mobile?: string;
  company?: string;
  department?: string;
  designation?: string;
  country?: string;
  state?: string;
  city?: string;
  timezone?: string;
  language?: string;
  currency?: string;
  numberFormat?: 'international' | 'indian';
  industry?: string;
  palette?: string;
  chartTheme?: string;
  decimalPrecision?: string;
  dateFormat?: string;
  outlierSensitivity?: string;
  defaultAggregation?: string;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  datasetName?: string;
  datasetSize?: number;
  folderId?: string;
  statistics?: any;
  insights?: any;
  charts?: any[];      // Array of customized charts
  layout?: any;        // Grid layout state
  filters?: any[];     // Applied global filters
  archived?: boolean;  // Archive state
}

export interface RawData {
  projectId: string;
  data: any[]; // The actual parsed array of objects
}

export interface Folder {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
}

export interface ExportRecord {
  id: string;
  userId: string;
  projectId?: string;
  projectName?: string;
  format: 'PDF' | 'Excel' | 'CSV' | 'JSON' | 'PNG' | 'SVG' | 'JPEG' | 'HTML' | 'Print';
  status: 'processing' | 'completed' | 'failed';
  createdAt: number;
  completedAt?: number;
  sizeBytes?: number;
  downloadUrl?: string; // Could be a blob URL or object URL stored temporarily
}

interface DataVizDB extends DBSchema {
  users: {
    key: string;
    value: User;
    indexes: { 'by-email': string };
  };
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-userId': string, 'by-folderId': string };
  };
  rawData: {
    key: string;
    value: RawData;
  };
  folders: {
    key: string;
    value: Folder;
    indexes: { 'by-userId': string };
  };
  exports: {
    key: string;
    value: ExportRecord;
    indexes: { 'by-userId': string, 'by-projectId': string };
  };
}

let dbPromise: Promise<IDBPDatabase<DataVizDB>> | null = null;

export const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB<DataVizDB>('aveniq-dataviz-db', 2, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          const userStore = db.createObjectStore('users', { keyPath: 'id' });
          userStore.createIndex('by-email', 'email', { unique: true });

          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-userId', 'userId');
          projectStore.createIndex('by-folderId', 'folderId');

          db.createObjectStore('rawData', { keyPath: 'projectId' });

          const folderStore = db.createObjectStore('folders', { keyPath: 'id' });
          folderStore.createIndex('by-userId', 'userId');
        }
        
        if (oldVersion < 2) {
          const exportStore = db.createObjectStore('exports', { keyPath: 'id' });
          exportStore.createIndex('by-userId', 'userId');
          exportStore.createIndex('by-projectId', 'projectId');
        }
      },
    });
  }
  return dbPromise;
};
