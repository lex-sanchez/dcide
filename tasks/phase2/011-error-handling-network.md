# Task 011: Implement Comprehensive Error Handling and Network Recovery

## Overview
Implement robust error handling for network failures, API errors, and offline scenarios with automatic retry logic and user-friendly error messages.

## Acceptance Criteria
- [ ] Handle all network error scenarios gracefully
- [ ] Implement exponential backoff retry logic
- [ ] Show contextual error messages to users
- [ ] Support offline mode with queued actions
- [ ] Provide manual retry options for failed requests
- [ ] Log errors for debugging without exposing sensitive data
- [ ] Handle rate limiting errors with countdown timers
- [ ] Support partial connectivity scenarios
- [ ] Maintain app functionality during network issues
- [ ] Recover automatically when connection is restored

## Technical Implementation

### Error Classification System
```typescript
enum ErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  API_ERROR = 'API_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  AUTHENTICATION_ERROR = 'AUTH_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  SERVER_ERROR = 'SERVER_ERROR',
  OFFLINE_ERROR = 'OFFLINE_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR'
}

interface AppError {
  type: ErrorType;
  message: string;
  originalError?: Error;
  retryable: boolean;
  userMessage: string;
  action?: 'retry' | 'refresh' | 'login' | 'wait';
  retryAfter?: number;
  context?: any;
}

class ErrorClassifier {
  static classify(error: any): AppError {
    if (error instanceof ApiError) {
      return this.classifyApiError(error);
    }
    
    if (error.code === 'NETWORK_REQUEST_FAILED') {
      return {
        type: ErrorType.NETWORK_ERROR,
        message: 'Network request failed',
        userMessage: 'Check your internet connection and try again',
        retryable: true,
        action: 'retry'
      };
    }
    
    if (error.name === 'TimeoutError') {
      return {
        type: ErrorType.TIMEOUT_ERROR,
        message: 'Request timed out',
        userMessage: 'The request is taking too long. Try again.',
        retryable: true,
        action: 'retry'
      };
    }
    
    // Default unknown error
    return {
      type: ErrorType.API_ERROR,
      message: error.message || 'Unknown error occurred',
      userMessage: 'Something went wrong. Please try again.',
      retryable: true,
      action: 'retry'
    };
  }
  
  private static classifyApiError(error: ApiError): AppError {
    switch (error.status) {
      case 401:
        return {
          type: ErrorType.AUTHENTICATION_ERROR,
          message: 'Authentication failed',
          userMessage: 'Please log in again',
          retryable: false,
          action: 'login'
        };
        
      case 429:
        return {
          type: ErrorType.RATE_LIMIT_ERROR,
          message: 'Rate limit exceeded',
          userMessage: `You're voting too fast! Wait ${error.details.retry_after_seconds} seconds.`,
          retryable: true,
          action: 'wait',
          retryAfter: error.details.retry_after_seconds
        };
        
      case 422:
        return {
          type: ErrorType.VALIDATION_ERROR,
          message: 'Invalid request data',
          userMessage: 'Please check your input and try again',
          retryable: false,
          action: 'refresh'
        };
        
      case 500:
      case 502:
      case 503:
      case 504:
        return {
          type: ErrorType.SERVER_ERROR,
          message: 'Server error',
          userMessage: 'Our servers are having issues. Try again in a moment.',
          retryable: true,
          action: 'retry'
        };
        
      default:
        return {
          type: ErrorType.API_ERROR,
          message: error.message,
          userMessage: error.message || 'Something went wrong',
          retryable: true,
          action: 'retry'
        };
    }
  }
}
```

### Retry Logic with Exponential Backoff
```typescript
interface RetryOptions {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryCondition?: (error: AppError) => boolean;
}

class RetryManager {
  private static defaultOptions: RetryOptions = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffMultiplier: 2,
    retryCondition: (error) => error.retryable
  };
  
  static async withRetry<T>(
    operation: () => Promise<T>,
    options: Partial<RetryOptions> = {}
  ): Promise<T> {
    const opts = { ...this.defaultOptions, ...options };
    let lastError: AppError;
    
    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        const classifiedError = ErrorClassifier.classify(error);
        lastError = classifiedError;
        
        // Don't retry if not retryable or last attempt
        if (!opts.retryCondition!(classifiedError) || attempt === opts.maxAttempts) {
          throw classifiedError;
        }
        
        // Calculate delay
        const delay = Math.min(
          opts.baseDelay * Math.pow(opts.backoffMultiplier, attempt - 1),
          opts.maxDelay
        );
        
        // Add jitter to prevent thundering herd
        const jitteredDelay = delay + Math.random() * 1000;
        
        await this.delay(jitteredDelay);
      }
    }
    
    throw lastError!;
  }
  
  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### Network Status Integration
