# Ticket: Setup Expo Router and Basic Navigation

**ID:** 008  
**Phase:** 1 - Foundation  
**Priority:** High  
**Dependencies:** 001-init-monorepo, 003-init-expo, 007-shared-types  
**Estimated Effort:** 1-2 hours  

## Description
Set up Expo Router for file-based navigation and create the basic navigation structure for the app. This includes setting up the tab navigator, stack navigators, and placeholder screens for all major app sections.

## Acceptance Criteria
- [ ] Expo Router is properly configured
- [ ] Tab navigation is set up with proper icons
- [ ] Authentication flow navigation is separated
- [ ] Deep linking is configured
- [ ] Navigation guards for authenticated routes
- [ ] All main screens have placeholder components
- [ ] Navigation transitions are smooth
- [ ] TypeScript types for navigation are configured

## Technical Implementation

### Steps:
1. Configure Expo Router layout structure
2. Create tab navigator with main sections
3. Set up auth flow navigation
4. Create placeholder screens
5. Configure deep linking
6. Add navigation guards
7. Style navigation components

### File Structure:
```
apps/mobile/app/
├── (auth)/
│   ├── _layout.tsx       # Auth stack layout
│   ├── login.tsx         # Login screen
│   ├── register.tsx      # Register screen
│   └── forgot.tsx        # Forgot password screen
├── (tabs)/
│   ├── _layout.tsx       # Tab navigator layout
│   ├── index.tsx         # Home/Voting screen
│   ├── create.tsx        # Create decision screen
│   ├── decisions.tsx     # My decisions screen
│   └── profile.tsx       # Profile screen
├── _layout.tsx           # Root layout
├── +not-found.tsx        # 404 screen
└── [...missing].tsx      # Catch-all route
```

### File: apps/mobile/app/_layout.tsx
```tsx
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { supabase } from '../services/supabase';
import { Session } from '@supabase/supabase-js';

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsLoading(false);
      SplashScreen.hideAsync();
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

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

### File: apps/mobile/app/(tabs)/_layout.tsx
```tsx
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#6366f1',
        tabBarInactiveTintColor: 'gray',
        tabBarStyle: {
          paddingBottom: 5,
          height: 60,
        },
        headerStyle: {
          backgroundColor: '#6366f1',
        },
        headerTintColor: '#fff',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Vote',
          tabBarLabel: 'Vote',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkmark-circle" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarLabel: 'Create',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="decisions"
        options={{
          title: 'My Decisions',
          tabBarLabel: 'Decisions',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list-circle" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-circle" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
```

### File: apps/mobile/app/(tabs)/index.tsx
```tsx
import { View, Text, StyleSheet } from 'react-native';

export default function VoteScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Voting Screen</Text>
      <Text style={styles.subtitle}>Swipe to vote on decisions</Text>
      {/* Voting interface will be implemented in Phase 2 */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
});
```

### File: apps/mobile/app/(tabs)/create.tsx
```tsx
import { View, Text, StyleSheet } from 'react-native';

export default function CreateScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create Decision</Text>
      <Text style={styles.subtitle}>Ask the community for help</Text>
      {/* Create form will be implemented in Phase 3 */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
});
```

### File: apps/mobile/app/(tabs)/decisions.tsx
```tsx
import { View, Text, StyleSheet } from 'react-native';

export default function DecisionsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Decisions</Text>
      <Text style={styles.subtitle}>View your created decisions</Text>
      {/* Decisions list will be implemented in Phase 3 */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
});
```

### File: apps/mobile/app/(tabs)/profile.tsx
```tsx
import { View, Text, StyleSheet, Button } from 'react-native';
import { supabase } from '../../services/supabase';

export default function ProfileScreen() {
  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.subtitle}>Your stats and settings</Text>
      {/* Profile details will be implemented in Phase 4 */}
      
      <Button title="Sign Out" onPress={handleSignOut} color="#dc2626" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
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
});
```

### File: apps/mobile/app/(auth)/_layout.tsx
```tsx
import { Stack } from 'expo-router';

export default function AuthLayout() {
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
        name="login" 
        options={{ 
          title: 'Sign In',
          headerBackVisible: false 
        }} 
      />
      <Stack.Screen 
        name="register" 
        options={{ title: 'Create Account' }} 
      />
      <Stack.Screen 
        name="forgot" 
        options={{ title: 'Reset Password' }} 
      />
    </Stack>
  );
}
```

### File: apps/mobile/app/(auth)/login.tsx
```tsx
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Link } from 'expo-router';

export default function LoginScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome Back!</Text>
      <Text style={styles.subtitle}>Sign in to continue</Text>
      {/* Login form will be implemented in ticket 010 */}
      
      <View style={styles.links}>
        <Link href="/(auth)/register" asChild>
          <TouchableOpacity>
            <Text style={styles.link}>Don't have an account? Sign Up</Text>
          </TouchableOpacity>
        </Link>
        
        <Link href="/(auth)/forgot" asChild>
          <TouchableOpacity>
            <Text style={styles.link}>Forgot Password?</Text>
          </TouchableOpacity>
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  links: {
    marginTop: 20,
    gap: 15,
  },
  link: {
    color: '#6366f1',
    fontSize: 14,
    textAlign: 'center',
  },
});
```

### File: apps/mobile/app/+not-found.tsx
```tsx
import { View, Text, StyleSheet } from 'react-native';
import { Link } from 'expo-router';

export default function NotFoundScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>404</Text>
      <Text style={styles.subtitle}>This screen doesn't exist.</Text>
      <Link href="/" style={styles.link}>
        Go to home screen
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  link: {
    color: '#6366f1',
    fontSize: 16,
  },
});
```

### Install Required Packages:
```bash
cd apps/mobile
npx expo install @expo/vector-icons
```

## Testing
- Run `npm run dev` from root
- App should show login screen if not authenticated
- After auth (to be implemented), should show tab navigation
- All navigation transitions should be smooth
- Deep linking should work: `npx uri-scheme open dcide:// --ios`

## Notes
- Expo Router provides file-based routing like Next.js
- Navigation guards prevent unauthorized access
- Tab icons use Ionicons from @expo/vector-icons
- Auth state is managed at the root level
- Deep linking scheme is configured in app.json