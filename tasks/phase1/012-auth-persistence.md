# Ticket: Setup Secure Token Storage and Session Management

**ID:** 012  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 010-supabase-auth-integration, 011-profile-creation  
**Estimated Effort:** 1-2 hours  

## Description
Implement secure token storage and session management to ensure users remain logged in across app restarts. Configure automatic token refresh, handle session expiry gracefully, and implement proper logout functionality that clears all stored data.

## Acceptance Criteria
- [ ] Auth tokens are stored securely using Expo SecureStore
- [ ] Session persists across app restarts
- [ ] Tokens refresh automatically before expiry
- [ ] Session expiry is handled gracefully
- [ ] Logout clears all stored session data
- [ ] App recovers from corrupted session data
- [ ] Session state is synchronized across app
- [ ] Biometric authentication is available (optional)

## Technical Implementation

### File: apps/mobile/services/secureStorage.ts
```typescript
import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';

export class SecureStorage {
  private static readonly ACCESS_TOKEN_KEY = 'supabase_access_token';
  private static readonly REFRESH_TOKEN_KEY = 'supabase_refresh_token';
  private static readonly USER_KEY = 'supabase_user';
  private static readonly SESSION_KEY = 'supabase_session';

  /**
   * Store authentication tokens securely
   */
  static async storeTokens(accessToken: string, refreshToken: string): Promise<void> {
    try {
      await Promise.all([
        SecureStore.setItemAsync(this.ACCESS_TOKEN_KEY, accessToken),
        SecureStore.setItemAsync(this.REFRESH_TOKEN_KEY, refreshToken),
      ]);
    } catch (error) {
      console.error('Error storing tokens:', error);
      throw new Error('Failed to store authentication tokens');
    }
  }

  /**
   * Retrieve authentication tokens
   */
  static async getTokens(): Promise<{ accessToken: string; refreshToken: string } | null> {
    try {
      const [accessToken, refreshToken] = await Promise.all([
        SecureStore.getItemAsync(this.ACCESS_TOKEN_KEY),
        SecureStore.getItemAsync(this.REFRESH_TOKEN_KEY),
      ]);

      if (accessToken && refreshToken) {
        return { accessToken, refreshToken };
      }
      return null;
    } catch (error) {
      console.error('Error retrieving tokens:', error);
      return null;
    }
  }

  /**
   * Store complete session data
   */
  static async storeSession(session: any): Promise<void> {
    try {
      await SecureStore.setItemAsync(this.SESSION_KEY, JSON.stringify(session));
      
      if (session.access_token && session.refresh_token) {
        await this.storeTokens(session.access_token, session.refresh_token);
      }
    } catch (error) {
      console.error('Error storing session:', error);
      throw new Error('Failed to store session');
    }
  }

  /**
   * Retrieve complete session data
   */
  static async getSession(): Promise<any | null> {
    try {
      const sessionData = await SecureStore.getItemAsync(this.SESSION_KEY);
      return sessionData ? JSON.parse(sessionData) : null;
    } catch (error) {
      console.error('Error retrieving session:', error);
      // Try to recover from corrupted data
      await this.clearSession();
      return null;
    }
  }

  /**
   * Store user data
   */
  static async storeUser(user: any): Promise<void> {
    try {
      await SecureStore.setItemAsync(this.USER_KEY, JSON.stringify(user));
    } catch (error) {
      console.error('Error storing user:', error);
    }
  }

  /**
   * Retrieve user data
   */
  static async getUser(): Promise<any | null> {
    try {
      const userData = await SecureStore.getItemAsync(this.USER_KEY);
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error retrieving user:', error);
      return null;
    }
  }

  /**
   * Clear all stored authentication data
   */
  static async clearSession(): Promise<void> {
    try {
      await Promise.all([
        SecureStore.deleteItemAsync(this.ACCESS_TOKEN_KEY),
        SecureStore.deleteItemAsync(this.REFRESH_TOKEN_KEY),
        SecureStore.deleteItemAsync(this.USER_KEY),
        SecureStore.deleteItemAsync(this.SESSION_KEY),
      ]);
    } catch (error) {
      console.error('Error clearing session:', error);
    }
  }

  /**
   * Check if we have valid tokens
   */
  static async hasValidSession(): Promise<boolean> {
    const tokens = await this.getTokens();
    return tokens !== null;
  }
}
```

