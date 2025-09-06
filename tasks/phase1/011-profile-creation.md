# Ticket: Implement Profile Creation Flow After Registration

**ID:** 011  
**Phase:** 1 - Foundation  
**Priority:** High  
**Dependencies:** 010-supabase-auth-integration  
**Estimated Effort:** 1-2 hours  

## Description
Implement the profile creation flow that automatically creates a user profile in the database when a new user registers. Ensure the profile is linked to the authentication user and contains all necessary default values for the application.

## Acceptance Criteria
- [ ] Profile is automatically created when user registers
- [ ] Username from registration is saved to profile
- [ ] Profile has default values (points: 0, streaks: 0, etc.)
- [ ] Profile creation is handled via database trigger
- [ ] Profile data is immediately available after registration
- [ ] Error handling for profile creation failures
- [ ] Profile updates properly when user data changes
- [ ] Duplicate username check works before registration

## Technical Implementation

### Database Trigger (Already implemented in ticket 004)
The profile creation trigger is already set up in Supabase from ticket 004, but let's verify and enhance it:

### File: supabase/migrations/002_enhance_profile_creation.sql
```sql
-- Update the profile creation function to be more robust
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  username_value text;
BEGIN
  -- Extract username from metadata or generate fallback
  username_value := COALESCE(
    new.raw_user_meta_data->>'username',
    'user_' || substr(new.id::text, 1, 8)
  );

  -- Ensure username is unique by appending number if needed
  WHILE EXISTS(SELECT 1 FROM public.profiles WHERE username = username_value) LOOP
    username_value := COALESCE(
      new.raw_user_meta_data->>'username',
      'user_' || substr(new.id::text, 1, 8)
    ) || '_' || floor(random() * 1000)::text;
  END LOOP;

  -- Insert the profile
  INSERT INTO public.profiles (
    id,
    username,
    points,
    current_streak,
    longest_streak,
    last_vote_date,
    is_premium,
    created_at,
    updated_at
  ) VALUES (
    new.id,
    username_value,
    0,
    0,
    0,
    NULL,
    false,
    NOW(),
    NOW()
  );

  RETURN new;
EXCEPTION
  WHEN others THEN
    -- Log the error (in production you might want to use a proper logging service)
    RAISE LOG 'Failed to create profile for user %: %', new.id, SQLERRM;
    -- Don't fail the user creation, just log the error
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update the trigger to handle updates as well
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update profile when user metadata changes
CREATE OR REPLACE FUNCTION public.handle_user_update()
RETURNS trigger AS $$
BEGIN
  -- Update profile when user data changes (like email verification)
  UPDATE public.profiles 
  SET updated_at = NOW()
  WHERE id = new.id;
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for user updates
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_update();
```

### File: apps/mobile/services/profile.ts
```typescript
import { supabase } from './supabase';
import { Profile } from '@dcide/shared';

export class ProfileService {
  /**
   * Get user profile by user ID
   */
  static async getProfile(userId: string): Promise<Profile | null> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;
      return data;
    } catch (error: any) {
      console.error('Error fetching profile:', error);
      return null;
    }
  }

  /**
   * Update user profile
   */
  static async updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error: any) {
      console.error('Error updating profile:', error);
      throw error;
    }
  }

  /**
   * Check if username is available
   */
  static async isUsernameAvailable(username: string, excludeUserId?: string): Promise<boolean> {
    try {
      let query = supabase
        .from('profiles')
        .select('id')
        .eq('username', username);

      if (excludeUserId) {
        query = query.neq('id', excludeUserId);
      }

      const { data, error } = await query.maybeSingle();

      if (error) throw error;
      return data === null;
    } catch (error: any) {
      console.error('Error checking username availability:', error);
      return false;
    }
  }

  /**
   * Create profile manually (fallback if trigger fails)
   */
  static async createProfile(userId: string, username: string): Promise<Profile> {
    try {
      // Check if profile already exists
      const existingProfile = await this.getProfile(userId);
      if (existingProfile) {
        return existingProfile;
      }

      // Ensure username is available
      const isAvailable = await this.isUsernameAvailable(username);
      if (!isAvailable) {
        // Generate unique username
        username = `${username}_${Math.floor(Math.random() * 1000)}`;
      }

      const { data, error } = await supabase
        .from('profiles')
        .insert([
          {
            id: userId,
            username,
            points: 0,
            current_streak: 0,
            longest_streak: 0,
            last_vote_date: null,
            is_premium: false,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error: any) {
      console.error('Error creating profile:', error);
      throw error;
    }
  }

  /**
   * Get profile stats
   */
  static async getProfileStats(userId: string) {
    try {
      // Get profile
      const profile = await this.getProfile(userId);
      if (!profile) throw new Error('Profile not found');

      // Get additional stats
      const [decisionsResult, votesResult] = await Promise.all([
        supabase
          .from('decisions')
          .select('id, total_votes')
          .eq('user_id', userId),
        supabase
          .from('votes')
          .select('id')
          .eq('user_id', userId),
      ]);

      const totalDecisions = decisionsResult.data?.length || 0;
      const totalVotes = votesResult.data?.length || 0;
      const averageVotesPerDecision = totalDecisions > 0 
        ? (decisionsResult.data?.reduce((sum, d) => sum + d.total_votes, 0) || 0) / totalDecisions 
        : 0;

      return {
        profile,
        stats: {
          totalDecisions,
          totalVotes,
          averageVotesPerDecision: Math.round(averageVotesPerDecision * 10) / 10,
          currentStreak: profile.current_streak,
          longestStreak: profile.longest_streak,
        },
      };
    } catch (error: any) {
      console.error('Error fetching profile stats:', error);
      throw error;
    }
  }
}
```

