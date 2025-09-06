# Ticket: My Decisions List UI

**ID:** 313  
**Phase:** 3 - Decision Creation (Frontend)  
**Priority:** High  
**Dependencies:** 305 (Get User Decisions API), Basic UI Components  
**Estimated Effort:** 4-5 hours  

## Description
Replace the placeholder decisions.tsx screen with a fully functional list interface showing the user's created decisions. Include status indicators, vote counts, time remaining, and navigation to decision details.

## Acceptance Criteria
- [ ] Replace placeholder decisions.tsx with functional list
- [ ] Display user's created decisions with key information
- [ ] Status indicators (active, closed, expired)
- [ ] Vote counts and participation metrics
- [ ] Time remaining for active decisions
- [ ] Pull-to-refresh functionality
- [ ] Empty state when no decisions exist
- [ ] Loading states during data fetch
- [ ] Error handling and retry options
- [ ] Navigation to decision details
- [ ] Infinite scrolling or pagination
- [ ] Quick actions (close decision, view results)

## Technical Implementation

### Screen Structure
```
app/(tabs)/decisions.tsx              # Main decisions list screen
components/decisions/
├── DecisionsList.tsx                 # Main list container
├── DecisionCard.tsx                  # Individual decision item
├── DecisionStatus.tsx                # Status badge component
├── VoteMetrics.tsx                   # Vote count display
├── TimeRemaining.tsx                 # Time countdown
├── EmptyDecisions.tsx                # Empty state
├── DecisionActions.tsx               # Quick action buttons
└── LoadingDecisions.tsx              # Loading skeleton
```

### Main Decisions List
```typescript
// components/decisions/DecisionsList.tsx
import { useState, useCallback } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { useMyDecisions } from '../../hooks/useMyDecisions';
import { DecisionCard } from './DecisionCard';
import { EmptyDecisions } from './EmptyDecisions';
import { LoadingDecisions } from './LoadingDecisions';

export const DecisionsList: React.FC = () => {
  const { 
    decisions, 
    loading, 
    error, 
    refresh, 
    loadMore, 
    hasMore 
  } = useMyDecisions();
  
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  }, [refresh]);

  const handleLoadMore = useCallback(() => {
    if (hasMore && !loading) {
      loadMore();
    }
  }, [hasMore, loading, loadMore]);

  if (loading && decisions.length === 0) {
    return <LoadingDecisions />;
  }

  if (error && decisions.length === 0) {
    return (
      <ErrorState
        message={error}
        onRetry={refresh}
      />
    );
  }

  if (decisions.length === 0 && !loading) {
    return <EmptyDecisions />;
  }

  return (
    <FlatList
      data={decisions}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <DecisionCard 
          decision={item}
          onPress={() => navigateToDecision(item.id)}
        />
      )}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor="#007AFF"
        />
      }
      onEndReached={handleLoadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        loading && decisions.length > 0 ? (
          <LoadingIndicator />
        ) : null
      }
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    />
  );
};
```

### Decision Card Component
```typescript
// components/decisions/DecisionCard.tsx
import { Pressable, View, Text } from 'react-native';
import { DecisionWithResults } from '@dcide/shared/types/models';
import { DecisionStatus } from './DecisionStatus';
import { VoteMetrics } from './VoteMetrics';
import { TimeRemaining } from './TimeRemaining';
import { DecisionActions } from './DecisionActions';

interface DecisionCardProps {
  decision: DecisionWithResults;
  onPress: () => void;
}

export const DecisionCard: React.FC<DecisionCardProps> = ({
  decision,
  onPress
}) => {
  const isActive = decision.is_active && new Date(decision.expires_at) > new Date();
  const isExpired = new Date(decision.expires_at) <= new Date();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed
      ]}
      onPress={onPress}
    >
      <View style={styles.cardHeader}>
        <View style={styles.statusContainer}>
          <DecisionStatus
            isActive={isActive}
            isExpired={isExpired}
            closedAt={decision.closed_at}
          />
        </View>
        
        {isActive && (
          <TimeRemaining
            expiresAt={decision.expires_at}
            size="small"
          />
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {decision.title}
      </Text>

      {decision.description && (
        <Text style={styles.description} numberOfLines={2}>
          {decision.description}
        </Text>
      )}

      <View style={styles.optionsPreview}>
        {decision.options.slice(0, 2).map((option, index) => (
          <View key={option.id} style={styles.optionPreview}>
            <Text style={styles.optionText} numberOfLines={1}>
              {index + 1}. {option.text}
            </Text>
          </View>
        ))}
        {decision.options.length > 2 && (
          <Text style={styles.moreOptions}>
            +{decision.options.length - 2} more
          </Text>
        )}
      </View>

      <View style={styles.cardFooter}>
        <VoteMetrics
          totalVotes={decision.total_votes}
          participantCount={decision.total_votes} // Assuming 1:1 for now
          showDetails={!isActive || decision.total_votes > 0}
        />

        <DecisionActions
          decision={decision}
          isActive={isActive}
          compact={true}
        />
      </View>
    </Pressable>
  );
};
```

