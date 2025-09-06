# Task 012: Implement Voting Cooldown and Rate Limit Feedback

## Overview
Create user-friendly feedback mechanisms for rate limiting, including visual countdown timers, progress indicators, and helpful messaging to guide users through cooldown periods.

## Acceptance Criteria
- [ ] Display countdown timers for rate limit cooldowns
- [ ] Show progress indicators for remaining rate limit capacity
- [ ] Provide clear messaging about rate limit reasons
- [ ] Disable voting interface during cooldown periods
- [ ] Show estimated time until next vote is available
- [ ] Implement visual feedback for approaching rate limits
- [ ] Display daily/hourly vote quotas and remaining counts
- [ ] Provide tips for better voting behavior during cooldowns
- [ ] Auto-refresh interface when cooldown expires
- [ ] Handle multiple rate limit types (per-minute and per-hour)

## Technical Implementation

### Rate Limit State Management
```typescript
interface RateLimitState {
  perMinute: {
    limit: number;
    remaining: number;
    resetAt: number;
    blocked: boolean;
  };
  perHour: {
    limit: number;
    remaining: number;
    resetAt: number;
    blocked: boolean;
  };
  nextAvailableAt: number;
  reason?: string;
}

const useRateLimitStore = create<RateLimitState & Actions>((set, get) => ({
  perMinute: {
    limit: 10,
    remaining: 10,
    resetAt: 0,
    blocked: false
  },
  perHour: {
    limit: 100,
    remaining: 100,
    resetAt: 0,
    blocked: false
  },
  nextAvailableAt: 0,
  reason: undefined,

  updateRateLimits: (limits: RateLimitResponse) => {
    const now = Date.now();
    
    set({
      perMinute: {
        limit: limits.perMinute.limit,
        remaining: limits.perMinute.remaining,
        resetAt: limits.perMinute.resetAt,
        blocked: limits.perMinute.remaining <= 0
      },
      perHour: {
        limit: limits.perHour.limit,
        remaining: limits.perHour.remaining,
        resetAt: limits.perHour.resetAt,
        blocked: limits.perHour.remaining <= 0
      },
      nextAvailableAt: limits.nextAvailableAt || 0
    });
  },

  isBlocked: () => {
    const { perMinute, perHour } = get();
    return perMinute.blocked || perHour.blocked;
  },

  getTimeUntilReset: () => {
    const { perMinute, perHour, nextAvailableAt } = get();
    const now = Date.now();
    
    if (nextAvailableAt > now) {
      return nextAvailableAt - now;
    }
    
    if (perMinute.blocked) {
      return Math.max(0, perMinute.resetAt - now);
    }
    
    if (perHour.blocked) {
      return Math.max(0, perHour.resetAt - now);
    }
    
    return 0;
  }
}));
```

### Countdown Timer Component
```typescript
const CountdownTimer = ({ targetTime, onComplete }: CountdownTimerProps) => {
  const [timeRemaining, setTimeRemaining] = useState(0);
  
  useEffect(() => {
    const updateCountdown = () => {
      const now = Date.now();
      const remaining = Math.max(0, targetTime - now);
      
      setTimeRemaining(remaining);
      
      if (remaining <= 0) {
        onComplete?.();
      }
    };
    
    // Update immediately
    updateCountdown();
    
    // Then update every second
    const interval = setInterval(updateCountdown, 1000);
    
    return () => clearInterval(interval);
  }, [targetTime, onComplete]);
  
  const formatTime = (ms: number): string => {
    const totalSeconds = Math.ceil(ms / 1000);
    
    if (totalSeconds < 60) {
      return `${totalSeconds}s`;
    } else if (totalSeconds < 3600) {
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      return `${minutes}m ${seconds}s`;
    } else {
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      return `${hours}h ${minutes}m`;
    }
  };
  
  return (
    <View style={styles.countdownContainer}>
      <Text style={styles.countdownText}>
        {formatTime(timeRemaining)}
      </Text>
    </View>
  );
};
```

