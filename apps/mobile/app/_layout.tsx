import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { View, ActivityIndicator, Alert } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SessionManager } from '../services/sessionManager';
import { useAuthStore } from '../store/authStore';
import { supabase } from '../services/supabase';

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { session, setSession, setUser, setProfile, isLoading, setLoading } = useAuthStore();
  const router = useRouter();
  const segments = useSegments();
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    initializeApp();
  }, []);

  // Handle navigation based on auth state
  useEffect(() => {
    // Don't navigate while still loading or if we don't have segments yet
    if (isLoading || !segments || segments.length < 1) {
      console.log('[Navigation] Waiting - loading:', isLoading, 'segments:', segments);
      return;
    }
    
    // Small delay to ensure auth state is settled
    const timeoutId = setTimeout(() => {
      console.log('[Navigation] Processing navigation after delay');

      const inAuthGroup = segments[0] === '(auth)';
      const inTabsGroup = segments[0] === '(tabs)';
      
      console.log('[Navigation] Current segments:', segments);
      console.log('[Navigation] Has session:', !!session);
      console.log('[Navigation] In auth group:', inAuthGroup);
      console.log('[Navigation] In tabs group:', inTabsGroup);

      // Only navigate if we're in a recognized route group
      if (!inAuthGroup && !inTabsGroup) {
        console.log('[Navigation] Not in recognized route, waiting...');
        return;
      }

      if (session && inAuthGroup) {
        // User is signed in but on auth screen, redirect to app
        console.log('[Navigation] Redirecting to app');
        router.replace('/(tabs)');
      } else if (!session && !inAuthGroup && inTabsGroup) {
        // User is not signed in but on app screen, redirect to auth
        console.log('[Navigation] Redirecting to auth');
        router.replace('/(auth)');
      }
    }, 100); // 100ms delay
    
    return () => clearTimeout(timeoutId);
  }, [session, segments, isLoading]);

  const initializeApp = async () => {
    try {
      console.log('[App] Starting initialization...');
      // Initialize session management
      const restoredSession = await SessionManager.initialize();
      console.log('[App] Session restoration result:', !!restoredSession);
      
      if (restoredSession && SessionManager.isSessionValid(restoredSession)) {
        console.log('[App] Valid session found, setting auth state');
        setSession(restoredSession);
        setUser(restoredSession.user);
        // Set initialized immediately when session is restored
        console.log('[App] Setting isInitialized = true (session restored)');
        setIsInitialized(true);
        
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
      } else {
        // No valid session found, allow navigation to auth
        console.log('[App] No valid session found, setting isInitialized = true (no session)');
        setIsInitialized(true);
      }
    } catch (error) {
      console.error('Error initializing app:', error);
      Alert.alert(
        'Session Error', 
        'There was a problem restoring your session. Please sign in again.'
      );
      setIsInitialized(true); // Allow navigation even if there's an error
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
              console.log('[App] SIGNED_IN event - setting session and isInitialized = true');
              await SessionManager.saveSession(session);
              setSession(session);
              setUser(session.user);
              // Ensure navigation can proceed after sign in
              setIsInitialized(true);
            }
            break;
            
          case 'SIGNED_OUT':
            await SessionManager.clearSession();
            // Ensure navigation can proceed after sign out
            setIsInitialized(true);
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
      initialRouteName={session ? "(tabs)" : "(auth)"}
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
      />
      <Stack.Screen 
        name="(auth)" 
        options={{ headerShown: false }}
      />
    </Stack>
  );
}