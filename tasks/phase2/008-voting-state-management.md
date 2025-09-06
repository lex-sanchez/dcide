# Task 008: Implement Voting State Management with Zustand

## Overview
Create a comprehensive Zustand store to manage voting flow state, including current decision, loading states, error handling, and user voting history.

## Acceptance Criteria
- [ ] Create `useVotingStore` with Zustand
- [ ] Manage current decision state and loading states
- [ ] Handle vote submission and skip actions
- [ ] Track voting history and statistics
- [ ] Implement optimistic updates for better UX
- [ ] Handle rate limiting state
- [ ] Manage error states with recovery actions
- [ ] Persist voting history to AsyncStorage
- [ ] Include daily voting statistics
- [ ] Support offline vote queuing (future-ready)

## Technical Implementation

### Store Structure
```typescript
interface VotingState {
  // Current decision state
  currentDecision: DecisionWithOptions | null;
  isLoadingDecision: boolean;
  isSubmittingVote: boolean;
  
  // Error handling
  error: string | null;
  rateLimitError: RateLimitError | null;
  
  // Voting history
  votingHistory: VoteHistoryItem[];
  dailyStats: DailyVotingStats;
  
  // Rate limiting
  rateLimits: {
    perMinute: { remaining: number; resetAt: number };
    perHour: { remaining: number; resetAt: number };
  };
  
  // Actions
  fetchNextDecision: () => Promise<void>;
  submitVote: (optionId: string) => Promise<void>;
  skipDecision: (reason?: string) => Promise<void>;
  clearError: () => void;
  refreshRateLimits: () => void;
  
  // History actions
  loadVotingHistory: () => Promise<void>;
  addVoteToHistory: (vote: VoteHistoryItem) => void;
  updateDailyStats: (action: 'vote' | 'skip') => void;
}
```

### Store Implementation
```typescript
export const useVotingStore = create<VotingState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        currentDecision: null,
        isLoadingDecision: false,
        isSubmittingVote: false,
        error: null,
        rateLimitError: null,
        votingHistory: [],
        dailyStats: {
          date: new Date().toDateString(),
          votesCount: 0,
          skipsCount: 0,
          pointsEarned: 0,
          streak: 0
        },
        rateLimits: {
          perMinute: { remaining: 10, resetAt: 0 },
          perHour: { remaining: 100, resetAt: 0 }
        },

        // Decision fetching
        fetchNextDecision: async () => {
          const { currentDecision, isLoadingDecision } = get();
          
          // Prevent concurrent fetches
          if (isLoadingDecision) return;
          
          set({ isLoadingDecision: true, error: null });
          
          try {
            const decision = await decisionsApi.getVoteDecision();
            set({ 
              currentDecision: decision,
              isLoadingDecision: false 
            });
          } catch (error) {
            if (isApiError(error)) {
              if (error.status === 404) {
                // No decisions available
                set({ 
                  currentDecision: null,
                  error: 'No more decisions to vote on right now!'
                });
              } else {
                set({ error: error.message });
              }
            } else {
              set({ error: 'Failed to load decision' });
            }
            set({ isLoadingDecision: false });
          }
        },

        // Vote submission with optimistic updates
        submitVote: async (optionId: string) => {
          const { currentDecision, addVoteToHistory, updateDailyStats } = get();
          
          if (!currentDecision) return;
          
          set({ isSubmittingVote: true, error: null });
          
          // Optimistic update
          const optimisticDecision = {
            ...currentDecision,
            options: currentDecision.options.map(option =>
              option.id === optionId
                ? { ...option, vote_count: option.vote_count + 1 }
                : option
            ),
            total_votes: currentDecision.total_votes + 1
          };
          
          set({ currentDecision: optimisticDecision });
          
          try {
            const response = await votesApi.submitVote({
              decision_id: currentDecision.id,
              option_id: optionId
            });
            
            // Add to history
            addVoteToHistory({
              id: response.vote_id,
              decision: currentDecision,
              selectedOption: currentDecision.options.find(o => o.id === optionId)!,
              votedAt: new Date(),
              pointsEarned: response.user_stats.points_earned
            });
            
            // Update daily stats
            updateDailyStats('vote');
            
            // Update rate limits from response
            if (response.rate_limits) {
              set({ rateLimits: response.rate_limits });
            }
            
            // Clear current decision to trigger next fetch
            set({ currentDecision: null, isSubmittingVote: false });
            
            // Auto-fetch next decision
            setTimeout(() => get().fetchNextDecision(), 1500);
            
          } catch (error) {
            // Revert optimistic update
            set({ currentDecision });
            
            if (isRateLimitError(error)) {
              set({ 
                rateLimitError: {
                  message: error.message,
                  retryAfter: error.details.retry_after_seconds,
                  limits: error.details.limits
                }
              });
            } else {
              set({ error: isApiError(error) ? error.message : 'Failed to submit vote' });
            }
            
            set({ isSubmittingVote: false });
          }
        },

        // Skip decision
        skipDecision: async (reason?: string) => {
          const { currentDecision, updateDailyStats } = get();
          
          if (!currentDecision) return;
          
          set({ isSubmittingVote: true, error: null });
          
          try {
            await votesApi.skipDecision({
              decision_id: currentDecision.id,
              reason
            });
            
            updateDailyStats('skip');
            
            set({ currentDecision: null, isSubmittingVote: false });
            
            // Auto-fetch next decision
            setTimeout(() => get().fetchNextDecision(), 500);
            
          } catch (error) {
            if (isRateLimitError(error)) {
              set({ 
                rateLimitError: {
                  message: error.message,
                  retryAfter: error.details.retry_after_seconds,
                  limits: error.details.limits
                }
              });
            } else {
              set({ error: isApiError(error) ? error.message : 'Failed to skip decision' });
            }
            
            set({ isSubmittingVote: false });
          }
        },

        // Utility actions
        clearError: () => set({ error: null, rateLimitError: null }),
        
        refreshRateLimits: () => {
          const now = Date.now();
          const { rateLimits } = get();
          
          set({
            rateLimits: {
              perMinute: {
                ...rateLimits.perMinute,
                remaining: now > rateLimits.perMinute.resetAt ? 10 : rateLimits.perMinute.remaining
              },
              perHour: {
                ...rateLimits.perHour,
                remaining: now > rateLimits.perHour.resetAt ? 100 : rateLimits.perHour.remaining
              }
            }
          });
        },

        // History management
        loadVotingHistory: async () => {
          try {
            const history = await votesApi.getVoteHistory();
            set({ votingHistory: history });
          } catch (error) {
            console.error('Failed to load voting history:', error);
          }
        },

        addVoteToHistory: (vote: VoteHistoryItem) => {
          const { votingHistory } = get();
          set({
            votingHistory: [vote, ...votingHistory].slice(0, 100) // Keep last 100
          });
        },

        updateDailyStats: (action: 'vote' | 'skip') => {
          const { dailyStats } = get();
          const today = new Date().toDateString();
          
          if (dailyStats.date !== today) {
            // New day, reset stats
            set({
              dailyStats: {
                date: today,
                votesCount: action === 'vote' ? 1 : 0,
                skipsCount: action === 'skip' ? 1 : 0,
                pointsEarned: action === 'vote' ? 5 : 0,
                streak: action === 'vote' ? dailyStats.streak + 1 : 0
              }
            });
          } else {
            // Update existing day
            set({
              dailyStats: {
                ...dailyStats,
                votesCount: action === 'vote' ? dailyStats.votesCount + 1 : dailyStats.votesCount,
                skipsCount: action === 'skip' ? dailyStats.skipsCount + 1 : dailyStats.skipsCount,
                pointsEarned: action === 'vote' ? dailyStats.pointsEarned + 5 : dailyStats.pointsEarned
              }
            });
          }
        }
      }),
      {
        name: 'voting-store',
        storage: createJSONStorage(() => AsyncStorage),
        partialize: (state) => ({
          votingHistory: state.votingHistory,
          dailyStats: state.dailyStats
        })
      }
    ),
    { name: 'voting-store' }
  )
);
```

