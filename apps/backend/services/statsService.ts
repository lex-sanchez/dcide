import { supabase } from '../lib/supabase-admin';

export interface UserStatsResponse {
  user_id: string;
  current_points: number;
  points_this_week: number;
  points_this_month: number;
  current_streak: number;
  longest_streak: number;
  total_votes_cast: number;
  total_decisions_created: number;
  total_votes_received: number;
  decisions_with_10plus_votes: number;
  thanks_received: number;
  member_since: string;
  last_active: string;
  achievements_count: number;
  current_rank?: number;
}

export interface Achievement {
  id: string;
  type: string;
  name: string;
  description: string;
  icon: string;
  earned_at?: string;
  progress?: number;
  target?: number;
  points_awarded?: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface AchievementsResponse {
  earned: Achievement[];
  in_progress: Achievement[];
  locked: Achievement[];
  total_earned: number;
  total_points_from_achievements: number;
}

export interface UserLeaderboardResponse {
  user_rank: number;
  user_points: number;
  total_users: number;
  percentile: number;
  nearby_users?: {
    rank: number;
    user_id: string;
    username: string;
    points: number;
    is_current_user: boolean;
  }[];
  next_rank_points?: number;
  badges?: {
    type: string;
    name: string;
    icon: string;
  }[];
}

export class StatsService {
  async getUserStats(userId: string): Promise<UserStatsResponse> {
    try {
      // Get user profile data
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profileError || !profile) {
        throw new Error('User not found');
      }

      // Get points earned this week
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const { data: weekTransactions } = await supabase
        .from('points_transactions')
        .select('points')
        .eq('user_id', userId)
        .eq('transaction_type', 'award')
        .gte('created_at', weekAgo.toISOString());

      const pointsThisWeek = weekTransactions?.reduce((sum, t) => sum + t.points, 0) || 0;

      // Get points earned this month
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const { data: monthTransactions } = await supabase
        .from('points_transactions')
        .select('points')
        .eq('user_id', userId)
        .eq('transaction_type', 'award')
        .gte('created_at', monthAgo.toISOString());

      const pointsThisMonth = monthTransactions?.reduce((sum, t) => sum + t.points, 0) || 0;

      // Get voting statistics
      const { count: votesCount } = await supabase
        .from('votes')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);

      // Get decision statistics
      const { data: decisions } = await supabase
        .from('decisions')
        .select('id, total_votes')
        .eq('user_id', userId);

      const totalDecisions = decisions?.length || 0;
      const totalVotesReceived = decisions?.reduce((sum, d) => sum + (d.total_votes || 0), 0) || 0;
      const decisionsWith10Plus = decisions?.filter(d => (d.total_votes || 0) >= 10).length || 0;

      // Get thanks received (simplified for now)
      const thanksCount = 0; // TODO: Implement when thanks table structure is confirmed

      // Get achievements count
      const { count: achievementsCount } = await supabase
        .from('points_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('reference_type', 'milestone');

      // Get last activity
      const { data: lastActivity } = await supabase
        .from('votes')
        .select('created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      // Get user rank (simplified)
      const { count: usersWithMorePoints } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .gt('points', profile.points);

      const currentRank = (usersWithMorePoints || 0) + 1;

      return {
        user_id: userId,
        current_points: profile.points || 0,
        points_this_week: pointsThisWeek,
        points_this_month: pointsThisMonth,
        current_streak: profile.current_streak || 0,
        longest_streak: profile.longest_streak || 0,
        total_votes_cast: votesCount || 0,
        total_decisions_created: totalDecisions,
        total_votes_received: totalVotesReceived,
        decisions_with_10plus_votes: decisionsWith10Plus,
        thanks_received: thanksCount,
        member_since: profile.created_at,
        last_active: lastActivity?.created_at || profile.updated_at || profile.created_at,
        achievements_count: achievementsCount || 0,
        current_rank: currentRank
      };
    } catch (error) {
      console.error('[StatsService] Error fetching user stats:', error);
      throw error;
    }
  }

  async getUserAchievements(userId: string): Promise<AchievementsResponse> {
    try {
      // Get user stats first
      const stats = await this.getUserStats(userId);
      
      // Define achievements with progress
      const achievements = this.calculateAchievements(stats);
      
      return achievements;
    } catch (error) {
      console.error('[StatsService] Error fetching achievements:', error);
      throw error;
    }
  }

  async getUserLeaderboardPosition(userId: string): Promise<UserLeaderboardResponse> {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('points')
        .eq('id', userId)
        .single();

      if (!profile) {
        throw new Error('User not found');
      }

      // Get user rank
      const { count: usersWithMorePoints } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .gt('points', profile.points);

      const userRank = (usersWithMorePoints || 0) + 1;

      // Get total users
      const { count: totalUsers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .gt('points', 0);

      const percentile = totalUsers ? ((totalUsers - userRank + 1) / totalUsers) * 100 : 0;

      return {
        user_rank: userRank,
        user_points: profile.points,
        total_users: totalUsers || 1,
        percentile: Math.round(percentile * 100) / 100
      };
    } catch (error) {
      console.error('[StatsService] Error fetching leaderboard position:', error);
      throw error;
    }
  }

  private calculateAchievements(stats: UserStatsResponse): AchievementsResponse {
    const earned: Achievement[] = [];
    const inProgress: Achievement[] = [];
    const locked: Achievement[] = [];

    // Define achievement templates
    const achievementTemplates = [
      {
        id: 'first_vote',
        type: 'voting',
        name: 'First Vote',
        description: 'Cast your first vote',
        icon: '🗳️',
        rarity: 'common' as const,
        target: 1,
        progress: Math.min(stats.total_votes_cast, 1)
      },
      {
        id: 'votes_10',
        type: 'voting',
        name: 'Active Voter',
        description: 'Cast 10 votes',
        icon: '✅',
        rarity: 'common' as const,
        target: 10,
        progress: Math.min(stats.total_votes_cast, 10)
      },
      {
        id: 'votes_50',
        type: 'voting',
        name: 'Decision Maker',
        description: 'Cast 50 votes',
        icon: '🎯',
        rarity: 'rare' as const,
        target: 50,
        progress: Math.min(stats.total_votes_cast, 50)
      },
      {
        id: 'streak_7',
        type: 'streak',
        name: 'Week Warrior',
        description: 'Maintain a 7-day voting streak',
        icon: '🔥',
        rarity: 'common' as const,
        target: 7,
        progress: Math.min(stats.longest_streak, 7)
      },
      {
        id: 'points_100',
        type: 'points',
        name: 'Point Collector',
        description: 'Earn 100 total points',
        icon: '🏆',
        rarity: 'common' as const,
        target: 100,
        progress: Math.min(stats.current_points, 100)
      }
    ];

    // Categorize achievements
    achievementTemplates.forEach(template => {
      if (template.progress >= template.target) {
        earned.push({
          ...template,
          earned_at: new Date().toISOString(), // Simplified
          points_awarded: 10 // Simplified
        });
      } else if (template.progress > 0) {
        inProgress.push(template);
      } else {
        locked.push(template);
      }
    });

    return {
      earned,
      in_progress: inProgress,
      locked,
      total_earned: earned.length,
      total_points_from_achievements: earned.length * 10 // Simplified
    };
  }
}

export const statsService = new StatsService();