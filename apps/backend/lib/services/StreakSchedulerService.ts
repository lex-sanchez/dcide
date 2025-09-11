import { supabase } from '../supabase-admin';
import { pointsService } from './PointsService';
import { 
  pointsTransactionService, 
  TransactionCategory, 
  TransactionType 
} from './PointsTransactionService';

export interface StreakCalculationResult {
  usersProcessed: number;
  streaksUpdated: number;
  pointsAwarded: number;
  bonusesAwarded: {
    daily: number;
    weekly: number;
    monthly: number;
  };
  errors: string[];
}

export class StreakSchedulerService {
  /**
   * Main daily streak calculation job
   * Should be run once per day at midnight
   */
  async calculateDailyStreaks(): Promise<StreakCalculationResult> {
    console.log('[StreakScheduler] Starting daily streak calculation...');
    
    const result: StreakCalculationResult = {
      usersProcessed: 0,
      streaksUpdated: 0,
      pointsAwarded: 0,
      bonusesAwarded: {
        daily: 0,
        weekly: 0,
        monthly: 0
      },
      errors: []
    };

    try {
      const users = await this.getUsersForStreakCalculation();
      console.log(`[StreakScheduler] Found ${users.length} users to process`);

      for (const user of users) {
        try {
          await this.processUserStreak(user, result);
          result.usersProcessed++;
        } catch (error) {
          const errorMsg = `User ${user.id}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          result.errors.push(errorMsg);
          console.error('[StreakScheduler] Error processing user streak:', errorMsg);
        }
      }

      console.log('[StreakScheduler] Daily streak calculation completed:', result);
      
      // Refresh materialized view after processing
      try {
        await supabase.rpc('refresh_user_points_summary');
      } catch (error) {
        console.error('[StreakScheduler] Error refreshing user points summary:', error);
      }

      return result;
    } catch (error) {
      console.error('[StreakScheduler] Fatal error in daily streak calculation:', error);
      throw error;
    }
  }

  /**
   * Process streak calculation for a single user
   */
  private async processUserStreak(user: any, result: StreakCalculationResult): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const hasVotedToday = await this.checkUserVotedToday(user.id, today);
    
    // Get or create user streak record
    let streakRecord = await this.getUserStreakRecord(user.id);
    if (!streakRecord) {
      streakRecord = await this.createUserStreakRecord(user.id);
    }

    const oldStreak = streakRecord.current_streak;
    let newStreak = oldStreak;

    if (hasVotedToday) {
      // User voted today, update streak
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      if (streakRecord.last_activity_date === yesterdayStr) {
        // Consecutive day, increment streak
        newStreak = oldStreak + 1;
      } else if (streakRecord.last_activity_date === today) {
        // Already processed today, skip
        return;
      } else {
        // Gap in streak, reset to 1
        newStreak = 1;
      }

      // Award streak points and bonuses
      const pointsAwarded = await this.awardStreakPoints(user.id, newStreak);
      result.pointsAwarded += pointsAwarded.totalPoints;
      result.bonusesAwarded.daily += pointsAwarded.dailyBonus ? 1 : 0;
      result.bonusesAwarded.weekly += pointsAwarded.weeklyBonus ? 1 : 0;
      result.bonusesAwarded.monthly += pointsAwarded.monthlyBonus ? 1 : 0;

      // Update streak record
      await this.updateUserStreakRecord(user.id, {
        current_streak: newStreak,
        longest_streak: Math.max(streakRecord.longest_streak, newStreak),
        last_activity_date: today,
        total_streak_days: streakRecord.total_streak_days + 1,
        weekly_bonuses_earned: streakRecord.weekly_bonuses_earned + (pointsAwarded.weeklyBonus ? 1 : 0),
        monthly_bonuses_earned: streakRecord.monthly_bonuses_earned + (pointsAwarded.monthlyBonus ? 1 : 0)
      });

      result.streaksUpdated++;
    } else {
      // User didn't vote today
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      // Check if streak should be broken (missed yesterday)
      if (streakRecord.last_activity_date === yesterdayStr && oldStreak > 0) {
        // Streak broken, but give one day grace period
        return; // Don't break streak immediately
      } else if (streakRecord.current_streak > 0) {
        // Break the streak
        await this.updateUserStreakRecord(user.id, {
          current_streak: 0,
          streak_broken_date: today
        });
        result.streaksUpdated++;
      }
    }

    // Update profile streak info for compatibility
    await this.updateProfileStreakInfo(user.id, newStreak, today);
  }

  /**
   * Award streak-based points
   */
  private async awardStreakPoints(userId: string, streak: number): Promise<{
    totalPoints: number;
    dailyBonus: boolean;
    weeklyBonus: boolean;
    monthlyBonus: boolean;
  }> {
    let totalPoints = 0;
    let dailyBonus = false;
    let weeklyBonus = false;
    let monthlyBonus = false;

    // Daily streak bonus (capped at 7 points)
    const dailyPoints = Math.min(streak, 7);
    if (dailyPoints > 0) {
      await pointsTransactionService.logTransaction({
        userId,
        points: dailyPoints,
        reason: `Daily streak bonus (Day ${streak})`,
        category: TransactionCategory.STREAK,
        transactionType: TransactionType.AWARD,
        metadata: {
          streak_day: streak,
          streak_type: 'daily'
        }
      });
      totalPoints += dailyPoints;
      dailyBonus = true;
    }

    // Weekly streak bonus (every 7 days)
    if (streak > 0 && streak % 7 === 0) {
      const weeklyPoints = 5;
      await pointsTransactionService.logTransaction({
        userId,
        points: weeklyPoints,
        reason: `Weekly streak milestone (${streak} days)`,
        category: TransactionCategory.STREAK,
        transactionType: TransactionType.AWARD,
        metadata: {
          streak_day: streak,
          streak_type: 'weekly_milestone'
        }
      });
      totalPoints += weeklyPoints;
      weeklyBonus = true;
    }

    // Monthly streak bonus (every 30 days)
    if (streak > 0 && streak % 30 === 0) {
      const monthlyPoints = 25;
      await pointsTransactionService.logTransaction({
        userId,
        points: monthlyPoints,
        reason: `Monthly streak milestone (${streak} days)`,
        category: TransactionCategory.STREAK,
        transactionType: TransactionType.AWARD,
        metadata: {
          streak_day: streak,
          streak_type: 'monthly_milestone'
        }
      });
      totalPoints += monthlyPoints;
      monthlyBonus = true;
    }

    // Update user's total points
    if (totalPoints > 0) {
      await supabase
        .from('profiles')
        .update({ points: supabase.rpc('increment_points', { p_amount: totalPoints }) })
        .eq('id', userId);
    }

    return { totalPoints, dailyBonus, weeklyBonus, monthlyBonus };
  }

  /**
   * Get users who need streak calculation
   */
  private async getUsersForStreakCalculation(): Promise<any[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, current_streak, last_vote_date')
      .not('id', 'is', null);

    if (error) {
      throw new Error(`Failed to fetch users for streak calculation: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Check if user voted today
   */
  private async checkUserVotedToday(userId: string, today: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('votes')
      .select('id')
      .eq('user_id', userId)
      .gte('created_at', `${today}T00:00:00.000Z`)
      .lt('created_at', `${today}T23:59:59.999Z`)
      .limit(1);

    if (error) {
      console.error('Error checking if user voted today:', error);
      return false;
    }

    return (data?.length || 0) > 0;
  }

  /**
   * Get user streak record
   */
  private async getUserStreakRecord(userId: string): Promise<any> {
    const { data, error } = await supabase
      .from('user_streaks')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      return null; // Record doesn't exist yet
    }

    return data;
  }

  /**
   * Create new user streak record
   */
  private async createUserStreakRecord(userId: string): Promise<any> {
    const { data, error } = await supabase
      .from('user_streaks')
      .insert({
        user_id: userId,
        current_streak: 0,
        longest_streak: 0,
        last_activity_date: null,
        total_streak_days: 0,
        weekly_bonuses_earned: 0,
        monthly_bonuses_earned: 0
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create user streak record: ${error.message}`);
    }

    return data;
  }

  /**
   * Update user streak record
   */
  private async updateUserStreakRecord(userId: string, updates: any): Promise<void> {
    const { error } = await supabase
      .from('user_streaks')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to update user streak record: ${error.message}`);
    }
  }

  /**
   * Update profile streak info for backward compatibility
   */
  private async updateProfileStreakInfo(userId: string, streak: number, today: string): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({
        current_streak: streak,
        last_vote_date: today
      })
      .eq('id', userId);

    if (error) {
      console.error('Error updating profile streak info:', error);
    }
  }

  /**
   * Get streak leaderboard
   */
  async getStreakLeaderboard(limit: number = 10): Promise<any[]> {
    const { data, error } = await supabase
      .from('user_streaks')
      .select(`
        user_id,
        current_streak,
        longest_streak,
        total_streak_days,
        profiles (username)
      `)
      .order('current_streak', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to fetch streak leaderboard: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Get user streak statistics
   */
  async getUserStreakStats(userId: string): Promise<any> {
    const streakRecord = await this.getUserStreakRecord(userId);
    
    if (!streakRecord) {
      return {
        current_streak: 0,
        longest_streak: 0,
        total_streak_days: 0,
        weekly_bonuses_earned: 0,
        monthly_bonuses_earned: 0,
        streak_rank: null
      };
    }

    // Get user's rank in streak leaderboard
    const { data: rankData, error: rankError } = await supabase
      .rpc('get_user_streak_rank', { p_user_id: userId });

    const streakRank = rankError ? null : rankData;

    return {
      ...streakRecord,
      streak_rank: streakRank
    };
  }
}

// Export singleton instance
export const streakSchedulerService = new StreakSchedulerService();