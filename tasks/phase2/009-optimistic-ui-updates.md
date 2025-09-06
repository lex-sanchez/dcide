# Task 009: Implement Optimistic UI Updates

## Overview
Enhance user experience by implementing optimistic UI updates that immediately reflect user actions (votes/skips) before server confirmation, with proper rollback handling for failures.

## Acceptance Criteria
- [ ] Vote counts update immediately on user action
- [ ] Visual feedback shows vote has been submitted
- [ ] Card animates out immediately after vote/skip
- [ ] Next decision loads seamlessly
- [ ] Failed votes rollback to previous state gracefully
- [ ] Loading states are minimal and non-blocking
- [ ] User can't double-tap during submission
- [ ] Smooth transitions between all states
- [ ] Network errors don't break the flow
- [ ] Rate limit errors show helpful feedback

## Technical Implementation

### Optimistic Vote Flow
```typescript
const handleOptimisticVote = async (optionId: string) => {
  const originalDecision = currentDecision;
  
  // 1. Immediately update UI
  const optimisticDecision = {
    ...originalDecision!,
    options: originalDecision!.options.map(option =>
      option.id === optionId
        ? { ...option, vote_count: option.vote_count + 1 }
        : option
    ),
    total_votes: originalDecision!.total_votes + 1,
    userVote: { option_id: optionId, created_at: new Date().toISOString() }
  };
  
  // 2. Update state optimistically
  setCurrentDecision(optimisticDecision);
  setIsVoting(true);
  
  // 3. Animate card out
  animateCardOut('vote');
  
  // 4. Show success feedback immediately
  showSuccessFeedback();
  
  try {
    // 5. Submit to server
    const response = await votesApi.submitVote({
      decision_id: originalDecision!.id,
      option_id: optionId
    });
    
    // 6. Update with server response
    updateWithServerResponse(response);
    
    // 7. Fetch next decision
    setTimeout(() => fetchNextDecision(), 1000);
    
  } catch (error) {
    // 8. Rollback on failure
    await rollbackOptimisticUpdate(originalDecision, error);
  } finally {
    setIsVoting(false);
  }
};
```

### Animation Sequences
```typescript
const animateCardOut = (direction: 'vote' | 'skip') => {
  const translateX = direction === 'vote' ? screenWidth : -screenWidth;
  const backgroundColor = direction === 'vote' ? '#4CAF50' : '#FF9800';
  
  // Animate card sliding out
  cardTranslateX.value = withTiming(translateX, {
    duration: 300,
    easing: Easing.out(Easing.cubic)
  });
  
  // Change background color during animation
  cardBackgroundColor.value = withTiming(backgroundColor, {
    duration: 200
  });
  
  // Scale down slightly for depth
  cardScale.value = withTiming(0.95, { duration: 300 });
};

const animateNextCardIn = () => {
  // Reset position off-screen
  cardTranslateX.value = 0;
  cardScale.value = withTiming(1, { duration: 300 });
  cardOpacity.value = withTiming(1, { duration: 300 });
  cardBackgroundColor.value = withTiming('#FFFFFF', { duration: 0 });
};
```

### Success Feedback Animation
```typescript
const SuccessFeedback = ({ visible, type }: SuccessFeedbackProps) => {
  const scaleValue = useSharedValue(0);
  const opacityValue = useSharedValue(0);
  
  useEffect(() => {
    if (visible) {
      scaleValue.value = withSequence(
        withTiming(1.2, { duration: 200 }),
        withTiming(1, { duration: 100 })
      );
      opacityValue.value = withTiming(1, { duration: 200 });
      
      // Auto hide after 1.5 seconds
      setTimeout(() => {
        opacityValue.value = withTiming(0, { duration: 300 });
        scaleValue.value = withTiming(0.8, { duration: 300 });
      }, 1500);
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleValue.value }],
    opacity: opacityValue.value
  }));

  return (
    <Animated.View style={[styles.successOverlay, animatedStyle]}>
      <Icon 
        name={type === 'vote' ? 'checkmark-circle' : 'close-circle'} 
        size={64} 
        color={type === 'vote' ? '#4CAF50' : '#FF9800'} 
      />
      <Text style={styles.successText}>
        {type === 'vote' ? 'Vote submitted!' : 'Decision skipped'}
      </Text>
    </Animated.View>
  );
};
```