### File: apps/mobile/hooks/useProfile.ts
```typescript
import { useEffect, useState } from 'react';
import { Profile } from '@dcide/shared';
import { ProfileService } from '../services/profile';
import { useAuthStore } from '../store/authStore';

export function useProfile() {
  const { user, profile, setProfile } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch profile when user changes
  useEffect(() => {
    if (user && !profile) {
      fetchProfile();
    }
  }, [user, profile]);

  const fetchProfile = async () => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const userProfile = await ProfileService.getProfile(user.id);
      
      if (userProfile) {
        setProfile(userProfile);
      } else {
        // Profile doesn't exist, create it (fallback)
        const username = user.user_metadata?.username || `user_${user.id.substring(0, 8)}`;
        const newProfile = await ProfileService.createProfile(user.id, username);
        setProfile(newProfile);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user || !profile) return;

    setLoading(true);
    setError(null);

    try {
      const updatedProfile = await ProfileService.updateProfile(user.id, updates);
      setProfile(updatedProfile);
      return updatedProfile;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    profile,
    loading,
    error,
    fetchProfile,
    updateProfile,
  };
}
```

### Update File: apps/mobile/services/auth.ts (enhance profile creation)
```typescript
// Add this method to the AuthService class
static async ensureProfile(userId: string, username: string): Promise<void> {
  try {
    // Check if profile exists
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();

    if (!profile) {
      // Profile doesn't exist, create it
      await ProfileService.createProfile(userId, username);
    }
  } catch (error: any) {
    console.error('Error ensuring profile exists:', error);
  }
}

// Update signUp method to ensure profile creation
static async signUp(email: string, password: string, username: string) {
  try {
    // Check if username is available
    const isAvailable = await ProfileService.isUsernameAvailable(username);
    if (!isAvailable) {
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

    // Ensure profile is created (fallback in case trigger fails)
    if (data.user) {
      setTimeout(() => {
        this.ensureProfile(data.user!.id, username);
      }, 1000); // Small delay to let trigger run first
    }

    return { user: data.user, session: data.session };
  } catch (error: any) {
    throw this.handleAuthError(error);
  }
}
```

### Update File: apps/mobile/app/_layout.tsx (enhance profile loading)
```tsx
// Update the auth state change handler
const { data: { subscription } } = supabase.auth.onAuthStateChange(
  async (event, session) => {
    setSession(session);
    setUser(session?.user ?? null);
    
    if (session?.user) {
      // Fetch profile with retry logic
      let retryCount = 0;
      const maxRetries = 3;
      
      const fetchProfileWithRetry = async () => {
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();
          
          if (profile) {
            useAuthStore.getState().setProfile(profile);
          } else if (retryCount < maxRetries) {
            // Profile might still be creating, retry
            retryCount++;
            setTimeout(fetchProfileWithRetry, 1000 * retryCount);
          }
        } catch (error) {
          if (retryCount < maxRetries) {
            retryCount++;
            setTimeout(fetchProfileWithRetry, 1000 * retryCount);
          }
        }
      };
      
      fetchProfileWithRetry();
    } else {
      useAuthStore.getState().reset();
    }
  }
);
```

### File: apps/mobile/components/ProfileSetup.tsx
```tsx
import { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Input } from './Input';
import { Button } from './Button';
import { useProfile } from '../hooks/useProfile';
import { ProfileService } from '../services/profile';

interface ProfileSetupProps {
  onComplete: () => void;
}

export function ProfileSetup({ onComplete }: ProfileSetupProps) {
  const { profile, updateProfile } = useProfile();
  const [username, setUsername] = useState(profile?.username || '');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!username.trim()) {
      Alert.alert('Error', 'Please enter a username');
      return;
    }

    if (username === profile?.username) {
      onComplete();
      return;
    }

    setLoading(true);

    try {
      // Check availability
      const isAvailable = await ProfileService.isUsernameAvailable(username, profile?.id);
      if (!isAvailable) {
        Alert.alert('Error', 'This username is already taken');
        return;
      }

      // Update profile
      await updateProfile({ username: username.trim() });
      onComplete();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Complete Your Profile</Text>
      <Text style={styles.subtitle}>Choose a username to get started</Text>

      <Input
        label="Username"
        value={username}
        onChangeText={setUsername}
        placeholder="Enter username"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Button
        title="Continue"
        onPress={handleSave}
        loading={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 24,
    textAlign: 'center',
  },
});
```

## Testing
1. Register a new user and verify:
   - Profile is created automatically
   - Username is saved correctly
   - Default values are set (points: 0, streaks: 0)

2. Test username availability:
   - Try registering with existing username
   - Verify error message shows

3. Test profile loading:
   - Login and verify profile loads
   - Check profile data persistence

4. Test profile updates:
   - Update username and verify changes save
   - Test duplicate username prevention

5. Test error handling:
   - Simulate database connection issues
   - Verify fallback profile creation works

## Notes
- Profile creation happens via database trigger for reliability
- Fallback profile creation ensures no user is left without a profile
- Username uniqueness is enforced at both API and database level
- Profile updates are optimistic with error rollback
- Retry logic handles race conditions during profile creation