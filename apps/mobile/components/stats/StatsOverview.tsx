import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { StatsCard } from './StatsCard';
import { UserStatsResponse } from '../../services/statsService';

export interface StatsOverviewProps {
  stats: UserStatsResponse | null;
  onViewDetails?: () => void;
  onViewPoints?: () => void;
  onViewStreak?: () => void;
  onViewVotes?: () => void;
  showRank?: boolean;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ 
  stats, 
  onViewDetails,
  onViewPoints,
  onViewStreak,
  onViewVotes,
  showRank = true 
}) => {
  if (!stats) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No stats available</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.contentContainer}
    >
      <StatsCard
        icon="🏆"
        label="Points"
        value={stats.current_points.toLocaleString()}
        trend={`+${stats.points_this_week} this week`}
        subtitle={`+${stats.points_this_month} this month`}
        color="#FFD700"
        onPress={onViewPoints}
      />
      
      <StatsCard
        icon="🔥"
        label="Current Streak"
        value={`${stats.current_streak} days`}
        subtitle={`Best: ${stats.longest_streak} days`}
        color="#FF6B35"
        onPress={onViewStreak}
      />
      
      <StatsCard
        icon="🗳️"
        label="Votes Cast"
        value={stats.total_votes_cast.toLocaleString()}
        subtitle={`${stats.total_decisions_created} decisions created`}
        color="#4ECDC4"
        onPress={onViewVotes}
      />
      
      {stats.total_votes_received > 0 && (
        <StatsCard
          icon="💡"
          label="Votes Received"
          value={stats.total_votes_received.toLocaleString()}
          subtitle={`${stats.decisions_with_10plus_votes} popular decisions`}
          color="#9C27B0"
        />
      )}
      
      {stats.thanks_received > 0 && (
        <StatsCard
          icon="🙏"
          label="Thanks Received"
          value={stats.thanks_received.toLocaleString()}
          subtitle="From decision creators"
          color="#E91E63"
        />
      )}
      
      {stats.achievements_count > 0 && (
        <StatsCard
          icon="🎯"
          label="Achievements"
          value={stats.achievements_count.toLocaleString()}
          subtitle="Unlocked"
          color="#673AB7"
        />
      )}
      
      {showRank && stats.current_rank && (
        <StatsCard
          icon="📈"
          label="Global Rank"
          value={`#${stats.current_rank}`}
          subtitle="Keep climbing!"
          color="#4CAF50"
        />
      )}
      
      {onViewDetails && (
        <TouchableOpacity 
          style={styles.viewDetailsButton} 
          onPress={onViewDetails}
          activeOpacity={0.8}
        >
          <Text style={styles.viewDetailsText}>View Detailed Stats</Text>
          <Text style={styles.viewDetailsArrow}>→</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingVertical: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  viewDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  viewDetailsText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  viewDetailsArrow: {
    color: '#FFFFFF',
    fontSize: 18,
    marginLeft: 8,
  },
});