import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  StyleSheet, 
  RefreshControl, 
  ActivityIndicator,
  Pressable 
} from 'react-native';
import { MyDecisionItem } from '@dcide/shared/types/api';
import { decisionsApi } from '../../services/decisionsApi';
import { DecisionCard } from './DecisionCard';

interface DecisionsListProps {
  onDecisionPress?: (decision: MyDecisionItem) => void;
}

type StatusFilter = 'all' | 'active' | 'closed';

export function DecisionsList({ onDecisionPress }: DecisionsListProps) {
  const [decisions, setDecisions] = useState<MyDecisionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const PAGE_SIZE = 20;
  const [currentPage, setCurrentPage] = useState(0);

  const loadDecisions = useCallback(async (
    isRefresh = false,
    filter: StatusFilter = statusFilter
  ) => {
    try {
      setError(null);
      
      if (isRefresh) {
        setIsRefreshing(true);
        setCurrentPage(0);
      }
      
      const offset = isRefresh ? 0 : currentPage * PAGE_SIZE;
      const params = {
        limit: PAGE_SIZE,
        offset,
        ...(filter !== 'all' && { status: filter })
      };

      const response = await decisionsApi.getMyDecisions(params);
      
      if (isRefresh) {
        setDecisions(response.decisions);
      } else {
        setDecisions(prev => [...prev, ...response.decisions]);
      }
      
      setHasMore(response.pagination.hasMore);
      
      if (!isRefresh) {
        setCurrentPage(prev => prev + 1);
      }
    } catch (err: any) {
      console.error('Error loading decisions:', err);
      setError(err.message || 'Failed to load decisions');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  }, [currentPage, statusFilter, PAGE_SIZE]);

  const handleRefresh = useCallback(() => {
    loadDecisions(true);
  }, [loadDecisions]);

  const handleLoadMore = useCallback(() => {
    if (!isLoadingMore && hasMore && !isLoading) {
      setIsLoadingMore(true);
      loadDecisions(false);
    }
  }, [isLoadingMore, hasMore, isLoading, loadDecisions]);

  const handleFilterChange = useCallback((filter: StatusFilter) => {
    if (filter !== statusFilter) {
      setStatusFilter(filter);
      setCurrentPage(0);
      setIsLoading(true);
      loadDecisions(true, filter);
    }
  }, [statusFilter, loadDecisions]);

  useEffect(() => {
    loadDecisions(true);
  }, []);

  const renderDecision = ({ item }: { item: MyDecisionItem }) => (
    <DecisionCard 
      decision={item} 
      onPress={() => onDecisionPress?.(item)}
    />
  );

  const renderLoadMoreFooter = () => {
    if (!isLoadingMore) return null;
    
    return (
      <View style={styles.loadingFooter}>
        <ActivityIndicator size="small" color="#6366F1" />
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>
        {statusFilter === 'active' 
          ? 'No Active Decisions' 
          : statusFilter === 'closed' 
          ? 'No Closed Decisions' 
          : 'No Decisions Yet'}
      </Text>
      <Text style={styles.emptyMessage}>
        {statusFilter === 'all' 
          ? 'Create your first decision to get started!'
          : `You don't have any ${statusFilter} decisions.`}
      </Text>
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.errorState}>
      <Text style={styles.errorTitle}>Unable to Load Decisions</Text>
      <Text style={styles.errorMessage}>{error}</Text>
      <Pressable style={styles.retryButton} onPress={() => loadDecisions(true)}>
        <Text style={styles.retryText}>Try Again</Text>
      </Pressable>
    </View>
  );

  const renderFilterButtons = () => (
    <View style={styles.filterContainer}>
      {(['all', 'active', 'closed'] as StatusFilter[]).map((filter) => (
        <Pressable
          key={filter}
          style={[
            styles.filterButton,
            statusFilter === filter && styles.activeFilterButton
          ]}
          onPress={() => handleFilterChange(filter)}
        >
          <Text style={[
            styles.filterText,
            statusFilter === filter && styles.activeFilterText
          ]}>
            {filter === 'all' ? 'All' : filter === 'active' ? 'Active' : 'Closed'}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  if (isLoading && decisions.length === 0) {
    return (
      <View style={styles.container}>
        {renderFilterButtons()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading your decisions...</Text>
        </View>
      </View>
    );
  }

  if (error && decisions.length === 0) {
    return (
      <View style={styles.container}>
        {renderFilterButtons()}
        {renderErrorState()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderFilterButtons()}
      
      <FlatList
        data={decisions}
        renderItem={renderDecision}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={['#6366F1']}
            tintColor="#6366F1"
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListFooterComponent={renderLoadMoreFooter}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={[
          styles.listContainer,
          decisions.length === 0 && styles.emptyContainer
        ]}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  activeFilterButton: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  filterText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  activeFilterText: {
    color: '#FFFFFF',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  emptyContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
  },
  loadingFooter: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#DC2626',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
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
});