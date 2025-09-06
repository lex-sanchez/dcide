# Task 010: Implement Vote History Tracking and Persistence

## Overview
Implement comprehensive vote history tracking that persists user voting behavior locally and provides insights into their voting patterns and statistics.

## Acceptance Criteria
- [ ] Track all user votes with decision details
- [ ] Store voting history locally with AsyncStorage
- [ ] Display vote history in profile/history screen
- [ ] Calculate and display voting statistics
- [ ] Show daily/weekly voting patterns
- [ ] Handle history cleanup and size limits
- [ ] Support vote history export (future-ready)
- [ ] Include skip history for completeness
- [ ] Sync with backend when available
- [ ] Provide search/filter capabilities

## Technical Implementation

### History Data Structure
```typescript
interface VoteHistoryEntry {
  id: string;
  type: 'vote' | 'skip';
  decision: {
    id: string;
    title: string;
    description?: string;
    totalOptions: number;
    createdBy: string;
  };
  selectedOption?: {
    id: string;
    text: string;
    finalVoteCount?: number;
    wasWinning?: boolean;
  };
  skipReason?: string;
  timestamp: number;
  pointsEarned: number;
  streakAtTime: number;
  sessionId: string; // Group related votes
}

interface VotingStatistics {
  totalVotes: number;
  totalSkips: number;
  totalPointsEarned: number;
  longestStreak: number;
  currentStreak: number;
  averageVotesPerDay: number;
  mostActiveDay: string;
  favoriteVotingTime: string; // e.g., "morning", "afternoon"
  decisionTypesVoted: { [category: string]: number };
  votingAccuracy: number; // percentage of votes that were winning
}
```

### History Store Integration
```typescript
interface HistoryState {
  history: VoteHistoryEntry[];
  statistics: VotingStatistics;
  isLoading: boolean;
  lastSyncedAt: number | null;
  
  // Actions
  addHistoryEntry: (entry: Omit<VoteHistoryEntry, 'id'>) => void;
  getHistoryByDateRange: (startDate: Date, endDate: Date) => VoteHistoryEntry[];
  getStatistics: () => VotingStatistics;
  exportHistory: (format: 'json' | 'csv') => Promise<string>;
  clearHistory: () => void;
  syncWithBackend: () => Promise<void>;
}

const useHistoryStore = create<HistoryState>()(
  persist(
    (set, get) => ({
      history: [],
      statistics: getInitialStatistics(),
      isLoading: false,
      lastSyncedAt: null,

      addHistoryEntry: (entry) => {
        const { history, statistics } = get();
        const newEntry: VoteHistoryEntry = {
          ...entry,
          id: generateUniqueId(),
        };
        
        const updatedHistory = [newEntry, ...history];
        
        // Limit history size (keep last 1000 entries)
        const limitedHistory = updatedHistory.slice(0, 1000);
        
        set({
          history: limitedHistory,
          statistics: calculateStatistics(limitedHistory)
        });
      },

      getHistoryByDateRange: (startDate, endDate) => {
        const { history } = get();
        return history.filter(entry => {
          const entryDate = new Date(entry.timestamp);
          return entryDate >= startDate && entryDate <= endDate;
        });
      },

      getStatistics: () => get().statistics,

      exportHistory: async (format) => {
        const { history } = get();
        
        if (format === 'json') {
          return JSON.stringify(history, null, 2);
        } else if (format === 'csv') {
          return convertHistoryToCSV(history);
        }
        
        throw new Error('Unsupported export format');
      },

      clearHistory: () => {
        set({
          history: [],
          statistics: getInitialStatistics(),
          lastSyncedAt: null
        });
      },

      syncWithBackend: async () => {
        // Future implementation for backend sync
        set({ isLoading: true });
        try {
          // Fetch from backend and merge
          const backendHistory = await votesApi.getVoteHistory();
          const { history: localHistory } = get();
          
          const mergedHistory = mergeHistories(localHistory, backendHistory);
          
          set({
            history: mergedHistory,
            statistics: calculateStatistics(mergedHistory),
            lastSyncedAt: Date.now()
          });
        } finally {
          set({ isLoading: false });
        }
      }
    }),
    {
      name: 'vote-history',
      storage: createJSONStorage(() => AsyncStorage)
    }
  )
);
```