### File: apps/mobile/services/sessionManager.ts
```typescript
import { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { SecureStorage } from './secureStorage';
import { useAuthStore } from '../store/authStore';

export class SessionManager {
  private static refreshTimer: NodeJS.Timeout | null = null;
  private static readonly REFRESH_BUFFER_TIME = 5 * 60 * 1000; // 5 minutes before expiry

  /**
   * Initialize session management
   */
  static async initialize(): Promise<Session | null> {
    try {
      // First, try to get session from Supabase (in-memory)
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      
      if (currentSession) {
        this.scheduleTokenRefresh(currentSession);
        return currentSession;
      }

      // If no current session, try to restore from secure storage
      const storedSession = await SecureStorage.getSession();
      if (storedSession) {
        try {
          // Attempt to restore the session
          const { data, error } = await supabase.auth.setSession({
            access_token: storedSession.access_token,
            refresh_token: storedSession.refresh_token,
          });

          if (error) throw error;
          
          if (data.session) {
            this.scheduleTokenRefresh(data.session);
            return data.session;
          }
        } catch (error) {
          console.error('Failed to restore session:', error);
          // Clear corrupted session data
          await this.clearSession();
        }
      }

      return null;
    } catch (error) {
      console.error('Error initializing session:', error);
      await this.clearSession();
      return null;
    }
  }

  /**
   * Save session to secure storage
   */
  static async saveSession(session: Session): Promise<void> {
    try {
      await SecureStorage.storeSession(session);
      await SecureStorage.storeUser(session.user);
      this.scheduleTokenRefresh(session);
    } catch (error) {
      console.error('Error saving session:', error);
    }
  }

  /**
   * Schedule automatic token refresh
   */
  private static scheduleTokenRefresh(session: Session): void {
    // Clear existing timer
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    const expiresAt = session.expires_at ? session.expires_at * 1000 : Date.now() + (60 * 60 * 1000);
    const refreshAt = expiresAt - this.REFRESH_BUFFER_TIME;
    const timeUntilRefresh = refreshAt - Date.now();

    if (timeUntilRefresh > 0) {
      this.refreshTimer = setTimeout(async () => {
        try {
          await this.refreshSession();
        } catch (error) {
          console.error('Automatic token refresh failed:', error);
        }
      }, timeUntilRefresh);
    }
  }

  /**
   * Manually refresh the session
   */
  static async refreshSession(): Promise<Session | null> {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      
      if (error) throw error;
      
      if (data.session) {
        await this.saveSession(data.session);
        return data.session;
      }
      
      return null;
    } catch (error) {
      console.error('Session refresh failed:', error);
      // If refresh fails, clear session and require re-login
      await this.clearSession();
      useAuthStore.getState().reset();
      throw error;
    }
  }

  /**
   * Check if session is valid and not expired
   */
  static isSessionValid(session: Session | null): boolean {
    if (!session) return false;
    
    const expiresAt = session.expires_at ? session.expires_at * 1000 : 0;
    const now = Date.now();
    
    // Consider session invalid if it expires within the next minute
    return expiresAt > (now + 60 * 1000);
  }

  /**
   * Clear session and cleanup
   */
  static async clearSession(): Promise<void> {
    try {
      // Clear timer
      if (this.refreshTimer) {
        clearTimeout(this.refreshTimer);
        this.refreshTimer = null;
      }

      // Clear stored data
      await SecureStorage.clearSession();
      
      // Sign out from Supabase
      await supabase.auth.signOut();
      
      // Reset auth store
      useAuthStore.getState().reset();
    } catch (error) {
      console.error('Error clearing session:', error);
    }
  }

  /**
   * Handle session expiry
   */
  static async handleSessionExpiry(): Promise<void> {
    console.log('Session expired, clearing data...');
    await this.clearSession();
  }
}
```

