import { create } from 'zustand';
import { statsService, UserStatsResponse, AchievementsResponse, UserLeaderboardResponse, PointsHistoryResponse } from '../services/statsService';

interface UserStatsState {
  // Data
  stats: UserStatsResponse | null;
  achievements: AchievementsResponse | null;
  leaderboardPosition: UserLeaderboardResponse | null;
  pointsHistory: PointsHistoryResponse | null;
  
  // Loading states
  loading: boolean;
  achievementsLoading: boolean;
  leaderboardLoading: boolean;
  historyLoading: boolean;
  
  // Error states
  error: string | null;
  
  // Metadata
  lastUpdated: number | null;
  
  // Actions
  fetchStats: (userId: string) => Promise<void>;
  fetchAchievements: (userId: string) => Promise<void>;
  fetchLeaderboardPosition: (userId: string, period?: 'daily' | 'weekly' | 'monthly' | 'all_time') => Promise<void>;
  fetchPointsHistory: (userId: string, limit?: number) => Promise<void>;
  refreshAllData: (userId: string) => Promise<void>;
  clearData: () => void;
}

export const useUserStatsStore = create<UserStatsState>((set, get) => ({
  // Initial state
  stats: null,
  achievements: null,
  leaderboardPosition: null,
  pointsHistory: null,
  loading: false,
  achievementsLoading: false,
  leaderboardLoading: false,
  historyLoading: false,
  error: null,
  lastUpdated: null,

  // Fetch user stats
  fetchStats: async (userId: string) => {
    set({ loading: true, error: null });
    
    try {
      const stats = await statsService.getUserStats(userId);
      set({ 
        stats,
        loading: false,
        lastUpdated: Date.now(),
        error: null
      });
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch stats',
        loading: false
      });
      throw error;
    }
  },

  // Fetch achievements
  fetchAchievements: async (userId: string) => {
    set({ achievementsLoading: true });
    
    try {
      const achievements = await statsService.getUserAchievements(userId);
      set({ 
        achievements,
        achievementsLoading: false
      });
    } catch (error) {
      console.error('Failed to fetch achievements:', error);
      set({ achievementsLoading: false });
    }
  },

  // Fetch leaderboard position
  fetchLeaderboardPosition: async (userId: string, period = 'all_time') => {
    set({ leaderboardLoading: true });
    
    try {
      const position = await statsService.getUserLeaderboardPosition(userId, period);
      set({ 
        leaderboardPosition: position,
        leaderboardLoading: false
      });
    } catch (error) {
      console.error('Failed to fetch leaderboard position:', error);
      set({ leaderboardLoading: false });
    }
  },

  // Fetch points history
  fetchPointsHistory: async (userId: string, limit = 20) => {
    set({ historyLoading: true });
    
    try {
      const history = await statsService.getPointsHistory(userId, limit);
      set({ 
        pointsHistory: history,
        historyLoading: false
      });
    } catch (error) {
      console.error('Failed to fetch points history:', error);
      set({ historyLoading: false });
    }
  },

  // Refresh all data
  refreshAllData: async (userId: string) => {
    const { fetchStats, fetchAchievements, fetchLeaderboardPosition } = get();
    
    try {
      await Promise.all([
        fetchStats(userId),
        fetchAchievements(userId),
        fetchLeaderboardPosition(userId)
      ]);
    } catch (error) {
      console.error('Failed to refresh all data:', error);
    }
  },

  // Clear all data
  clearData: () => {
    set({
      stats: null,
      achievements: null,
      leaderboardPosition: null,
      pointsHistory: null,
      loading: false,
      achievementsLoading: false,
      leaderboardLoading: false,
      historyLoading: false,
      error: null,
      lastUpdated: null
    });
  }
}));