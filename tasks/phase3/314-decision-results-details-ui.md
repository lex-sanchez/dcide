# Ticket: Decision Results & Details UI

**ID:** 314  
**Phase:** 3 - Decision Creation (Frontend)  
**Priority:** High  
**Dependencies:** 303 (Get Decision Details API), 312 (API Integration)  
**Estimated Effort:** 5-6 hours  

## Description
Create comprehensive decision details and results view components that display decision information, voting progress, results with percentages, winner indication, and user interaction history. This screen shows different information based on decision ownership and status.

## Acceptance Criteria
- [ ] Dynamic decision details screen with multiple layouts
- [ ] Real-time vote count and percentage displays
- [ ] Winner indication for closed decisions
- [ ] Time remaining countdown for active decisions
- [ ] User's vote highlighting if they voted
- [ ] Different views for owners vs non-owners
- [ ] Different views for active vs closed decisions
- [ ] Share decision functionality
- [ ] Responsive design for various screen sizes
- [ ] Loading and error states
- [ ] Pull-to-refresh for live updates
- [ ] Smooth animations for result reveals

## Technical Implementation

### Screen Structure
```
app/decision/[id].tsx                    # Dynamic decision details screen
components/decision-details/
├── DecisionDetailsScreen.tsx            # Main screen container
├── DecisionHeader.tsx                   # Title, description, creator
├── DecisionStatus.tsx                   # Status and time remaining
├── OptionsResults.tsx                   # Voting options with results
├── OptionResultBar.tsx                  # Individual option with bar
├── VotingHistory.tsx                    # User's voting history
├── WinnerAnnouncement.tsx               # Winner celebration
├── DecisionMetrics.tsx                  # Vote counts, participants
├── ShareDecision.tsx                    # Share functionality
└── DecisionLoadingState.tsx             # Loading skeleton
```

### Main Decision Details Screen
```typescript
// components/decision-details/DecisionDetailsScreen.tsx
import { useState, useEffect } from 'react';
import { ScrollView, RefreshControl } from 'react-native';
import { useDecisionDetails } from '../../hooks/useDecisionDetails';
import { DecisionHeader } from './DecisionHeader';
import { DecisionStatus } from './DecisionStatus';
import { OptionsResults } from './OptionsResults';
import { VotingHistory } from './VotingHistory';
import { DecisionMetrics } from './DecisionMetrics';
import { WinnerAnnouncement } from './WinnerAnnouncement';

interface DecisionDetailsScreenProps {
  decisionId: string;
}

export const DecisionDetailsScreen: React.FC<DecisionDetailsScreenProps> = ({
  decisionId
}) => {
  const { decision, loading, error, refresh } = useDecisionDetails(decisionId);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  };

  if (loading && !decision) {
    return <DecisionLoadingState />;
  }

  if (error && !decision) {
    return (
      <ErrorState
        title="Decision Not Found"
        message={error}
        onRetry={refresh}
      />
    );
  }

  if (!decision) return null;

  const isActive = decision.is_active && decision.time_remaining > 0;
  const canViewResults = decision.can_view_results;
  const hasWinner = decision.winning_option_id && !isActive;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor="#007AFF"
        />
      }
    >
      {hasWinner && (
        <WinnerAnnouncement
          winningOptionId={decision.winning_option_id}
          options={decision.options}
          totalVotes={decision.total_votes}
        />
      )}

      <DecisionHeader
        title={decision.title}
        description={decision.description}
        createdBy={decision.created_by}
        isOwner={decision.is_owner}
        createdAt={decision.created_at}
      />

      <DecisionStatus
        isActive={isActive}
        timeRemaining={decision.time_remaining}
        expiresAt={decision.expires_at}
        closedAt={decision.closed_at}
      />

      <OptionsResults
        options={decision.options}
        totalVotes={decision.total_votes}
        canViewResults={canViewResults}
        userVote={decision.user_vote}
        winningOptionId={decision.winning_option_id}
        isActive={isActive}
      />

      {decision.user_vote && (
        <VotingHistory
          userVote={decision.user_vote}
          votedAt={decision.user_vote.voted_at}
        />
      )}

      <DecisionMetrics
        totalVotes={decision.total_votes}
        timeRemaining={decision.time_remaining}
        isOwner={decision.is_owner}
        canViewResults={canViewResults}
      />
    </ScrollView>
  );
};
```