### Status Component
```typescript
// components/decisions/DecisionStatus.tsx
interface DecisionStatusProps {
  isActive: boolean;
  isExpired: boolean;
  closedAt: string | null;
}

export const DecisionStatus: React.FC<DecisionStatusProps> = ({
  isActive,
  isExpired,
  closedAt
}) => {
  let status: {
    text: string;
    color: string;
    backgroundColor: string;
    icon?: string;
  };

  if (closedAt) {
    status = {
      text: 'Closed',
      color: '#8E8E93',
      backgroundColor: '#F2F2F7',
      icon: '🔒'
    };
  } else if (isExpired) {
    status = {
      text: 'Expired',
      color: '#FF9500',
      backgroundColor: '#FFF3E0',
      icon: '⏰'
    };
  } else if (isActive) {
    status = {
      text: 'Active',
      color: '#34C759',
      backgroundColor: '#E8F5E8',
      icon: '🟢'
    };
  } else {
    status = {
      text: 'Inactive',
      color: '#8E8E93',
      backgroundColor: '#F2F2F7',
      icon: '⚪'
    };
  }

  return (
    <View style={[styles.badge, { backgroundColor: status.backgroundColor }]}>
      {status.icon && <Text style={styles.icon}>{status.icon}</Text>}
      <Text style={[styles.text, { color: status.color }]}>
        {status.text}
      </Text>
    </View>
  );
};
```

### Vote Metrics Component
```typescript
// components/decisions/VoteMetrics.tsx
interface VoteMetricsProps {
  totalVotes: number;
  participantCount: number;
  showDetails: boolean;
}

export const VoteMetrics: React.FC<VoteMetricsProps> = ({
  totalVotes,
  participantCount,
  showDetails
}) => {
  if (!showDetails) {
    return (
      <View style={styles.metricsContainer}>
        <Text style={styles.votesText}>Collecting votes...</Text>
      </View>
    );
  }

  return (
    <View style={styles.metricsContainer}>
      <View style={styles.metric}>
        <Text style={styles.metricNumber}>{totalVotes}</Text>
        <Text style={styles.metricLabel}>
          {totalVotes === 1 ? 'vote' : 'votes'}
        </Text>
      </View>

      {participantCount !== totalVotes && (
        <View style={styles.metric}>
          <Text style={styles.metricNumber}>{participantCount}</Text>
          <Text style={styles.metricLabel}>
            {participantCount === 1 ? 'participant' : 'participants'}
          </Text>
        </View>
      )}
    </View>
  );
};
```

### Empty State Component
```typescript
// components/decisions/EmptyDecisions.tsx
import { View, Text } from 'react-native';
import { Button } from '../Button';
import { router } from 'expo-router';

export const EmptyDecisions: React.FC = () => {
  const handleCreateFirst = () => {
    router.push('/(tabs)/create');
  };

  return (
    <View style={styles.container}>
      <View style={styles.illustration}>
        <Text style={styles.emoji}>🤔</Text>
      </View>
      
      <Text style={styles.title}>No Decisions Yet</Text>
      <Text style={styles.description}>
        Create your first decision and get help from the community!
      </Text>

      <Button
        title="Create Your First Decision"
        onPress={handleCreateFirst}
        style={styles.button}
      />

      <View style={styles.tips}>
        <Text style={styles.tipsTitle}>💡 Tips for great decisions:</Text>
        <Text style={styles.tip}>• Keep your title clear and specific</Text>
        <Text style={styles.tip}>• Provide context in the description</Text>
        <Text style={styles.tip}>• Offer 2-5 distinct options</Text>
        <Text style={styles.tip}>• Choose an appropriate time limit</Text>
      </View>
    </View>
  );
};
```