### Statistics Calculation
```typescript
const calculateStatistics = (history: VoteHistoryEntry[]): VotingStatistics => {
  const votes = history.filter(entry => entry.type === 'vote');
  const skips = history.filter(entry => entry.type === 'skip');
  
  // Basic counts
  const totalVotes = votes.length;
  const totalSkips = skips.length;
  const totalPointsEarned = votes.reduce((sum, vote) => sum + vote.pointsEarned, 0);
  
  // Streak calculations
  const longestStreak = Math.max(...history.map(entry => entry.streakAtTime), 0);
  const currentStreak = history[0]?.streakAtTime || 0;
  
  // Temporal analysis
  const dailyVotes = groupByDay(history);
  const averageVotesPerDay = calculateDailyAverage(dailyVotes);
  const mostActiveDay = findMostActiveDay(dailyVotes);
  const favoriteVotingTime = findFavoriteTime(history);
  
  // Accuracy calculation
  const winningVotes = votes.filter(vote => vote.selectedOption?.wasWinning);
  const votingAccuracy = totalVotes > 0 ? (winningVotes.length / totalVotes) * 100 : 0;
  
  return {
    totalVotes,
    totalSkips,
    totalPointsEarned,
    longestStreak,
    currentStreak,
    averageVotesPerDay,
    mostActiveDay,
    favoriteVotingTime,
    decisionTypesVoted: {}, // Future categorization
    votingAccuracy: Math.round(votingAccuracy * 100) / 100
  };
};
```

### History Display Components
```typescript
const VoteHistoryScreen = () => {
  const { history, statistics, getHistoryByDateRange } = useHistoryStore();
  const [selectedDateRange, setSelectedDateRange] = useState<DateRange>('week');
  const [filteredHistory, setFilteredHistory] = useState(history);

  useEffect(() => {
    const range = getDateRange(selectedDateRange);
    const filtered = getHistoryByDateRange(range.start, range.end);
    setFilteredHistory(filtered);
  }, [selectedDateRange, history]);

  return (
    <ScrollView style={styles.container}>
      <StatisticsCard statistics={statistics} />
      <DateRangeSelector 
        selected={selectedDateRange}
        onSelect={setSelectedDateRange}
      />
      <VoteHistoryList history={filteredHistory} />
    </ScrollView>
  );
};

const VoteHistoryItem = ({ entry }: { entry: VoteHistoryEntry }) => {
  const isVote = entry.type === 'vote';
  
  return (
    <View style={[styles.historyItem, isVote ? styles.voteItem : styles.skipItem]}>
      <View style={styles.itemHeader}>
        <Text style={styles.decisionTitle}>{entry.decision.title}</Text>
        <Text style={styles.timestamp}>
          {formatRelativeTime(entry.timestamp)}
        </Text>
      </View>
      
      {isVote && entry.selectedOption && (
        <View style={styles.voteDetails}>
          <Text style={styles.selectedOption}>
            Voted: {entry.selectedOption.text}
          </Text>
          {entry.selectedOption.wasWinning && (
            <Badge text="Winner" color="#4CAF50" />
          )}
          <Text style={styles.pointsEarned}>
            +{entry.pointsEarned} points
          </Text>
        </View>
      )}
      
      {entry.type === 'skip' && entry.skipReason && (
        <Text style={styles.skipReason}>
          Skipped: {entry.skipReason}
        </Text>
      )}
    </View>
  );
};
```