### Rollback Mechanism
```typescript
const rollbackOptimisticUpdate = async (
  originalDecision: DecisionWithOptions,
  error: ApiError
) => {
  // 1. Animate error state
  cardBackgroundColor.value = withTiming('#FF5252', { duration: 200 });
  
  // 2. Show error feedback
  if (error.isRateLimited) {
    showRateLimitError(error.details);
  } else {
    showErrorMessage(error.message);
  }
  
  // 3. Animate card back to center
  cardTranslateX.value = withSpring(0, {
    damping: 15,
    stiffness: 150
  });
  
  // 4. Restore original state
  setCurrentDecision(originalDecision);
  
  // 5. Reset visual state after animation
  setTimeout(() => {
    cardBackgroundColor.value = withTiming('#FFFFFF', { duration: 300 });
    cardScale.value = withTiming(1, { duration: 300 });
  }, 500);
};
```

### Preventing Double Actions
```typescript
const useVotingGesture = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  
  const panGesture = Gesture.Pan()
    .enabled(!isProcessing && !isVoting) // Disable during processing
    .onUpdate((event) => {
      if (isProcessing) return;
      
      translateX.value = event.translationX;
      
      // Visual feedback
      const progress = Math.abs(event.translationX) / 100;
      cardOpacity.value = Math.max(0.7, 1 - progress * 0.3);
    })
    .onEnd((event) => {
      if (isProcessing) return;
      
      const threshold = 100;
      
      if (event.translationX > threshold) {
        setIsProcessing(true);
        handleOptimisticVote(selectedOptionId);
      } else if (event.translationX < -threshold) {
        setIsProcessing(true);
        handleOptimisticSkip();
      } else {
        // Snap back
        translateX.value = withSpring(0);
        cardOpacity.value = withTiming(1);
      }
    });
    
  return panGesture;
};
```

### Network State Integration
```typescript
const useNetworkAwareUpdates = () => {
  const [isOnline, setIsOnline] = useState(true);
  
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected ?? false);
      
      if (state.isConnected && hasQueuedActions()) {
        processQueuedActions();
      }
    });
    
    return unsubscribe;
  }, []);
  
  const queueActionForRetry = (action: QueuedAction) => {
    if (!isOnline) {
      // Queue for when online
      addToActionQueue(action);
      showOfflineMessage();
    }
  };
};
```

### Progress Indicators
```typescript
const VotingProgressIndicator = ({ isVoting, progress }: Props) => {
  const progressValue = useSharedValue(0);
  
  useEffect(() => {
    if (isVoting) {
      progressValue.value = withTiming(1, { 
        duration: 2000,
        easing: Easing.linear 
      });
    } else {
      progressValue.value = 0;
    }
  }, [isVoting]);
  
  const animatedStyle = useAnimatedStyle(() => ({
    width: `${progressValue.value * 100}%`
  }));
  
  return (
    <View style={styles.progressContainer}>
      <Animated.View style={[styles.progressBar, animatedStyle]} />
    </View>
  );
};
```

## Files to Modify
- `apps/mobile/components/voting/VotingCard.tsx` - Add optimistic updates
- `apps/mobile/components/voting/SuccessFeedback.tsx` - Create success animation
- `apps/mobile/components/voting/ErrorFeedback.tsx` - Create error feedback
- `apps/mobile/store/voting.ts` - Add optimistic update logic
- `apps/mobile/hooks/useVotingGestures.ts` - Gesture handling with optimistic updates
- `apps/mobile/hooks/useNetworkState.ts` - Network-aware updates
- `apps/mobile/app/(tabs)/index.tsx` - Integrate optimistic flow

## Dependencies
- Task 005 (VotingCard component)
- Task 008 (Zustand store)
- `react-native-reanimated` - Animations
- `react-native-gesture-handler` - Gestures
- `@react-native-community/netinfo` - Network status

## Animation Specifications
### Timing
- Card slide out: 300ms ease-out
- Success feedback: 200ms scale-in, 1500ms display, 300ms fade-out
- Error rollback: 500ms spring-back
- Next card in: 300ms fade-in

### Visual Feedback
- Vote success: Green background, checkmark icon
- Skip success: Orange background, close icon  
- Error state: Red background, alert icon
- Loading: Subtle progress indicator

## Testing Considerations
- Test optimistic updates with network disabled
- Test rollback behavior on API errors
- Test rapid user interactions
- Test animation performance on older devices
- Test state consistency after failures
- Test offline queueing (if implemented)

## Performance Optimizations
- Use native driver for animations
- Debounce rapid gestures
- Limit animation complexity
- Efficient state updates
- Memory management for queued actions

## Estimated Effort
**2 days**

## Definition of Done
- Vote feedback is immediate and smooth
- Failed votes rollback gracefully
- No UI blocking during network calls
- Animations are smooth on target devices
- Error states provide clear feedback
- User cannot cause duplicate submissions
- State remains consistent through all flows
- Manual testing covers all edge cases
- Ready for user acceptance testing