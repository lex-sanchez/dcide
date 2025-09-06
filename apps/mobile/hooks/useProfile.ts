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