### Options Results Component
```typescript
// components/decision-details/OptionsResults.tsx
import { View, Text } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring,
  withDelay 
} from 'react-native-reanimated';
import { OptionDetail } from '@dcide/shared/types/api';
import { OptionResultBar } from './OptionResultBar';

interface OptionsResultsProps {
  options: OptionDetail[];
  totalVotes: number | null;
  canViewResults: boolean;
  userVote: { option_id: string; voted_at: string } | null;
  winningOptionId: string | null;
  isActive: boolean;
}

export const OptionsResults: React.FC<OptionsResultsProps> = ({
  options,
  totalVotes,
  canViewResults,
  userVote,
  winningOptionId,
  isActive
}) => {
  const sortedOptions = [...options].sort((a, b) => b.display_order - a.display_order);
  
  if (!canViewResults) {
    return (
      <View style={styles.container}>
        <Text style={styles.sectionTitle}>Options</Text>
        <Text style={styles.waitingMessage}>
          {isActive 
            ? "Voting is in progress. Results will be shown when the decision closes."
            : "Results are only visible to the decision creator."
          }
        </Text>
        
        {sortedOptions.map((option, index) => (
          <View
            key={option.id}
            style={[
              styles.optionPreview,
              userVote?.option_id === option.id && styles.userVotedOption
            ]}
          >
            <Text style={styles.optionText}>{option.text}</Text>
            {userVote?.option_id === option.id && (
              <View style={styles.votedBadge}>
                <Text style={styles.votedText}>Your vote</Text>
              </View>
            )}
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Results</Text>
        {totalVotes !== null && (
          <Text style={styles.totalVotes}>
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          </Text>
        )}
      </View>

      {sortedOptions.map((option, index) => (
        <OptionResultBar
          key={option.id}
          option={option}
          totalVotes={totalVotes || 0}
          isWinner={option.id === winningOptionId}
          isUserVote={userVote?.option_id === option.id}
          animationDelay={index * 100}
        />
      ))}
    </View>
  );
};
```

### Option Result Bar Component
```typescript
// components/decision-details/OptionResultBar.tsx
import { useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring,
  withDelay 
} from 'react-native-reanimated';
import { OptionDetail } from '@dcide/shared/types/api';

interface OptionResultBarProps {
  option: OptionDetail;
  totalVotes: number;
  isWinner: boolean;
  isUserVote: boolean;
  animationDelay: number;
}

export const OptionResultBar: React.FC<OptionResultBarProps> = ({
  option,
  totalVotes,
  isWinner,
  isUserVote,
  animationDelay
}) => {
  const progressWidth = useSharedValue(0);
  const opacity = useSharedValue(0);

  const percentage = totalVotes > 0 ? Math.round((option.vote_count || 0) / totalVotes * 100) : 0;

  useEffect(() => {
    // Animate bar appearance
    opacity.value = withDelay(animationDelay, withSpring(1));
    progressWidth.value = withDelay(
      animationDelay + 200, 
      withSpring(percentage, {
        damping: 15,
        stiffness: 100
      })
    );
  }, [percentage, animationDelay]);

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: withSpring(opacity.value > 0 ? 1 : 0.95) }]
  }));

  const progressAnimatedStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`
  }));

  return (
    <Animated.View 
      style={[
        styles.container,
        isWinner && styles.winnerContainer,
        isUserVote && styles.userVoteContainer,
        containerAnimatedStyle
      ]}
    >
      <View style={styles.background}>
        <Animated.View 
          style={[
            styles.progressBar,
            isWinner && styles.winnerProgress,
            isUserVote && styles.userVoteProgress,
            progressAnimatedStyle
          ]} 
        />
      </View>

      <View style={styles.content}>
        <View style={styles.optionInfo}>
          <Text style={[
            styles.optionText,
            isWinner && styles.winnerText
          ]}>
            {option.text}
          </Text>
          
          <View style={styles.badges}>
            {isWinner && (
              <View style={styles.winnerBadge}>
                <Text style={styles.winnerBadgeText}>🏆 Winner</Text>
              </View>
            )}
            
            {isUserVote && (
              <View style={styles.userVoteBadge}>
                <Text style={styles.userVoteBadgeText}>Your vote</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.stats}>
          <Text style={[
            styles.percentage,
            isWinner && styles.winnerPercentage
          ]}>
            {percentage}%
          </Text>
          
          <Text style={styles.voteCount}>
            {option.vote_count || 0} {(option.vote_count || 0) === 1 ? 'vote' : 'votes'}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};
```

### Winner Announcement Component
```typescript
// components/decision-details/WinnerAnnouncement.tsx
import { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring,
  withSequence,
  withDelay 
} from 'react-native-reanimated';
import { OptionDetail } from '@dcide/shared/types/api';

interface WinnerAnnouncementProps {
  winningOptionId: string;
  options: OptionDetail[];
  totalVotes: number | null;
}

export const WinnerAnnouncement: React.FC<WinnerAnnouncementProps> = ({
  winningOptionId,
  options,
  totalVotes
}) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  
  const winningOption = options.find(opt => opt.id === winningOptionId);
  
  if (!winningOption) return null;

  const percentage = totalVotes && totalVotes > 0 
    ? Math.round(((winningOption.vote_count || 0) / totalVotes) * 100)
    : 0;

  useEffect(() => {
    // Celebration animation
    scale.value = withSequence(
      withSpring(1.2, { damping: 10 }),
      withSpring(1.0, { damping: 15 })
    );
    opacity.value = withSpring(1);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <View style={styles.celebration}>
        <Text style={styles.trophy}>🏆</Text>
        <Text style={styles.title}>Decision Complete!</Text>
        <Text style={styles.subtitle}>The community has chosen</Text>
      </View>

      <View style={styles.winnerCard}>
        <Text style={styles.winnerOption}>{winningOption.text}</Text>
        <Text style={styles.winnerStats}>
          {winningOption.vote_count} votes • {percentage}%
        </Text>
      </View>
    </Animated.View>
  );
};
```

### Decision Header Component
```typescript
// components/decision-details/DecisionHeader.tsx
interface DecisionHeaderProps {
  title: string;
  description: string | null;
  createdBy: string;
  isOwner: boolean;
  createdAt: string;
}

export const DecisionHeader: React.FC<DecisionHeaderProps> = ({
  title,
  description,
  createdBy,
  isOwner,
  createdAt
}) => {
  const timeAgo = formatTimeAgo(createdAt);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      
      {description && (
        <Text style={styles.description}>{description}</Text>
      )}

      <View style={styles.meta}>
        <Text style={styles.creator}>
          {isOwner ? 'Your decision' : `By ${createdBy}`}
        </Text>
        <Text style={styles.separator}>•</Text>
        <Text style={styles.time}>{timeAgo}</Text>
      </View>
    </View>
  );
};
```

### Dynamic Route Implementation
```typescript
// app/decision/[id].tsx
import { useLocalSearchParams } from 'expo-router';
import { DecisionDetailsScreen } from '../../components/decision-details/DecisionDetailsScreen';

