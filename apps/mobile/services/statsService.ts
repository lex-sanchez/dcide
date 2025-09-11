import { apiClient } from './apiClient';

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

export interface LeaderboardEntry {
  user_id: string;
  username: string;
  points: number;
  rank: number;
}

export interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
  user_rank?: number;
  user_points?: number;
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

export interface PointsTransaction {
  id: string;
  user_id: string;
  points: number;
  reason: string;
  reference_id?: string;
  reference_type?: string;
  event_type?: string;
  created_at: string;
}

export interface PointsHistoryResponse {
  transactions: PointsTransaction[];
  total_earned: number;
  current_balance: number;
}

class StatsService {
  async getUserStats(userId: string): Promise<UserStatsResponse> {
    try {
      const response = await apiClient.get<UserStatsResponse>(`/api/users/stats?user_id=${userId}`);
      return response;
    } catch (error) {
      console.error('[StatsService] Error fetching user stats:', error);
      throw error;
    }
  }

  async getUserAchievements(userId: string): Promise<AchievementsResponse> {
    try {
      const response = await apiClient.get<AchievementsResponse>(`/api/users/achievements?user_id=${userId}`);
      return response;
    } catch (error) {
      console.error('[StatsService] Error fetching achievements:', error);
      throw error;
    }
  }

  async getLeaderboard(period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'all_time', limit: number = 10): Promise<LeaderboardResponse> {
    try {
      const response = await apiClient.get<LeaderboardResponse>('/leaderboard/points', {
        params: { period, limit }
      });
      return response.data;
    } catch (error) {
      console.error('[StatsService] Error fetching leaderboard:', error);
      throw error;
    }
  }

  async getUserLeaderboardPosition(userId: string, period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'all_time'): Promise<UserLeaderboardResponse> {
    try {
      const response = await apiClient.get<UserLeaderboardResponse>(`/api/users/leaderboard?user_id=${userId}&period=${period}&include_nearby=true`);
      return response;
    } catch (error) {
      console.error('[StatsService] Error fetching user leaderboard position:', error);
      throw error;
    }
  }

  async getPointsHistory(userId: string, limit: number = 20): Promise<PointsHistoryResponse> {
    try {
      const response = await apiClient.get<PointsHistoryResponse>('/users/points/history', {
        params: { user_id: userId, limit }
      });
      return response.data;
    } catch (error) {
      console.error('[StatsService] Error fetching points history:', error);
      throw error;
    }
  }

  async getUserPoints(userId: string): Promise<{ current_points: number; recent_transactions: PointsTransaction[] }> {
    try {
      const response = await apiClient.get('/users/points', {
        params: { user_id: userId }
      });
      return response.data;
    } catch (error) {
      console.error('[StatsService] Error fetching user points:', error);
      throw error;
    }
  }
}

export const statsService = new StatsService();