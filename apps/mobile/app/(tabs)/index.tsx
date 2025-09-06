import React, { useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  RefreshControl,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useVotingStore } from '../../store/votingStore';
import { 
  VotingCard, 
  EmptyState, 
  ErrorState, 
  SuccessFeedback 
} from '../../components/voting';

export default function VoteScreen() {
  const {
    currentDecision,
    isLoading,
    isVoting,
    error,
    isNetworkError,
    isRateLimited,
    rateLimitSeconds,
    showSuccessFeedback,
    lastVoteResponse,
    hasCheckedForDecisions,
    fetchNextDecision,
    submitVote,
    skipDecision,
    clearError,
    clearSuccess,
  } = useVotingStore();

  // Debug logging
  console.log('[VoteScreen] State:', {
    hasDecision: !!currentDecision,
    isLoading,
    hasCheckedForDecisions,
    error,
  });

  // Reset loading state on mount if stuck
  useEffect(() => {
    console.log('[VoteScreen] Component mounted, checking state');
    const store = useVotingStore.getState();
    if (store.isLoading && !store.currentDecision && !store.error) {
      console.log('[VoteScreen] Resetting stuck loading state');
      // Reset the loading state if it's stuck
      useVotingStore.setState({ isLoading: false });
    }
  }, []);

  // Fetch decision when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('[VoteScreen] Focus effect triggered');
      console.log('[VoteScreen] Conditions:', {
        hasCheckedForDecisions,
        isLoading,
        hasDecision: !!currentDecision,
      });
      
      // Only fetch if we don't have a decision and not currently loading
      if (!currentDecision && !isLoading && !error) {
        console.log('[VoteScreen] No decision present, fetching...');
        fetchNextDecision();
      } else if (isLoading && !currentDecision && !error) {
        console.log('[VoteScreen] Stuck in loading, force resetting...');
        // Force reset if stuck
        useVotingStore.setState({ isLoading: false });
        setTimeout(() => {
          fetchNextDecision();
        }, 100);
      } else {
        console.log('[VoteScreen] Skipping fetch:', {
          hasDecision: !!currentDecision,
          isLoading,
          hasError: !!error
        });
      }
      
      // Don't include functions or frequently changing values in deps
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []) // Empty deps - only run when screen focuses
  );

  // Auto-clear success feedback after animation
  useEffect(() => {
    if (showSuccessFeedback) {
      const timer = setTimeout(() => {
        clearSuccess();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [showSuccessFeedback, clearSuccess]);

  const handleRefresh = useCallback(() => {
    clearError();
    fetchNextDecision();
  }, [clearError, fetchNextDecision]);

  const handleVote = useCallback((optionId: string) => {
    clearError();
    submitVote(optionId);
  }, [clearError, submitVote]);

  const handleSkip = useCallback(() => {
    clearError();
    skipDecision();
  }, [clearError, skipDecision]);

  const handleRetry = useCallback(() => {
    clearError();
    fetchNextDecision();
  }, [clearError, fetchNextDecision]);

  // Determine if this is a skip action based on response structure
  const isSkipAction = !!(lastVoteResponse && 'remaining_votes_today' in lastVoteResponse);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Main content area */}
        {error ? (
          // Error state
          <ErrorState
            error={error}
            onRetry={handleRetry}
            isRetrying={isLoading}
            isNetworkError={isNetworkError}
            isRateLimited={isRateLimited}
            rateLimitSeconds={rateLimitSeconds}
          />
        ) : currentDecision ? (
          // Decision available - show voting card
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={isLoading}
                onRefresh={handleRefresh}
                tintColor="#6366F1"
                colors={['#6366F1']}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            <VotingCard
              decision={currentDecision}
              onVote={handleVote}
              onSkip={handleSkip}
              isLoading={false}
              isVoting={isVoting}
            />
          </ScrollView>
        ) : hasCheckedForDecisions && !isLoading ? (
          // No decisions available
          <EmptyState
            onRefresh={handleRefresh}
            isRefreshing={isLoading}
          />
        ) : (
          // Loading state - show skeleton
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <VotingCard
              decision={null}
              onVote={() => {}}
              onSkip={() => {}}
              isLoading={true}
              isVoting={false}
            />
          </ScrollView>
        )}

        {/* Success feedback overlay */}
        <SuccessFeedback
          isVisible={showSuccessFeedback}
          onAnimationComplete={clearSuccess}
          response={lastVoteResponse}
          isSkip={isSkipAction}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    flex: 1,
    position: 'relative',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingVertical: 16,
  },
});