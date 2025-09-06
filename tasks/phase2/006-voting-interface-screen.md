# Task 006: Build Main Voting Interface Screen

## Overview
Create the main voting screen that uses the VotingCard component and handles the full voting flow, including fetching decisions, managing state, and providing user feedback.

## Acceptance Criteria
- [ ] Replace placeholder voting screen with full implementation
- [ ] Integrate VotingCard component with real data
- [ ] Fetch decisions from API automatically
- [ ] Handle vote and skip actions
- [ ] Show loading states during API calls
- [ ] Display empty state when no decisions available
- [ ] Show error states with retry options
- [ ] Implement pull-to-refresh functionality
- [ ] Handle rate limiting feedback
- [ ] Show success feedback after votes
- [ ] Auto-fetch next decision after voting

## Technical Implementation

### Screen Structure
```tsx
const VotingScreen: React.FC = () => {
  const [currentDecision, setCurrentDecision] = useState<DecisionWithOptions | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccessFeedback, setShowSuccessFeedback] = useState(false);

  // Fetch decision logic
  const fetchNextDecision = async () => { /* ... */ };
  
  // Vote handling
  const handleVote = async (optionId: string) => { /* ... */ };
  
  // Skip handling  
  const handleSkip = async () => { /* ... */ };

  return (
    // Screen implementation
  );
};
```

### State Management Integration
```typescript
// Connect to Zustand voting store
const {
  currentDecision,
  isLoading,
  error,
  fetchDecision,
  submitVote,
  skipDecision,
  clearError
} = useVotingStore();
```

### Screen States
1. **Loading**: Skeleton card while fetching
2. **Decision Available**: Show voting card
3. **No Decisions**: Empty state with refresh option
4. **Error**: Error message with retry button
5. **Voting**: Loading overlay during vote submission
6. **Success**: Brief success animation

### API Integration
```typescript
const fetchNextDecision = async () => {
  try {
    setIsLoading(true);
    setError(null);
    const decision = await decisionsApi.getVoteDecision();
    setCurrentDecision(decision);
  } catch (error) {
    if (error.status === 404) {
      setCurrentDecision(null); // No decisions available
    } else {
      setError('Failed to load decision. Please try again.');
    }
  } finally {
    setIsLoading(false);
  }
};

const handleVote = async (optionId: string) => {
  try {
    setIsVoting(true);
    await votesApi.submitVote({
      decision_id: currentDecision!.id,
      option_id: optionId
    });
    
    // Show success feedback
    setShowSuccessFeedback(true);
    setTimeout(() => {
      setShowSuccessFeedback(false);
      fetchNextDecision(); // Get next decision
    }, 1500);
    
  } catch (error) {
    if (error.code === 'RATE_LIMIT_EXCEEDED') {
      setError(`Too many votes! Wait ${error.retry_after_seconds} seconds.`);
    } else {
      setError('Failed to submit vote. Please try again.');
    }
  } finally {
    setIsVoting(false);
  }
};
```

### User Experience Features
- **Pull-to-refresh**: Refresh decision list
- **Success animation**: Brief celebration after vote
- **Rate limit handling**: Show countdown when limited
- **Offline handling**: Show offline indicator
- **Auto-retry**: Retry failed requests automatically

### Empty State Design
```tsx
const EmptyState = () => (
  <View style={styles.emptyState}>
    <Icon name="vote-outline" size={64} color="#ccc" />
    <Text style={styles.emptyTitle}>No decisions to vote on</Text>
    <Text style={styles.emptySubtitle}>
      Check back later or create your own decision!
    </Text>
    <Button onPress={fetchNextDecision} title="Refresh" />
  </View>
);
```

### Error State Design
```tsx
const ErrorState = ({ error, onRetry }: ErrorStateProps) => (
  <View style={styles.errorState}>
    <Icon name="alert-circle" size={48} color="#ff4444" />
    <Text style={styles.errorTitle}>Something went wrong</Text>
    <Text style={styles.errorMessage}>{error}</Text>
    <Button onPress={onRetry} title="Try Again" />
  </View>
);
```

## Files to Modify/Create
- `apps/mobile/app/(tabs)/index.tsx` - Replace placeholder with full implementation
- `apps/mobile/components/voting/EmptyState.tsx` - No decisions available state
- `apps/mobile/components/voting/ErrorState.tsx` - Error handling component
- `apps/mobile/components/voting/SuccessFeedback.tsx` - Vote success animation
- `apps/mobile/store/voting.ts` - Voting state management
- `apps/mobile/services/decisions.ts` - Decision API service
- `apps/mobile/services/votes.ts` - Voting API service

## Dependencies
- Task 005 (VotingCard component)
- Task 007 (API services)
- Task 008 (Zustand store)
- Backend tasks 001-003 (API endpoints)

## User Flow
1. Screen loads → Show skeleton while fetching
2. Decision loaded → Display voting card
3. User swipes/taps to vote → Show loading overlay
4. Vote submitted → Show success animation
5. Auto-fetch next decision → Repeat cycle
6. No decisions → Show empty state with refresh
7. Error occurs → Show error with retry option

## Performance Optimizations
- Preload next decision after current vote
- Cache recent decisions to avoid refetch
- Optimize animations to run on UI thread
- Debounce rapid vote attempts
- Efficient re-renders with proper memoization

## Testing Considerations
- Test all screen states (loading, success, error, empty)
- Test vote submission flow
- Test skip functionality
- Test pull-to-refresh
- Test rate limiting behavior
- Test offline/network error scenarios
- Test rapid voting attempts
- Test deep linking back to screen

## Estimated Effort
**2 days**

## Definition of Done
- Voting screen fully functional end-to-end
- All screen states properly handled
- Smooth user experience with good feedback
- Error states are helpful and actionable
- Performance is smooth during state transitions
- Integration with backend APIs working
- Manual testing covers all user paths
- Ready for user acceptance testing