### Store Selectors (Performance Optimization)
```typescript
// Optimized selectors to prevent unnecessary re-renders
export const useCurrentDecision = () => useVotingStore(state => state.currentDecision);
export const useVotingLoading = () => useVotingStore(state => state.isLoadingDecision);
export const useVotingError = () => useVotingStore(state => state.error);
export const useRateLimitError = () => useVotingStore(state => state.rateLimitError);
export const useVotingActions = () => useVotingStore(state => ({
  fetchNextDecision: state.fetchNextDecision,
  submitVote: state.submitVote,
  skipDecision: state.skipDecision,
  clearError: state.clearError
}));
export const useDailyStats = () => useVotingStore(state => state.dailyStats);
export const useVotingHistory = () => useVotingStore(state => state.votingHistory);
```

### Type Definitions
```typescript
interface VoteHistoryItem {
  id: string;
  decision: DecisionWithOptions;
  selectedOption: Option;
  votedAt: Date;
  pointsEarned: number;
}

interface DailyVotingStats {
  date: string;
  votesCount: number;
  skipsCount: number;
  pointsEarned: number;
  streak: number;
}

interface RateLimitError {
  message: string;
  retryAfter: number;
  limits: {
    perMinute: { remaining: number; resetAt: number };
    perHour: { remaining: number; resetAt: number };
  };
}
```

## Files to Create/Modify
- `apps/mobile/store/voting.ts` - Main voting store
- `apps/mobile/store/types.ts` - Store type definitions  
- `apps/mobile/hooks/useVoting.ts` - Custom hooks for voting
- `packages/shared/types/voting.ts` - Shared voting types

## Dependencies
- `zustand` - State management
- `@react-native-async-storage/async-storage` - Persistence
- Task 007 (API services)
- Backend API endpoints

## Integration Points
- VotingCard component consumes store state
- VotingScreen uses store actions
- Profile screen displays daily stats
- History screen shows voting history

## Testing Considerations
- Test optimistic updates and rollback
- Test error handling and recovery
- Test rate limit state management
- Test persistence across app restarts
- Test concurrent action handling
- Mock API calls for predictable testing

## Performance Optimizations
- Use selectors to prevent unnecessary re-renders
- Memoize computed values
- Limit history size to prevent memory issues
- Debounce rapid API calls

## Estimated Effort
**1.5 days**

## Definition of Done
- Store manages all voting state correctly
- Optimistic updates provide smooth UX
- Error handling covers all scenarios
- Persistence works across app sessions
- Selectors optimize rendering performance
- Integration with API services complete
- Manual testing covers all state transitions
- Ready for UI component integration