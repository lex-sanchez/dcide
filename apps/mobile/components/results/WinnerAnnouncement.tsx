import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { OptionDetail } from '@dcide/shared/types/api';

interface WinnerAnnouncementProps {
  winningOption: OptionDetail;
  totalVotes: number;
  isOwner: boolean;
}

export function WinnerAnnouncement({ 
  winningOption, 
  totalVotes, 
  isOwner 
}: WinnerAnnouncementProps) {
  const percentage = winningOption.percentage || 0;
  const voteCount = winningOption.vote_count || 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Text style={styles.trophy}>🏆</Text>
        </View>
        <Text style={styles.title}>
          {isOwner ? 'Your Decision Winner' : 'Winner'}
        </Text>
      </View>
      
      <View style={styles.winnerCard}>
        <Text style={styles.winnerText} numberOfLines={3}>
          {winningOption.text}
        </Text>
        
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{percentage}%</Text>
            <Text style={styles.statLabel}>of votes</Text>
          </View>
          
          <View style={styles.divider} />
          
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{voteCount}</Text>
            <Text style={styles.statLabel}>
              {voteCount === 1 ? 'vote' : 'votes'}
            </Text>
          </View>
        </View>
      </View>
      
      {isOwner && totalVotes > 1 && (
        <Text style={styles.congratsText}>
          Congratulations! The community has spoken.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  trophy: {
    fontSize: 18,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#065F46',
  },
  winnerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  winnerText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#059669',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 32,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 16,
  },
  congratsText: {
    fontSize: 14,
    color: '#065F46',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});