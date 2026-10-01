import { createContext } from 'react';
import type { DataContextType } from './DataContext';

export const DataContext = createContext<DataContextType | undefined>(undefined);