export default function DecisionDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!id || typeof id !== 'string') {
    return <ErrorState message="Invalid decision ID" />;
  }

  return <DecisionDetailsScreen decisionId={id} />;
}
```

## Styling Guidelines

### Visual Hierarchy
```typescript
const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F2F2F7',
    minHeight: '100%',
  },
  
  // Winner announcement
  celebration: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#007AFF',
    margin: 16,
    borderRadius: 20,
  },
  trophy: {
    fontSize: 48,
    marginBottom: 12,
  },
  
  // Option result bars
  progressBar: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 8,
    opacity: 0.8,
  },
  winnerProgress: {
    backgroundColor: '#FFD700', // Gold for winner
  },
  userVoteProgress: {
    backgroundColor: '#34C759', // Green for user's vote
  },
  
  // Result percentages
  percentage: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  winnerPercentage: {
    color: '#FFD700',
  },
});
```

### Animation Configuration
- Staggered entrance animations for option bars
- Spring animations for percentage reveals  
- Celebration animation for winner announcement
- Smooth transitions between states
- Loading skeleton animations

## Testing Checklist

### Functionality Tests
- [ ] Shows correct info for decision owners
- [ ] Shows correct info for non-owners  
- [ ] Displays active decision status correctly
- [ ] Displays closed decision results
- [ ] Highlights user's vote when present
- [ ] Shows winner correctly for closed decisions
- [ ] Time remaining updates in real-time
- [ ] Pull-to-refresh updates data

### Visual Tests
- [ ] Animations play smoothly
- [ ] Winner announcement displays properly
- [ ] Progress bars animate correctly
- [ ] Color coding is consistent
- [ ] Typography hierarchy is clear
- [ ] Loading states look professional

### Edge Cases
- [ ] Handles decisions with no votes
- [ ] Shows tied results appropriately
- [ ] Works with very long option text
- [ ] Handles network failures gracefully
- [ ] Shows appropriate errors for deleted decisions

## Accessibility Requirements
- [ ] Screen reader support for all result data
- [ ] Semantic labels for vote percentages
- [ ] Progress bar accessibility
- [ ] Winner announcement is announced
- [ ] Color information has text alternatives
- [ ] Focus management for interactive elements

## Performance Considerations
- Efficient animation performance
- Optimized re-renders during live updates
- Memory-efficient image handling
- Lazy loading for large option lists
- Cached decision data

## Future Enhancements
- Interactive result charts
- Historical vote tracking over time
- Export results functionality
- Social media sharing integration
- Comment system for decisions
- Reaction/emoji voting