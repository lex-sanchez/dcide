import { createClient } from '@supabase/supabase-js';
import { SecureStorage } from './secureStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// Enhanced storage adapter with better error handling
const ExpoSecureStoreAdapter = {
  getItem: async (key: string) => {
    try {
      const tokens = await SecureStorage.getTokens();
      if (key.includes('access_token') && tokens?.accessToken) {
        return tokens.accessToken;
      }
      if (key.includes('refresh_token') && tokens?.refreshToken) {
        return tokens.refreshToken;
      }
      return null;
    } catch (error) {
      console.error('Error getting item from secure storage:', error);
      return null;
    }
  },
  
  setItem: async (key: string, value: string) => {
    try {
      // Store tokens when they're updated
      if (key.includes('access_token') || key.includes('refresh_token')) {
        const tokens = await SecureStorage.getTokens();
        if (key.includes('access_token')) {
          await SecureStorage.storeTokens(value, tokens?.refreshToken || '');
        } else {
          await SecureStorage.storeTokens(tokens?.accessToken || '', value);
        }
      }
    } catch (error) {
      console.error('Error setting item in secure storage:', error);
    }
  },
  
  removeItem: async (key: string) => {
    try {
      if (key.includes('access_token') || key.includes('refresh_token')) {
        await SecureStorage.clearSession();
      }
    } catch (error) {
      console.error('Error removing item from secure storage:', error);
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});