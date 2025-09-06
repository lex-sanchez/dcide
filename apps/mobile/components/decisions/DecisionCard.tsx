import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { MyDecisionItem } from '@dcide/shared/types/api';

interface DecisionCardProps {
  decision: MyDecisionItem;
  onPress?: () => void;
}

export function DecisionCard({ decision, onPress }: DecisionCardProps) {
  const isActive = decision.is_active;
  const hasVotes = decision.total_votes > 0;
  const timeRemaining = decision.time_remaining;
  
  // Find winning option
  const winningOption = decision.winning_option_id 
    ? decision.options.find(opt => opt.id === decision.winning_option_id)
    : null;

  const formatTimeRemaining = (ms: number): string => {
    if (ms <= 0) return 'Expired';
    
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m left`;
    }
    return `${minutes}m left`;
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Pressable 
      style={[styles.card, !isActive && styles.inactiveCard]}
      onPress={onPress}
    >
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Text style={styles.title} numberOfLines={2}>
            {decision.title}
          </Text>
          <View style={[
            styles.statusBadge, 
            isActive ? styles.activeBadge : styles.closedBadge
          ]}>
            <Text style={[
              styles.statusText,
              isActive ? styles.activeStatusText : styles.closedStatusText
            ]}>
              {isActive ? 'ACTIVE' : 'CLOSED'}
            </Text>
          </View>
        </View>
        
        {decision.description && (
          <Text style={styles.description} numberOfLines={2}>
            {decision.description}
          </Text>
        )}
      </View>

      <View style={styles.stats}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{decision.total_votes}</Text>
          <Text style={styles.statLabel}>
            {decision.total_votes === 1 ? 'Vote' : 'Votes'}
          </Text>
        </View>
        
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{decision.options.length}</Text>
          <Text style={styles.statLabel}>Options</Text>
        </View>
      </View>

      <View style={styles.footer}>
        {isActive ? (
          <Text style={styles.timeRemaining}>
            {formatTimeRemaining(timeRemaining)}
          </Text>
        ) : (
          <Text style={styles.closedDate}>
            Closed {formatDate(decision.closed_at || decision.expires_at)}
          </Text>
        )}
        
        {winningOption && hasVotes && (
          <View style={styles.winner}>
            <Text style={styles.winnerLabel}>Winner:</Text>
            <Text style={styles.winnerText} numberOfLines={1}>
              {winningOption.text} ({winningOption.percentage}%)
            </Text>
          </View>
        )}
      </View>
      
      {hasVotes && !isActive && (
        <View style={styles.resultPreview}>
          {decision.options
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 2)
            .map((option, index) => (
              <View key={option.id} style={styles.optionResult}>
                <View style={styles.optionInfo}>
                  <Text style={styles.optionText} numberOfLines={1}>
                    {option.text}
                  </Text>
                  <Text style={styles.optionPercentage}>
                    {option.percentage}%
                  </Text>
                </View>
                <View style={styles.progressBar}>
                  <View 
                    style={[
                      styles.progressFill, 
                      { width: `${option.percentage}%` },
                      index === 0 && styles.winningProgress
                    ]} 
                  />
                </View>
              </View>
            ))}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  inactiveCard: {
    opacity: 0.8,
  },
  header: {
    marginBottom: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginRight: 12,
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: '#DBEAFE',
  },
  closedBadge: {
    backgroundColor: '#F3F4F6',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  activeStatusText: {
    color: '#1D4ED8',
  },
  closedStatusText: {
    color: '#6B7280',
  },
  stats: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeRemaining: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '500',
  },
  closedDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  winner: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginLeft: 12,
  },
  winnerLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginRight: 4,
  },
  winnerText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '500',
    flex: 1,
  },
  resultPreview: {
    marginTop: 8,
    gap: 6,
  },
  optionResult: {
    gap: 4,
  },
  optionInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionText: {
    fontSize: 12,
    color: '#374151',
    flex: 1,
    marginRight: 8,
  },
  optionPercentage: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#F3F4F6',
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#D1D5DB',
    borderRadius: 2,
  },
  winningProgress: {
    backgroundColor: '#059669',
  },
});