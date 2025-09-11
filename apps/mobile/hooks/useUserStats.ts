import { useEffect, useCallback } from 'react';
import { useUserStatsStore } from '../store/userStatsStore';

export const useUserStats = (userId?: string) => {
  const {
    stats,
    achievements,
    leaderboardPosition,
    pointsHistory,
    loading,
    achievementsLoading,
    leaderboardLoading,
    historyLoading,
    error,
    lastUpdated,
    fetchStats,
    fetchAchievements,
    fetchLeaderboardPosition,
    fetchPointsHistory,
    refreshAllData,
    clearData
  } = useUserStatsStore();

  // Auto-fetch data when userId changes
  useEffect(() => {
    if (userId) {
      // Check if data is stale (older than 5 minutes)
      const isStale = !lastUpdated || Date.now() - lastUpdated > 5 * 60 * 1000;
      
      if (isStale || !stats) {
        refreshAllData(userId);
      }
    }
    
    return () => {
      // Don't clear data on unmount to preserve cache
    };
  }, [userId, lastUpdated]);

  // Refresh callback
  const refreshStats = useCallback(async () => {
    if (userId) {
      await refreshAllData(userId);
    }
  }, [userId, refreshAllData]);

  // Load more history
  const loadMoreHistory = useCallback(async (limit: number = 50) => {
    if (userId) {
      await fetchPointsHistory(userId, limit);
    }
  }, [userId, fetchPointsHistory]);

  // Check if any data is loading
  const isLoading = loading || achievementsLoading || leaderboardLoading || historyLoading;

  return {
    // Data
    stats,
    achievements,
    leaderboardPosition,
    pointsHistory,
    
    // Loading states
    loading: isLoading,
    statsLoading: loading,
    achievementsLoading,
    leaderboardLoading,
    historyLoading,
    
    // Error state
    error,
    
    // Actions
    refreshStats,
    loadMoreHistory,
    clearData,
    
    // Metadata
    lastUpdated,
    isStale: lastUpdated ? Date.now() - lastUpdated > 5 * 60 * 1000 : true
  };
};