### Rate Limit Feedback Component
```typescript
const RateLimitFeedback = () => {
  const {
    perMinute,
    perHour,
    isBlocked,
    getTimeUntilReset,
    updateRateLimits
  } = useRateLimitStore();
  
  const blocked = isBlocked();
  const timeUntilReset = getTimeUntilReset();
  
  if (!blocked && perMinute.remaining > 3 && perHour.remaining > 10) {
    return null; // No need to show feedback when limits are comfortable
  }
  
  const getWarningLevel = (): 'info' | 'warning' | 'danger' => {
    if (blocked) return 'danger';
    if (perMinute.remaining <= 2 || perHour.remaining <= 5) return 'warning';
    return 'info';
  };
  
  const getWarningMessage = (): string => {
    if (blocked) {
      if (perMinute.blocked) {
        return 'You\'re voting too quickly! Take a short break.';
      } else {
        return 'You\'ve reached your hourly limit. Come back later!';
      }
    }
    
    if (perMinute.remaining <= 2) {
      return 'Slow down! You have limited votes per minute.';
    }
    
    if (perHour.remaining <= 10) {
      return `Only ${perHour.remaining} votes left today. Use them wisely!`;
    }
    
    return 'Getting close to your voting limits.';
  };
  
  const warningLevel = getWarningLevel();
  const warningMessage = getWarningMessage();
  
  return (
    <View style={[styles.feedbackContainer, styles[warningLevel]]}>
      <View style={styles.feedbackHeader}>
        <Icon 
          name={blocked ? 'time' : 'information-circle'} 
          size={20} 
          color={styles[warningLevel].color} 
        />
        <Text style={[styles.feedbackTitle, { color: styles[warningLevel].color }]}>
          {blocked ? 'Voting Paused' : 'Heads Up!'}
        </Text>
      </View>
      
      <Text style={styles.feedbackMessage}>
        {warningMessage}
      </Text>
      
      {blocked && (
        <View style={styles.cooldownSection}>
          <Text style={styles.cooldownLabel}>Next vote available in:</Text>
          <CountdownTimer 
            targetTime={Date.now() + timeUntilReset}
            onComplete={() => updateRateLimits}
          />
        </View>
      )}
      
      <View style={styles.limitsDisplay}>
        <LimitProgressBar
          label="Per minute"
          current={perMinute.remaining}
          max={perMinute.limit}
          color="#2196F3"
        />
        <LimitProgressBar
          label="Per hour"
          current={perHour.remaining}
          max={perHour.limit}
          color="#4CAF50"
        />
      </View>
      
      {!blocked && (
        <Text style={styles.tipText}>
          💡 Vote thoughtfully to make your remaining votes count!
        </Text>
      )}
    </View>
  );
};
```

### Progress Bar Component
```typescript
const LimitProgressBar = ({ label, current, max, color }: ProgressBarProps) => {
  const percentage = (current / max) * 100;
  const animatedWidth = useSharedValue(percentage);
  
  useEffect(() => {
    animatedWidth.value = withTiming(percentage, { duration: 500 });
  }, [percentage]);
  
  const animatedStyle = useAnimatedStyle(() => ({
    width: `${animatedWidth.value}%`
  }));
  
  const getBarColor = () => {
    if (percentage > 50) return color;
    if (percentage > 20) return '#FF9800';
    return '#F44336';
  };
  
  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressHeader}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressValue}>{current}/{max}</Text>
      </View>
      
      <View style={styles.progressBarTrack}>
        <Animated.View 
          style={[
            styles.progressBarFill,
            { backgroundColor: getBarColor() },
            animatedStyle
          ]} 
        />
      </View>
    </View>
  );
};
```

### Voting Interface Integration
```typescript
const VotingCard = ({ decision, onVote, onSkip }: VotingCardProps) => {
  const { isBlocked, perMinute, perHour } = useRateLimitStore();
  const blocked = isBlocked();
  
  const cardOpacity = useSharedValue(blocked ? 0.5 : 1);
  const cardScale = useSharedValue(blocked ? 0.95 : 1);
  
  useEffect(() => {
    cardOpacity.value = withTiming(blocked ? 0.5 : 1, { duration: 300 });
    cardScale.value = withTiming(blocked ? 0.95 : 1, { duration: 300 });
  }, [blocked]);
  
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }]
  }));
  
  const handleVote = (optionId: string) => {
    if (blocked) {
      // Show brief feedback that voting is disabled
      showMessage('Please wait before voting again');
      return;
    }
    onVote(optionId);
  };
  
  const handleSkip = () => {
    if (blocked) {
      showMessage('Please wait before skipping again');
      return;
    }
    onSkip();
  };
  
  return (
    <View style={styles.container}>
      <RateLimitFeedback />
      
      <Animated.View style={[styles.card, animatedStyle]}>
        {/* Decision content */}
        <DecisionContent decision={decision} />
        
        {/* Action buttons with disabled state */}
        <View style={styles.actions}>
          {decision.options.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.optionButton,
                blocked && styles.optionButtonDisabled
              ]}
              onPress={() => handleVote(option.id)}
              disabled={blocked}
            >
              <Text style={[
                styles.optionText,
                blocked && styles.optionTextDisabled
              ]}>
                {option.text}
              </Text>
            </TouchableOpacity>
          ))}
          
          <TouchableOpacity
            style={[
              styles.skipButton,
              blocked && styles.skipButtonDisabled
            ]}
            onPress={handleSkip}
            disabled={blocked}
          >
            <Text style={[
              styles.skipText,
              blocked && styles.skipTextDisabled
            ]}>
              Skip
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
      
      {blocked && (
        <View style={styles.blockedOverlay}>
          <Icon name="pause-circle" size={48} color="#666" />
          <Text style={styles.blockedText}>
            Voting temporarily paused
          </Text>
        </View>
      )}
    </View>
  );
};
```