```typescript
interface NetworkState {
  isConnected: boolean;
  isInternetReachable: boolean;
  type: string;
  connectionQuality: 'poor' | 'fair' | 'good' | 'excellent';
}

const useNetworkStatus = () => {
  const [networkState, setNetworkState] = useState<NetworkState>({
    isConnected: true,
    isInternetReachable: true,
    type: 'wifi',
    connectionQuality: 'good'
  });
  
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const quality = determineConnectionQuality(state);
      
      setNetworkState({
        isConnected: state.isConnected ?? false,
        isInternetReachable: state.isInternetReachable ?? false,
        type: state.type,
        connectionQuality: quality
      });
    });
    
    return unsubscribe;
  }, []);
  
  return networkState;
};

const determineConnectionQuality = (state: NetInfoState): 'poor' | 'fair' | 'good' | 'excellent' => {
  if (!state.isConnected) return 'poor';
  
  if (state.type === 'cellular' && state.details.cellularGeneration) {
    switch (state.details.cellularGeneration) {
      case '2g': return 'poor';
      case '3g': return 'fair';
      case '4g': return 'good';
      case '5g': return 'excellent';
    }
  }
  
  if (state.type === 'wifi') return 'good';
  
  return 'fair';
};
```

### Offline Queue Management
```typescript
interface QueuedAction {
  id: string;
  type: 'vote' | 'skip' | 'create_decision';
  payload: any;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
}

class OfflineQueue {
  private queue: QueuedAction[] = [];
  private isProcessing = false;
  
  async addAction(action: Omit<QueuedAction, 'id' | 'timestamp' | 'retryCount'>): Promise<void> {
    const queuedAction: QueuedAction = {
      ...action,
      id: generateUniqueId(),
      timestamp: Date.now(),
      retryCount: 0
    };
    
    this.queue.push(queuedAction);
    await this.persistQueue();
    
    // Try to process if online
    if (await this.isOnline()) {
      this.processQueue();
    }
  }
  
  async processQueue(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) return;
    
    this.isProcessing = true;
    
    try {
      const actionsToProcess = [...this.queue];
      
      for (const action of actionsToProcess) {
        try {
          await this.executeAction(action);
          this.removeFromQueue(action.id);
        } catch (error) {
          const classifiedError = ErrorClassifier.classify(error);
          
          if (!classifiedError.retryable || action.retryCount >= action.maxRetries) {
            this.removeFromQueue(action.id);
            this.notifyActionFailed(action, classifiedError);
          } else {
            action.retryCount++;
            await this.persistQueue();
          }
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }
  
  private async executeAction(action: QueuedAction): Promise<void> {
    switch (action.type) {
      case 'vote':
        return votesApi.submitVote(action.payload);
      case 'skip':
        return votesApi.skipDecision(action.payload);
      case 'create_decision':
        return decisionsApi.createDecision(action.payload);
      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }
  
  private removeFromQueue(actionId: string): void {
    this.queue = this.queue.filter(action => action.id !== actionId);
    this.persistQueue();
  }
  
  private async persistQueue(): Promise<void> {
    await AsyncStorage.setItem('offline_queue', JSON.stringify(this.queue));
  }
  
  async loadQueue(): Promise<void> {
    const stored = await AsyncStorage.getItem('offline_queue');
    if (stored) {
      this.queue = JSON.parse(stored);
    }
  }
  
  private async isOnline(): Promise<boolean> {
    const state = await NetInfo.fetch();
    return state.isConnected && state.isInternetReachable;
  }
}
```

