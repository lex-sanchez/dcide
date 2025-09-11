import { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '../supabase-admin';

export interface StreakUpdateResult {
  userId: string;
  previousStreak: number;
  newStreak: number;
  longestStreak: number;
  streakBroken: boolean;
  bonusAwarded: boolean;
}

/**
 * Middleware to update user streaks in real-time
 * This should be called whenever a user performs an action that affects their streak
 */
export class StreakMiddleware {
  /**
   * Update streak when user votes
   */
  async updateStreakOnVote(userId: string): Promise<StreakUpdateResult> {
    const today = new Date().toISOString().split('T')[0];
    
    // Get current streak info
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('current_streak, longest_streak, last_vote_date')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      throw new Error(`Failed to fetch user profile: ${error?.message}`);
    }

    // If already voted today, no update needed
    if (profile.last_vote_date === today) {
      return {
        userId,
        previousStreak: profile.current_streak,
        newStreak: profile.current_streak,
        longestStreak: profile.longest_streak,
        streakBroken: false,
        bonusAwarded: false
      };
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    let newStreak = 1;
    let streakBroken = false;
    
    // Check if this continues a streak
    if (profile.last_vote_date === yesterdayStr) {
      // Consecutive day - continue streak
      newStreak = profile.current_streak + 1;
    } else if (profile.current_streak > 0) {
      // Gap in voting - streak broken
      streakBroken = true;
      newStreak = 1;
    }

    const newLongestStreak = Math.max(profile.longest_streak || 0, newStreak);

    // Update profile with new streak info
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        current_streak: newStreak,
        longest_streak: newLongestStreak,
        last_vote_date: today,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    if (updateError) {
      throw new Error(`Failed to update streak: ${updateError.message}`);
    }

    // Update user_streaks table
    await this.updateUserStreaksTable(userId, newStreak, newLongestStreak, today, streakBroken);

    // Check if bonus points should be awarded
    const bonusAwarded = await this.checkAndAwardStreakBonus(userId, newStreak);

    console.log(`[StreakMiddleware] Updated streak for user ${userId}: ${profile.current_streak} -> ${newStreak}`);

    return {
      userId,
      previousStreak: profile.current_streak,
      newStreak,
      longestStreak: newLongestStreak,
      streakBroken,
      bonusAwarded
    };
  }

  /**
   * Check and reset broken streaks
   * This should be called periodically (e.g., daily cron job)
   */
  async checkAndResetBrokenStreaks(): Promise<number> {
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const twoDaysAgoStr = twoDaysAgo.toISOString().split('T')[0];

    // Find users who haven't voted in 2+ days but still have an active streak
    const { data: users, error } = await supabase
      .from('profiles')
      .select('id, current_streak, last_vote_date')
      .gt('current_streak', 0)
      .lte('last_vote_date', twoDaysAgoStr);

    if (error) {
      console.error('[StreakMiddleware] Error finding broken streaks:', error);
      return 0;
    }

    let resetCount = 0;

    for (const user of users || []) {
      try {
        // Reset streak in profiles table
        await supabase
          .from('profiles')
          .update({ 
            current_streak: 0,
            updated_at: new Date().toISOString()
          })
          .eq('id', user.id);

        // Update user_streaks table
        await supabase
          .from('user_streaks')
          .update({ 
            current_streak: 0,
            streak_broken_date: new Date().toISOString().split('T')[0],
            updated_at: new Date().toISOString()
          })
          .eq('user_id', user.id);

        console.log(`[StreakMiddleware] Reset broken streak for user ${user.id} (last vote: ${user.last_vote_date})`);
        resetCount++;
      } catch (error) {
        console.error(`[StreakMiddleware] Error resetting streak for user ${user.id}:`, error);
      }
    }

    return resetCount;
  }

  /**
   * Update the user_streaks table
   */
  private async updateUserStreaksTable(
    userId: string,
    currentStreak: number,
    longestStreak: number,
    activityDate: string,
    streakBroken: boolean
  ): Promise<void> {
    try {
      // Check if record exists
      const { data: existing } = await supabase
        .from('user_streaks')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (existing) {
        // Update existing record
        const updateData: any = {
          current_streak: currentStreak,
          longest_streak: longestStreak,
          last_activity_date: activityDate,
          updated_at: new Date().toISOString()
        };

        if (!streakBroken && currentStreak > 0) {
          updateData.total_streak_days = supabase.raw('total_streak_days + 1');
        }

        if (streakBroken) {
          updateData.streak_broken_date = activityDate;
        }

        await supabase
          .from('user_streaks')
          .update(updateData)
          .eq('user_id', userId);
      } else {
        // Create new record
        await supabase
          .from('user_streaks')
          .insert({
            user_id: userId,
            current_streak: currentStreak,
            longest_streak: longestStreak,
            last_activity_date: activityDate,
            total_streak_days: 1,
            weekly_bonuses_earned: 0,
            monthly_bonuses_earned: 0
          });
      }
    } catch (error) {
      console.error('[StreakMiddleware] Error updating user_streaks table:', error);
    }
  }

  /**
   * Check if streak bonus should be awarded
   */
  private async checkAndAwardStreakBonus(userId: string, streak: number): Promise<boolean> {
    try {
      // Check for weekly bonus (every 7 days)
      if (streak > 0 && streak % 7 === 0) {
        console.log(`[StreakMiddleware] User ${userId} reached ${streak} day streak milestone`);
        // The actual points awarding is handled by StreakSchedulerService
        // This just marks that a bonus is due
        return true;
      }

      // Check for monthly bonus (every 30 days)
      if (streak > 0 && streak % 30 === 0) {
        console.log(`[StreakMiddleware] User ${userId} reached ${streak} day streak milestone`);
        return true;
      }

      return false;
    } catch (error) {
      console.error('[StreakMiddleware] Error checking streak bonus:', error);
      return false;
    }
  }

  /**
   * Get user's current streak info
   */
  async getUserStreakInfo(userId: string): Promise<{
    currentStreak: number;
    longestStreak: number;
    lastVoteDate: string | null;
    totalStreakDays: number;
    streakRank?: number;
  }> {
    try {
      // Get from profiles table
      const { data: profile } = await supabase
        .from('profiles')
        .select('current_streak, longest_streak, last_vote_date')
        .eq('id', userId)
        .single();

      // Get from user_streaks table for additional info
      const { data: streakData } = await supabase
        .from('user_streaks')
        .select('total_streak_days, weekly_bonuses_earned, monthly_bonuses_earned')
        .eq('user_id', userId)
        .single();

      // Get user's rank
      const { data: rankData } = await supabase
        .rpc('get_user_streak_rank', { p_user_id: userId });

      return {
        currentStreak: profile?.current_streak || 0,
        longestStreak: profile?.longest_streak || 0,
        lastVoteDate: profile?.last_vote_date || null,
        totalStreakDays: streakData?.total_streak_days || 0,
        streakRank: rankData || undefined
      };
    } catch (error) {
      console.error('[StreakMiddleware] Error getting user streak info:', error);
      return {
        currentStreak: 0,
        longestStreak: 0,
        lastVoteDate: null,
        totalStreakDays: 0
      };
    }
  }
}

// Export singleton instance
export const streakMiddleware = new StreakMiddleware();

/**
 * Express/Next.js middleware function to update streaks
 */
export function withStreakUpdate(handler: any) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    // Check if this is a vote-related endpoint
    if (req.method === 'POST' && req.url?.includes('/vote')) {
      const userId = req.body?.user_id || (req as any).user?.id;
      
      if (userId) {
        try {
          // Update streak in the background
          streakMiddleware.updateStreakOnVote(userId).catch(error => {
            console.error('[StreakMiddleware] Background streak update failed:', error);
          });
        } catch (error) {
          console.error('[StreakMiddleware] Error initiating streak update:', error);
        }
      }
    }

    // Continue with the original handler
    return handler(req, res);
  };
}