### Data Hook
```typescript
// hooks/useMyDecisions.ts
import { useState, useEffect, useCallback } from 'react';
import { decisionsApi } from '../services/decisionsApi';
import { DecisionWithResults } from '@dcide/shared/types/models';

interface UseMyDecisionsResult {
  decisions: DecisionWithResults[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  hasMore: boolean;
}

export const useMyDecisions = (): UseMyDecisionsResult => {
  const [decisions, setDecisions] = useState<DecisionWithResults[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const fetchDecisions = useCallback(async (pageNum: number = 1, append: boolean = false) => {
    try {
      if (pageNum === 1) setLoading(true);
      setError(null);

      const response = await decisionsApi.getMyDecisions({
        page: pageNum,
        limit: 20
      });

      const newDecisions = response.decisions || [];
      
      if (append) {
        setDecisions(prev => [...prev, ...newDecisions]);
      } else {
        setDecisions(newDecisions);
      }

      setHasMore(newDecisions.length === 20); // Assuming limit of 20
      setPage(pageNum);

    } catch (error: any) {
      console.error('[useMyDecisions] Error fetching decisions:', error);
      setError(error.message || 'Failed to load your decisions');
      if (!append) setDecisions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchDecisions(1, false);
  }, [fetchDecisions]);

  const loadMore = useCallback(async () => {
    if (hasMore && !loading) {
      await fetchDecisions(page + 1, true);
    }
  }, [hasMore, loading, page, fetchDecisions]);

  useEffect(() => {
    fetchDecisions();
  }, [fetchDecisions]);

  return {
    decisions,
    loading,
    error,
    refresh,
    loadMore,
    hasMore
  };
};
```

### Updated Main Screen
```typescript
// app/(tabs)/decisions.tsx
import { View } from 'react-native';
import { DecisionsList } from '../../components/decisions/DecisionsList';

export default function DecisionsScreen() {
  return (
    <View style={styles.container}>
      <DecisionsList />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
});
```

## Styling Guidelines

### Card Design
```typescript
const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
    lineHeight: 22,
  },
  description: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 12,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
  },
});
```

## Testing Checklist

### Functionality Tests
- [ ] List displays user's decisions correctly
- [ ] Pull-to-refresh updates the list
- [ ] Status indicators show correct states
- [ ] Vote counts display accurately
- [ ] Time remaining updates in real-time
- [ ] Navigation to details works
- [ ] Empty state shows when appropriate

### UI/UX Tests
- [ ] Cards have proper touch feedback
- [ ] Loading states provide clear feedback
- [ ] Smooth scrolling performance
- [ ] Proper spacing and alignment
- [ ] Status colors are distinguishable

### Edge Cases
- [ ] Handles network failures gracefully
- [ ] Shows appropriate errors for API failures
- [ ] Infinite scrolling works correctly
- [ ] Handles very long titles/descriptions
- [ ] Works with different numbers of options

## Performance Considerations
- Efficient FlatList rendering with keyExtractor
- Image lazy loading for future avatar features
- Debounced pull-to-refresh
- Optimized re-render patterns
- Memory-efficient pagination

## Accessibility Requirements
- [ ] Screen reader support for all elements
- [ ] Proper focus management
- [ ] Semantic labels for status indicators
- [ ] Touch targets meet minimum sizes
- [ ] Color contrast compliance

## Future Enhancements
- Search and filter functionality
- Sort options (recent, most voted, etc.)
- Category/tag filtering
- Bulk actions (close multiple, etc.)
- Decision templates
- Analytics integration