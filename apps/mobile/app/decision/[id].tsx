import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  StyleSheet, 
  ActivityIndicator, 
  Pressable,
  Alert,
  Share
} from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { DecisionDetails } from '@dcide/shared/types/api';
import { decisionsApi } from '../../services/decisionsApi';
import { ResultsChart } from '../../components/results/ResultsChart';
import { WinnerAnnouncement } from '../../components/results/WinnerAnnouncement';
import { DecisionActions } from '../../components/decision-details/DecisionActions';

export default function DecisionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [decision, setDecision] = useState<DecisionDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      loadDecisionDetails();
    }
  }, [id]);

  const loadDecisionDetails = async () => {
    if (!id) return;
    
    try {
      setIsLoading(true);
      setError(null);
      const data = await decisionsApi.getDecisionDetails(id);
      setDecision(data);
    } catch (err: any) {
      console.error('Error loading decision details:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShare = async () => {
    if (!decision) return;
    
    try {
      const message = `Check out this decision: "${decision.title}"\n\nHelp decide by voting!`;
      await Share.share({
        message,
        url: `https://dcide.app/decision/${decision.id}`, // Future web URL
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const formatTimeRemaining = (ms: number): string => {
    if (ms <= 0) return 'Expired';
    
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${minutes}m left`;
    return `${minutes}m left`;
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getWinningOption = () => {
    if (!decision?.winning_option_id || !decision.options) return null;
    return decision.options.find(opt => opt.id === decision.winning_option_id);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Loading decision details...</Text>
      </View>
    );
  }

  if (error || !decision) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Unable to Load Decision</Text>
        <Text style={styles.errorMessage}>
          {error || 'Decision not found or has been deleted.'}
        </Text>
        <Pressable style={styles.retryButton} onPress={loadDecisionDetails}>
          <Text style={styles.retryText}>Try Again</Text>
        </Pressable>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const winningOption = getWinningOption();
  const hasVotes = (decision.total_votes || 0) > 0;
  const canViewResults = decision.can_view_results;

  return (
    <>
      <Stack.Screen 
        options={{
          title: decision.is_owner ? 'My Decision' : 'Decision Details',
          headerRight: () => (
            <Pressable onPress={handleShare} style={styles.shareButton}>
              <Text style={styles.shareText}>Share</Text>
            </Pressable>
          )
        }}
      />
      
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{decision.title}</Text>
          
          <View style={styles.statusContainer}>
            <View style={[
              styles.statusBadge,
              decision.is_active ? styles.activeBadge : styles.closedBadge
            ]}>
              <Text style={[
                styles.statusText,
                decision.is_active ? styles.activeStatusText : styles.closedStatusText
              ]}>
                {decision.is_active ? 'ACTIVE' : 'CLOSED'}
              </Text>
            </View>
            
            {decision.is_owner && (
              <View style={styles.ownerBadge}>
                <Text style={styles.ownerText}>YOUR DECISION</Text>
              </View>
            )}
          </View>
        </View>

        {decision.description && (
          <View style={styles.descriptionContainer}>
            <Text style={styles.description}>{decision.description}</Text>
          </View>
        )}

        <View style={styles.metaContainer}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Created</Text>
            <Text style={styles.metaValue}>{formatDate(decision.created_at)}</Text>
          </View>
          
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>
              {decision.is_active ? 'Expires' : 'Expired'}
            </Text>
            <Text style={styles.metaValue}>
              {decision.is_active 
                ? formatTimeRemaining(decision.time_remaining)
                : formatDate(decision.expires_at)
              }
            </Text>
          </View>
          
          {hasVotes && (
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Total Votes</Text>
              <Text style={styles.metaValue}>{decision.total_votes}</Text>
            </View>
          )}
        </View>

        {/* Show winner announcement if there's a winner */}
        {winningOption && hasVotes && canViewResults && (
          <WinnerAnnouncement 
            winningOption={winningOption}
            totalVotes={decision.total_votes || 0}
            isOwner={decision.is_owner}
          />
        )}

        {/* Show results chart if we can view results */}
        {canViewResults ? (
          <ResultsChart 
            options={decision.options}
            totalVotes={decision.total_votes || 0}
          />
        ) : (
          <View style={styles.optionsPreview}>
            <Text style={styles.optionsTitle}>Options</Text>
            {decision.options.map((option, index) => (
              <View key={option.id} style={styles.optionItem}>
                <View style={styles.optionBullet}>
                  <Text style={styles.optionBulletText}>{index + 1}</Text>
                </View>
                <Text style={styles.optionText}>{option.text}</Text>
              </View>
            ))}
            <Text style={styles.resultsNote}>
              Results will be visible when the decision closes or if you're the creator.
            </Text>
          </View>
        )}

        {decision.user_vote && (
          <View style={styles.userVoteContainer}>
            <Text style={styles.userVoteTitle}>Your Vote</Text>
            <Text style={styles.userVoteText}>
              You voted for: "{decision.options.find(opt => opt.id === decision.user_vote?.option_id)?.text}"
            </Text>
            <Text style={styles.userVoteDate}>
              Voted on {formatDate(decision.user_vote.voted_at)}
            </Text>
          </View>
        )}

        {/* Decision Actions - only show for decision owners */}
        {decision.is_owner && (
          <DecisionActions 
            decision={decision}
            onDecisionUpdated={loadDecisionDetails}
          />
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 32,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#DC2626',
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  retryButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  shareButton: {
    marginRight: 4,
  },
  shareText: {
    color: '#6366F1',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
    lineHeight: 32,
  },
  statusContainer: {
    flexDirection: 'row',
    gap: 8,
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
  ownerBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ownerText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
  },
  descriptionContainer: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  metaContainer: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  metaValue: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '600',
  },
  optionsPreview: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  optionsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionBulletText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  optionText: {
    fontSize: 16,
    color: '#374151',
    flex: 1,
  },
  resultsNote: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
    marginTop: 8,
    textAlign: 'center',
  },
  userVoteContainer: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  userVoteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1D4ED8',
    marginBottom: 8,
  },
  userVoteText: {
    fontSize: 14,
    color: '#1F2937',
    marginBottom: 4,
  },
  userVoteDate: {
    fontSize: 12,
    color: '#6B7280',
  },
});