### Error Display Components
```typescript
const ErrorBoundary = ({ children }: { children: React.ReactNode }) => {
  const [hasError, setHasError] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  
  const handleError = (error: AppError) => {
    setHasError(true);
    setError(error);
    
    // Log error for debugging
    console.error('App Error:', error);
    
    // Report to crash analytics (if configured)
    // crashlytics().recordError(error);
  };
  
  const retry = () => {
    setHasError(false);
    setError(null);
  };
  
  if (hasError && error) {
    return <ErrorScreen error={error} onRetry={retry} />;
  }
  
  return (
    <ErrorHandler onError={handleError}>
      {children}
    </ErrorHandler>
  );
};

const ErrorScreen = ({ error, onRetry }: { error: AppError; onRetry: () => void }) => {
  const [countdown, setCountdown] = useState(error.retryAfter || 0);
  
  useEffect(() => {
    if (countdown > 0) {
      const timer = setInterval(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
      
      return () => clearInterval(timer);
    }
  }, [countdown]);
  
  const getErrorIcon = () => {
    switch (error.type) {
      case ErrorType.NETWORK_ERROR:
      case ErrorType.OFFLINE_ERROR:
        return 'wifi-off';
      case ErrorType.RATE_LIMIT_ERROR:
        return 'time';
      case ErrorType.AUTHENTICATION_ERROR:
        return 'lock-closed';
      case ErrorType.SERVER_ERROR:
        return 'server';
      default:
        return 'alert-circle';
    }
  };
  
  return (
    <View style={styles.errorContainer}>
      <Icon name={getErrorIcon()} size={64} color="#FF6B6B" />
      <Text style={styles.errorTitle}>
        {getErrorTitle(error.type)}
      </Text>
      <Text style={styles.errorMessage}>
        {error.userMessage}
      </Text>
      
      {error.action === 'wait' && countdown > 0 && (
        <Text style={styles.countdownText}>
          Try again in {countdown} seconds
        </Text>
      )}
      
      {error.action === 'retry' && countdown === 0 && (
        <Button
          title="Try Again"
          onPress={onRetry}
          style={styles.retryButton}
        />
      )}
      
      {error.action === 'login' && (
        <Button
          title="Log In Again"
          onPress={() => navigateToLogin()}
          style={styles.loginButton}
        />
      )}
    </View>
  );
};
```

### Integration with Voting Flow
```typescript
const enhancedVotingActions = {
  fetchNextDecision: async () => {
    try {
      set({ isLoadingDecision: true, error: null });
      
      const decision = await RetryManager.withRetry(
        () => decisionsApi.getVoteDecision(),
        { maxAttempts: 2 }
      );
      
      set({ currentDecision: decision, isLoadingDecision: false });
      
    } catch (error) {
      const appError = ErrorClassifier.classify(error);
      
      if (appError.type === ErrorType.OFFLINE_ERROR) {
        set({ error: 'You\'re offline. Check your connection.' });
      } else {
        set({ error: appError.userMessage });
      }
      
      set({ isLoadingDecision: false });
    }
  },

  submitVote: async (optionId: string) => {
    const { currentDecision } = get();
    if (!currentDecision) return;
    
    const networkState = await NetInfo.fetch();
    
    if (!networkState.isConnected) {
      // Queue for offline processing
      await offlineQueue.addAction({
        type: 'vote',
        payload: { decision_id: currentDecision.id, option_id: optionId },
        maxRetries: 3
      });
      
      // Show offline message
      set({ error: 'Vote queued for when you\'re back online' });
      return;
    }
    
    try {
      set({ isSubmittingVote: true, error: null });
      
      const response = await RetryManager.withRetry(
        () => votesApi.submitVote({
          decision_id: currentDecision.id,
          option_id: optionId
        })
      );
      
      // Success handling...
      
    } catch (error) {
      const appError = ErrorClassifier.classify(error);
      set({ error: appError.userMessage });
    } finally {
      set({ isSubmittingVote: false });
    }
  }
};
```

## Files to Create/Modify
- `apps/mobile/services/errors/ErrorClassifier.ts` - Error classification system
- `apps/mobile/services/errors/RetryManager.ts` - Retry logic implementation
- `apps/mobile/services/offline/OfflineQueue.ts` - Offline action queueing
- `apps/mobile/components/errors/ErrorBoundary.tsx` - App-level error handling
- `apps/mobile/components/errors/ErrorScreen.tsx` - Error display UI
- `apps/mobile/components/errors/NetworkStatus.tsx` - Connection status indicator
- `apps/mobile/hooks/useNetworkStatus.ts` - Network monitoring hook
- `apps/mobile/store/voting.ts` - Enhanced error handling in store
- `apps/mobile/utils/errorUtils.ts` - Error utilities

## Dependencies
- `@react-native-community/netinfo` - Network status monitoring
- `@react-native-async-storage/async-storage` - Offline queue persistence
- React Error Boundaries for error catching

## Testing Considerations
- Test various network failure scenarios
- Test offline queue functionality
- Test retry logic with different error types
- Test error UI with different error states
- Test automatic recovery when network is restored
- Mock network conditions for consistent testing

## Performance Considerations
- Limit offline queue size
- Efficient error state management
- Avoid blocking UI during error handling
- Optimize retry timing to not overwhelm server

## Estimated Effort
**2.5 days**

## Definition of Done
- All network errors are handled gracefully
- Users get clear, actionable error messages
- Offline functionality works correctly
- Automatic retry and recovery work as expected
- Error states don't break the user experience
- Performance remains good during error conditions
- Manual testing covers all error scenarios
- Ready for production deployment with robust error handling