### Statistics Dashboard
```typescript
const StatisticsCard = ({ statistics }: { statistics: VotingStatistics }) => {
  return (
    <View style={styles.statisticsCard}>
      <Text style={styles.cardTitle}>Your Voting Stats</Text>
      
      <View style={styles.statsGrid}>
        <StatItem 
          label="Total Votes" 
          value={statistics.totalVotes}
          icon="checkmark-circle"
        />
        <StatItem 
          label="Points Earned" 
          value={statistics.totalPointsEarned}
          icon="trophy"
        />
        <StatItem 
          label="Current Streak" 
          value={statistics.currentStreak}
          icon="flame"
        />
        <StatItem 
          label="Accuracy" 
          value={`${statistics.votingAccuracy}%`}
          icon="target"
        />
      </View>
      
      <View style={styles.insights}>
        <Text style={styles.insightText}>
          Most active: {statistics.mostActiveDay}
        </Text>
        <Text style={styles.insightText}>
          Favorite time: {statistics.favoriteVotingTime}
        </Text>
        <Text style={styles.insightText}>
          Daily average: {statistics.averageVotesPerDay.toFixed(1)} votes
        </Text>
      </View>
    </View>
  );
};
```

### History Integration with Voting Flow
```typescript
// Update voting store to track history
const submitVote = async (optionId: string) => {
  // ... existing vote logic ...
  
  try {
    const response = await votesApi.submitVote({
      decision_id: currentDecision.id,
      option_id: optionId
    });
    
    // Add to history
    historyStore.getState().addHistoryEntry({
      type: 'vote',
      decision: {
        id: currentDecision.id,
        title: currentDecision.title,
        description: currentDecision.description,
        totalOptions: currentDecision.options.length,
        createdBy: 'anonymous' // Backend should provide this
      },
      selectedOption: {
        id: optionId,
        text: currentDecision.options.find(o => o.id === optionId)!.text,
        finalVoteCount: response.updated_counts.option_vote_count,
        wasWinning: false // Will be updated when decision closes
      },
      timestamp: Date.now(),
      pointsEarned: response.user_stats.points_earned || 5,
      streakAtTime: response.user_stats.current_streak || 1,
      sessionId: generateSessionId()
    });
    
  } catch (error) {
    // Handle error
  }
};
```

## Files to Create/Modify
- `apps/mobile/store/history.ts` - History state management
- `apps/mobile/screens/VoteHistoryScreen.tsx` - History display screen
- `apps/mobile/components/history/StatisticsCard.tsx` - Stats display
- `apps/mobile/components/history/VoteHistoryItem.tsx` - Individual history item
- `apps/mobile/components/history/DateRangeSelector.tsx` - Date filtering
- `apps/mobile/store/voting.ts` - Integrate history tracking
- `apps/mobile/utils/historyUtils.ts` - History calculation utilities
- `apps/mobile/utils/exportUtils.ts` - Export functionality
- `packages/shared/types/history.ts` - History type definitions

## Dependencies
- `@react-native-async-storage/async-storage` - Local persistence
- `react-native-fs` - File system access for exports
- `react-native-share` - Sharing exported data
- Task 008 (Voting state management)

## Data Privacy Considerations
- Store minimal decision details
- Allow users to clear history
- Provide export functionality
- Consider data encryption for sensitive information
- Respect user privacy preferences

## Performance Considerations
- Limit history size to prevent memory issues
- Lazy load history on demand
- Efficient date range filtering
- Background calculation of statistics
- Optimize AsyncStorage operations

## Testing Considerations
- Test history persistence across app restarts
- Test statistics calculation accuracy
- Test date range filtering
- Test export functionality
- Test history size limits
- Test memory usage with large histories

## Estimated Effort
**2 days**

## Definition of Done
- Vote history is tracked and persisted
- Statistics calculations are accurate
- History display is user-friendly
- Export functionality works correctly
- Performance remains good with large histories
- Integration with voting flow is seamless
- Data privacy requirements are met
- Manual testing covers all features
- Ready for user feedback and iteration