### Automatic Refresh Logic
```typescript
const useRateLimitRefresh = () => {
  const { getTimeUntilReset, updateRateLimits } = useRateLimitStore();
  const { fetchNextDecision } = useVotingStore();
  
  useEffect(() => {
    const checkRateLimit = () => {
      const timeUntilReset = getTimeUntilReset();
      
      if (timeUntilReset <= 0) {
        // Rate limit has expired, refresh limits
        updateRateLimits({
          perMinute: { limit: 10, remaining: 10, resetAt: Date.now() + 60000 },
          perHour: { limit: 100, remaining: 100, resetAt: Date.now() + 3600000 }
        });
        
        // Fetch new decision if none available
        const { currentDecision } = useVotingStore.getState();
        if (!currentDecision) {
          fetchNextDecision();
        }
        
        return;
      }
      
      // Schedule next check for when rate limit resets
      setTimeout(checkRateLimit, timeUntilReset + 1000);
    };
    
    // Start checking
    const timeUntilReset = getTimeUntilReset();
    if (timeUntilReset > 0) {
      setTimeout(checkRateLimit, timeUntilReset + 1000);
    }
  }, []);
};
```

### Helpful Tips Component
```typescript
const RateLimitTips = ({ isVisible }: { isVisible: boolean }) => {
  const tips = [
    "Take time to read each decision carefully",
    "Quality votes help others make better decisions", 
    "Your voting streak grows with consistent daily voting",
    "Rate limits help keep the platform fair for everyone",
    "Premium users get higher voting limits"
  ];
  
  const [currentTip, setCurrentTip] = useState(0);
  
  useEffect(() => {
    if (!isVisible) return;
    
    const interval = setInterval(() => {
      setCurrentTip(prev => (prev + 1) % tips.length);
    }, 4000);
    
    return () => clearInterval(interval);
  }, [isVisible]);
  
  if (!isVisible) return null;
  
  return (
    <View style={styles.tipsContainer}>
      <Icon name="lightbulb" size={16} color="#FFA000" />
      <Text style={styles.tipText}>
        {tips[currentTip]}
      </Text>
    </View>
  );
};
```

## Files to Create/Modify
- `apps/mobile/store/rateLimits.ts` - Rate limit state management
- `apps/mobile/components/voting/RateLimitFeedback.tsx` - Main feedback component
- `apps/mobile/components/voting/CountdownTimer.tsx` - Countdown timer
- `apps/mobile/components/voting/LimitProgressBar.tsx` - Progress indicators  
- `apps/mobile/components/voting/RateLimitTips.tsx` - Helpful tips display
- `apps/mobile/components/voting/VotingCard.tsx` - Integrate rate limit feedback
- `apps/mobile/hooks/useRateLimitRefresh.ts` - Auto refresh logic
- `apps/mobile/store/voting.ts` - Integrate rate limit updates

## Dependencies
- Task 004 (Rate limiting backend)
- Task 008 (Voting state management) 
- `react-native-reanimated` - Smooth animations
- Existing voting components

## Design Specifications
### Colors
- Info state: Blue (#2196F3)
- Warning state: Orange (#FF9800) 
- Danger state: Red (#F44336)
- Success state: Green (#4CAF50)

### Animation Timing
- Countdown updates: 1000ms intervals
- Progress bar changes: 500ms ease
- Card disable/enable: 300ms fade
- Tip rotation: 4000ms intervals

## Testing Considerations
- Test countdown accuracy
- Test rate limit state transitions
- Test automatic refresh when limits reset
- Test UI feedback for different limit scenarios
- Test with rapid user interactions
- Test progress bar animations

## User Experience Goals
- Make rate limiting feel informative, not punitive
- Provide clear expectations about when voting resumes
- Give users productive things to do during cooldowns
- Make the interface feel responsive even when disabled

## Estimated Effort
**1.5 days**

## Definition of Done
- Rate limit feedback is clear and helpful
- Countdown timers are accurate and update smoothly
- Voting interface responds appropriately to rate limits
- Progress indicators provide useful visual feedback
- Automatic refresh works when limits reset
- Users understand why they're rate limited
- Interface remains engaging during cooldown periods
- Manual testing covers all rate limit scenarios
- Ready for user feedback and refinement