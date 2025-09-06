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