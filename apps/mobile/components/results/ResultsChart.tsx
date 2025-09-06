import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { OptionDetail } from '@dcide/shared/types/api';

interface ResultsChartProps {
  options: OptionDetail[];
  totalVotes: number;
  showAnimations?: boolean;
}

export function ResultsChart({ 
  options, 
  totalVotes, 
  showAnimations = true 
}: ResultsChartProps) {
  // Sort options by vote count (descending)
  const sortedOptions = [...options].sort((a, b) => 
    (b.vote_count || 0) - (a.vote_count || 0)
  );

  const renderOption = (option: OptionDetail, index: number) => {
    const voteCount = option.vote_count || 0;
    const percentage = option.percentage || 0;
    const isWinner = index === 0 && percentage > 0;
    
    return (
      <View key={option.id} style={styles.optionContainer}>
        <View style={styles.optionHeader}>
          <View style={styles.optionInfo}>
            <Text style={[
              styles.optionText, 
              isWinner && styles.winnerText
            ]} numberOfLines={2}>
              {option.text}
            </Text>
            {isWinner && (
              <View style={styles.winnerBadge}>
                <Text style={styles.winnerBadgeText}>WINNER</Text>
              </View>
            )}
          </View>
          
          <View style={styles.statsContainer}>
            <Text style={[
              styles.percentage, 
              isWinner && styles.winnerPercentage
            ]}>
              {percentage}%
            </Text>
            <Text style={styles.voteCount}>
              {voteCount} {voteCount === 1 ? 'vote' : 'votes'}
            </Text>
          </View>
        </View>
        
        <View style={[
          styles.progressContainer,
          isWinner && styles.winnerProgressContainer
        ]}>
          <View style={styles.progressTrack}>
            <Animated.View 
              style={[
                styles.progressBar,
                isWinner ? styles.winnerProgressBar : styles.normalProgressBar,
                { width: `${percentage}%` }
              ]}
            />
          </View>
        </View>
      </View>
    );
  };

  if (totalVotes === 0) {
    return (
      <View style={styles.noVotesContainer}>
        <Text style={styles.noVotesText}>No votes yet</Text>
        <Text style={styles.noVotesSubtext}>
          Results will appear here once people start voting
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Results</Text>
        <Text style={styles.totalVotes}>
          {totalVotes} total {totalVotes === 1 ? 'vote' : 'votes'}
        </Text>
      </View>
      
      <View style={styles.chartContainer}>
        {sortedOptions.map(renderOption)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  totalVotes: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  chartContainer: {
    gap: 16,
  },
  optionContainer: {
    gap: 8,
  },
  optionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  optionInfo: {
    flex: 1,
    marginRight: 12,
  },
  optionText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
    marginBottom: 4,
  },
  winnerText: {
    color: '#059669',
    fontWeight: '600',
  },
  winnerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  winnerBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
    letterSpacing: 0.5,
  },
  statsContainer: {
    alignItems: 'flex-end',
  },
  percentage: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  winnerPercentage: {
    color: '#059669',
  },
  voteCount: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  progressContainer: {
    height: 8,
  },
  winnerProgressContainer: {
    height: 10,
  },
  progressTrack: {
    height: '100%',
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  winnerProgressBar: {
    backgroundColor: '#059669',
  },
  normalProgressBar: {
    backgroundColor: '#9CA3AF',
  },
  noVotesContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  noVotesText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 8,
  },
  noVotesSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});