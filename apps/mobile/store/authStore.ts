import { create } from 'zustand';
import { User, Session } from '@supabase/supabase-js';
import { Profile } from '@dcide/shared';

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setLoading: (loading: boolean) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  profile: null,
  isLoading: true,
  setUser: (user) => {
    console.log('[AuthStore] Setting user:', user ? 'User set' : 'User cleared');
    set({ user });
  },
  setSession: (session) => {
    console.log('[AuthStore] Setting session:', session ? `Session set (expires: ${session.expires_at})` : 'Session cleared');
    set({ session });
  },
  setProfile: (profile) => {
    console.log('[AuthStore] Setting profile:', profile ? 'Profile set' : 'Profile cleared');
    set({ profile });
  },
  setLoading: (isLoading) => {
    console.log('[AuthStore] Setting loading:', isLoading);
    set({ isLoading });
  },
  reset: () => {
    console.log('[AuthStore] Resetting all auth state');
    set({ user: null, session: null, profile: null });
  },
}));