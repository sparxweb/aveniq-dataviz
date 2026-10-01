import { create } from 'zustand';
import { fetchWithAuth, updateUserProfileApi } from '../services/api';

export interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  verified: boolean;
  is_active: boolean;
  is_locked?: boolean;
  mobile?: string;
  company?: string;
  designation?: string;
  country?: string;
  timezone?: string;
  language?: string;
  currency?: string;
  numberFormat?: 'international' | 'indian';
  palette?: string;
  chartTheme?: 'glass' | 'dark' | 'light';
  decimalPrecision?: 'auto' | '0' | '2' | '4';
  dateFormat?: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD-MMM-YYYY';
  outlierSensitivity?: 'standard' | 'strict' | 'relaxed';
  defaultAggregation?: 'sum' | 'mean' | 'median' | 'count';
  emailAlertsOnAnomalies?: boolean;
  weeklyExecutiveDigest?: boolean;
  subscription_plan?: string;
  created_at?: string;
  last_login?: string;
  profile_settings?: Record<string, any>;
  notification_preferences?: Record<string, any>;
  workspace_metadata?: Record<string, any>;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  setUser: (user: User | null) => void;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  logout: () => void;
  checkSession: () => Promise<void>;
}

const getInitialAuthState = (): { user: User | null; isAuthenticated: boolean; isHydrated: boolean } => {
  try {
    if (typeof window === 'undefined') {
      return { user: null, isAuthenticated: false, isHydrated: false };
    }
    const token = localStorage.getItem('auth_token') || localStorage.getItem('insforge_token');
    const raw = localStorage.getItem('saved_user_profile');
    if (token && raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.id || parsed.email)) {
        return { user: parsed, isAuthenticated: true, isHydrated: true };
      }
    }
    // If no token exists at all, client is synchronously known to be unauthenticated
    if (!token && !raw) {
      return { user: null, isAuthenticated: false, isHydrated: true };
    }
  } catch {
    // fallback to async verification
  }
  return { user: null, isAuthenticated: false, isHydrated: false };
};

const initialAuth = getInitialAuthState();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initialAuth.user,
  isAuthenticated: initialAuth.isAuthenticated,
  isHydrated: initialAuth.isHydrated,
  setUser: (user) => {
    if (user) {
      localStorage.setItem('saved_user_profile', JSON.stringify(user));
    } else {
      localStorage.removeItem('saved_user_profile');
    }
    set({ user, isAuthenticated: !!user });
  },
  updateProfile: async (updates) => {
    const currentUser = get().user;
    if (!currentUser) return;
    
    const updatedUser = { ...currentUser, ...updates };
    localStorage.setItem('saved_user_profile', JSON.stringify(updatedUser));
    set({ user: updatedUser });

    // Sync to backend if token exists
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        await updateUserProfileApi(updates);
      } catch (e) {
        console.warn('Backend profile sync note:', e);
      }
    }
  },
  logout: () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('insforge_token');
    localStorage.removeItem('saved_user_profile');
    import('../services/insforge').then(m => m.signOutFromInsForge()).catch(() => {});
    set({ user: null, isAuthenticated: false, isHydrated: true });
  },
  checkSession: async () => {
    // 1. Check local cached profile first for instant UI responsiveness
    let cachedUser: User | null = null;
    try {
      const raw = localStorage.getItem('saved_user_profile');
      if (raw) {
        cachedUser = JSON.parse(raw);
      }
    } catch {}

    // 2. Check Backend JWT session (Primary Production Source)
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        const backendUser = await fetchWithAuth('/auth/me');
        if (backendUser && backendUser.id) {
          const mergedUser: User = {
            ...backendUser,
            ...cachedUser,
            name: backendUser.name || cachedUser?.name || backendUser.email.split('@')[0],
          };
          set({ user: mergedUser, isAuthenticated: true, isHydrated: true });
          localStorage.setItem('saved_user_profile', JSON.stringify(mergedUser));
          return;
        }
      } catch (e) {
        console.warn('Backend session verification note:', e);
      }
    }

    // 3. Fallback: Check InsForge Auth session only if an insforge_token exists
    const insforgeToken = localStorage.getItem('insforge_token');
    if (insforgeToken) {
      try {
        const { getCurrentInsForgeUser } = await import('../services/insforge');
        const insforgeUser = await getCurrentInsForgeUser();
        if (insforgeUser) {
          const userName = insforgeUser.profile?.name || (insforgeUser as any).name || cachedUser?.name || insforgeUser.email.split('@')[0];
          const isVerified = cachedUser?.verified === true || !!insforgeUser.emailVerified || !!(insforgeUser as any).email_confirmed_at;
          const userObj: User = {
            id: insforgeUser.id,
            name: userName,
            email: insforgeUser.email,
            verified: isVerified,
            is_active: true,
            ...cachedUser,
          };
          // Always preserve verified: true once verified
          if (cachedUser?.verified) {
            userObj.verified = true;
          }
          set({ user: userObj, isAuthenticated: true, isHydrated: true });
          localStorage.setItem('saved_user_profile', JSON.stringify(userObj));
          return;
        }
      } catch (e) {
        console.warn('InsForge session check note:', e);
      }
    }

    // 4. Offline fallback if token and cached user exist
    if (cachedUser && token) {
      set({ user: cachedUser, isAuthenticated: true, isHydrated: true });
      return;
    }

    set({ user: null, isAuthenticated: false, isHydrated: true });
  }
}));