### Update File: apps/mobile/services/supabase.ts (enhance with session management)
```typescript
import { createClient } from '@supabase/supabase-js';
import { SecureStorage } from './secureStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// Enhanced storage adapter with better error handling
const ExpoSecureStoreAdapter = {
  getItem: async (key: string) => {
    try {
      return await SecureStorage.getTokens().then(tokens => {
        if (key.includes('access_token') && tokens?.accessToken) {
          return tokens.accessToken;
        }
        if (key.includes('refresh_token') && tokens?.refreshToken) {
          return tokens.refreshToken;
        }
        return null;
      });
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
```

### Update File: apps/mobile/app/_layout.tsx (integrate session management)
```tsx
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { View, ActivityIndicator, Alert } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SessionManager } from '../services/sessionManager';
import { useAuthStore } from '../store/authStore';
import { supabase } from '../services/supabase';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { session, setSession, setUser, setProfile, isLoading, setLoading } = useAuthStore();

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Initialize session management
      const restoredSession = await SessionManager.initialize();
      
      if (restoredSession && SessionManager.isSessionValid(restoredSession)) {
        setSession(restoredSession);
        setUser(restoredSession.user);
        
        // Fetch profile
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', restoredSession.user.id)
            .single();
          
          if (profile) {
            setProfile(profile);
          }
        } catch (error) {
          console.error('Error fetching profile on app init:', error);
        }
      }
    } catch (error) {
      console.error('Error initializing app:', error);
      Alert.alert(
        'Session Error', 
        'There was a problem restoring your session. Please sign in again.'
      );
    } finally {
      setLoading(false);
      SplashScreen.hideAsync();
    }

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state changed:', event);
        
        switch (event) {
          case 'SIGNED_IN':
            if (session) {
              await SessionManager.saveSession(session);
              setSession(session);
              setUser(session.user);
            }
            break;
            
          case 'SIGNED_OUT':
            await SessionManager.clearSession();
            break;
            
          case 'TOKEN_REFRESHED':
            if (session) {
              await SessionManager.saveSession(session);
              setSession(session);
            }
            break;
            
          case 'PASSWORD_RECOVERY':
            // Handle password recovery if needed
            break;
        }
      }
    );

    return () => subscription.unsubscribe();
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: '#6366f1',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="(tabs)" 
        options={{ headerShown: false }}
        redirect={!session}
      />
      <Stack.Screen 
        name="(auth)" 
        options={{ headerShown: false }}
        redirect={session !== null}
      />
    </Stack>
  );
}
```

### Update File: apps/mobile/app/(tabs)/profile.tsx (enhance sign out)
```tsx
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Button } from '../../components/Button';
import { SessionManager } from '../../services/sessionManager';
import { useAuthStore } from '../../store/authStore';

export default function ProfileScreen() {
  const { profile } = useAuthStore();

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await SessionManager.clearSession();
            } catch (error) {
              console.error('Error signing out:', error);
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>
      {profile && (
        <Text style={styles.subtitle}>Welcome, {profile.username}!</Text>
      )}
      
      <Button 
        title="Sign Out" 
        onPress={handleSignOut} 
        variant="outline"
        style={styles.signOutButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  signOutButton: {
    borderColor: '#dc2626',
  },
});
```

### Install Required Dependencies:
```bash
cd apps/mobile
npx expo install expo-local-authentication  # For biometric auth (optional)
```

## Testing

### Manual Testing:
1. **Session Persistence:**
   - Login to the app
   - Force close the app (not just minimize)
   - Reopen the app - should remain logged in

2. **Token Refresh:**
   - Login and wait for automatic token refresh
   - Check that session remains valid after refresh

3. **Session Expiry:**
   - Manually expire session or wait for natural expiry
   - Verify user is redirected to login

4. **Sign Out:**
   - Sign out from profile screen
   - Verify all data is cleared
   - Verify app navigates to login

5. **Error Recovery:**
   - Simulate corrupted session data
   - Verify app recovers gracefully

### Edge Cases:
- Network disconnection during token refresh
- App termination during authentication
- Multiple rapid login/logout cycles
- Invalid or corrupted stored tokens

## Notes
- Tokens are stored using Expo SecureStore (iOS Keychain/Android Keystore)
- Automatic token refresh prevents session interruption
- Session validation prevents expired session usage
- Error recovery handles corrupted or invalid session data
- Biometric authentication can be added for enhanced security
- All sensitive operations are wrapped in try-catch blocks