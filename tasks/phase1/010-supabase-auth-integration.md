# Ticket: Integrate Supabase Auth with the App

**ID:** 010  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 004-setup-supabase, 009-auth-screens-ui  
**Estimated Effort:** 2-3 hours  

## Description
Connect the authentication UI to Supabase Auth service. Implement email/password authentication, social auth (Google and Apple), password reset functionality, and handle auth state changes throughout the app.

## Acceptance Criteria
- [ ] Users can register with email and password
- [ ] Users can login with email and password
- [ ] Google OAuth authentication works
- [ ] Apple Sign In works (iOS)
- [ ] Password reset emails are sent
- [ ] Auth errors are handled gracefully
- [ ] Session is maintained across app restarts
- [ ] Sign out functionality works
- [ ] Auth state updates trigger navigation changes
- [ ] Username is saved to profile during registration

## Technical Implementation

### File: apps/mobile/services/auth.ts
```typescript
import { supabase } from './supabase';
import { Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { ERROR_MESSAGES } from '@dcide/shared';

// For social auth redirect
WebBrowser.maybeCompleteAuthSession();

interface AuthError {
  message: string;
  code?: string;
}

export class AuthService {
  /**
   * Register a new user with email and password
   */
  static async signUp(email: string, password: string, username: string) {
    try {
      // Check if username is available
      const { data: existingUser } = await supabase
        .from('profiles')
        .select('username')
        .eq('username', username)
        .single();

      if (existingUser) {
        throw new Error(ERROR_MESSAGES.USERNAME_TAKEN);
      }

      // Create auth user
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
          },
        },
      });

      if (error) throw error;

      return { user: data.user, session: data.session };
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign in with email and password
   */
  static async signIn(email: string, password: string) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      return { user: data.user, session: data.session };
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign in with Google
   */
  static async signInWithGoogle() {
    try {
      const redirectUrl = makeRedirectUri({
        scheme: 'dcide',
        path: 'auth/callback',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;

      // Open browser for OAuth flow
      const res = await WebBrowser.openAuthSessionAsync(
        data?.url ?? '',
        redirectUrl
      );

      if (res.type === 'success') {
        const { url } = res;
        await this.handleOAuthCallback(url);
      }
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign in with Apple (iOS only)
   */
  static async signInWithApple(identityToken: string, fullName?: { givenName?: string; familyName?: string }) {
    try {
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: identityToken,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) throw error;

      return { user: data.user, session: data.session };
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Handle OAuth callback
   */
  static async handleOAuthCallback(url: string) {
    const params = new URLSearchParams(url.split('#')[1]);
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');

    if (access_token && refresh_token) {
      const { data, error } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (error) throw error;
      return data;
    }
  }

  /**
   * Send password reset email
   */
  static async resetPassword(email: string) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'dcide://reset-password',
      });

      if (error) throw error;
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Update password (after reset)
   */
  static async updatePassword(newPassword: string) {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign out current user
   */
  static async signOut() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Get current session
   */
  static async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  /**
   * Get current user
   */
  static async getCurrentUser() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  }

  /**
   * Handle auth errors consistently
   */
  private static handleAuthError(error: AuthError): Error {
    let message = ERROR_MESSAGES.NETWORK_ERROR;

    if (error.message) {
      if (error.message.includes('Invalid login credentials')) {
        message = ERROR_MESSAGES.INVALID_CREDENTIALS;
      } else if (error.message.includes('User already registered')) {
        message = 'An account already exists with this email';
      } else if (error.message.includes('Username')) {
        message = error.message;
      } else {
        message = error.message;
      }
    }

    return new Error(message);
  }
}
```

### File: apps/mobile/hooks/useAuth.ts
```typescript
import { useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  return {
    user,
    session,
    loading,
    isAuthenticated: !!session,
  };
}
```

### File: apps/mobile/app/(auth)/login.tsx (update auth implementation)
```tsx
// Update the onSubmit function
const onSubmit = async (data: LoginForm) => {
  setLoading(true);
  try {
    await AuthService.signIn(data.email, data.password);
    // Navigation handled by auth state listener in _layout.tsx
  } catch (error: any) {
    Alert.alert('Error', error.message);
  } finally {
    setLoading(false);
  }
};

// Update handleGoogleSignIn
const handleGoogleSignIn = async () => {
  try {
    await AuthService.signInWithGoogle();
  } catch (error: any) {
    Alert.alert('Error', error.message);
  }
};

// Update handleAppleSignIn
const handleAppleSignIn = async () => {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      ],
    });
    
    await AuthService.signInWithApple(
      credential.identityToken!,
      credential.fullName ?? undefined
    );
  } catch (e: any) {
    if (e.code !== 'ERR_REQUEST_CANCELED') {
      Alert.alert('Error', 'Apple Sign In failed');
    }
  }
};
```

### File: apps/mobile/app/(auth)/register.tsx (update auth implementation)
```tsx
// Update the onSubmit function
const onSubmit = async (data: RegisterForm) => {
  setLoading(true);
  try {
    await AuthService.signUp(data.email, data.password, data.username);
    Alert.alert(
      'Success!',
      'Your account has been created. Please check your email to verify your account.',
      [{ text: 'OK', onPress: () => router.push('/(auth)/login') }]
    );
  } catch (error: any) {
    Alert.alert('Error', error.message);
  } finally {
    setLoading(false);
  }
};
```

### File: apps/mobile/app/(auth)/forgot.tsx (update auth implementation)
```tsx
// Update the onSubmit function
const onSubmit = async (data: ForgotForm) => {
  setLoading(true);
  try {
    await AuthService.resetPassword(data.email);
    Alert.alert(
      'Check Your Email',
      'If an account exists with this email, we\'ve sent password reset instructions.',
      [{ text: 'OK', onPress: () => router.back() }]
    );
  } catch (error: any) {
    Alert.alert('Error', error.message);
  } finally {
    setLoading(false);
  }
};
```

### File: apps/mobile/store/authStore.ts
```typescript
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
  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  setLoading: (isLoading) => set({ isLoading }),
  reset: () => set({ user: null, session: null, profile: null }),
}));
```

### Install Required Packages:
```bash
cd apps/mobile
npm install zustand
npx expo install expo-web-browser expo-auth-session
```

### Update File: apps/mobile/app/_layout.tsx (update auth state management)
```tsx
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { supabase } from '../services/supabase';
import { useAuthStore } from '../store/authStore';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { session, setSession, setUser, isLoading, setLoading } = useAuthStore();

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      SplashScreen.hideAsync();
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Fetch profile if authenticated
        if (session?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();
          
          if (profile) {
            useAuthStore.getState().setProfile(profile);
          }
        } else {
          useAuthStore.getState().reset();
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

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

## Testing
1. Test user registration:
   - Register with email/password
   - Check username is saved
   - Verify email confirmation (if enabled)

2. Test login:
   - Login with correct credentials
   - Try invalid credentials
   - Verify navigation to tabs

3. Test social auth:
   - Google sign in (requires setup in Google Cloud Console)
   - Apple sign in (iOS only, requires Apple Developer account)

4. Test password reset:
   - Request reset email
   - Check email delivery

5. Test session persistence:
   - Login and restart app
   - Verify still logged in

6. Test sign out:
   - Sign out from profile
   - Verify navigation to login

## Notes
- Social auth requires additional setup in provider consoles
- Apple Sign In requires Apple Developer account
- Email confirmation can be disabled for development
- Auth errors are handled with user-friendly messages
- Session tokens are stored securely using Expo SecureStore