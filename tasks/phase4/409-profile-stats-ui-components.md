# Task 409: Create Profile Stats UI Components

## Overview
Design and implement React Native components for displaying user gamification statistics in a visually appealing and intuitive way. These components will be used across profile screens to show points, streaks, achievements, and other engagement metrics.

## Acceptance Criteria
- [ ] Responsive stats display components for mobile
- [ ] Interactive charts and visualizations
- [ ] Achievement badges and progress indicators
- [ ] Streak visualization with calendar view
- [ ] Points breakdown and transaction history
- [ ] Smooth animations and micro-interactions
- [ ] Accessibility support (screen readers, contrast)
- [ ] Dark mode compatible design

## Component Architecture

### Core Stats Components
```typescript
// apps/mobile/components/stats/StatsOverview.tsx
export interface StatsOverviewProps {
  stats: UserStatsResponse;
  onViewDetails?: () => void;
  showRank?: boolean;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ 
  stats, 
  onViewDetails, 
  showRank = true 
}) => {
  return (
    <View style={styles.container}>
      <StatsCard
        icon="🏆"
        label="Points"
        value={stats.current_points.toLocaleString()}
        trend={`+${stats.points_this_week} this week`}
        color="#FFD700"
      />
      
      <StatsCard
        icon="🔥"
        label="Current Streak"
        value={`${stats.current_streak} days`}
        subtitle={`Best: ${stats.longest_streak} days`}
        color="#FF6B35"
      />
      
      <StatsCard
        icon="🗳️"
        label="Votes Cast"
        value={stats.total_votes_cast.toLocaleString()}
        subtitle={`${stats.total_decisions_created} decisions created`}
        color="#4ECDC4"
      />
      
      {showRank && stats.current_rank && (
        <StatsCard
          icon="📈"
          label="Global Rank"
          value={`#${stats.current_rank}`}
          subtitle="Keep climbing!"
          color="#A8E6CF"
        />
      )}
      
      {onViewDetails && (
        <TouchableOpacity style={styles.viewDetailsButton} onPress={onViewDetails}>
          <Text style={styles.viewDetailsText}>View Details</Text>
          <Icon name="chevron-right" size={16} />
        </TouchableOpacity>
      )}
    </View>
  );
};
```

### Individual Stats Card Component
```typescript
// apps/mobile/components/stats/StatsCard.tsx
export interface StatsCardProps {
  icon: string;
  label: string;
  value: string;
  subtitle?: string;
  trend?: string;
  color: string;
  onPress?: () => void;
  animated?: boolean;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  icon,
  label,
  value,
  subtitle,
  trend,
  color,
  onPress,
  animated = true
}) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    if (animated) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  }, []);

  const animatedStyle = {
    transform: [{ scale: animated ? scaleAnim : 1 }]
  };

  return (
    <Animated.View style={[animatedStyle]}>
      <TouchableOpacity
        style={[styles.card, { borderLeftColor: color }]}
        onPress={onPress}
        disabled={!onPress}
        activeOpacity={onPress ? 0.8 : 1}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.icon}>{icon}</Text>
          <Text style={styles.label}>{label}</Text>
        </View>
        
        <Text style={styles.value}>{value}</Text>
        
        {subtitle && (
          <Text style={styles.subtitle}>{subtitle}</Text>
        )}
        
        {trend && (
          <Text style={[styles.trend, { color }]}>↗ {trend}</Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginVertical: 6,
    marginHorizontal: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  icon: {
    fontSize: 20,
    marginRight: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  value: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#888',
  },
  trend: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
});
```

### Achievement Showcase Component
```typescript
// apps/mobile/components/stats/AchievementShowcase.tsx
export interface AchievementShowcaseProps {
  achievements: UserAchievementsResponse;
  maxVisible?: number;
  onViewAll?: () => void;
}

export const AchievementShowcase: React.FC<AchievementShowcaseProps> = ({
  achievements,
  maxVisible = 3,
  onViewAll
}) => {
  const recentAchievements = achievements.unlocked_achievements.slice(0, maxVisible);
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Recent Achievements</Text>
        {achievements.unlocked_achievements.length > maxVisible && (
          <TouchableOpacity onPress={onViewAll}>
            <Text style={styles.viewAllText}>View All ({achievements.unlocked_achievements.length})</Text>
          </TouchableOpacity>
        )}
      </View>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.achievementsList}
      >
        {recentAchievements.map((achievement, index) => (
          <AchievementBadge
            key={achievement.id}
            achievement={achievement}
            delay={index * 100}
          />
        ))}
        
        {achievements.in_progress_achievements.slice(0, 2).map((progress, index) => (
          <ProgressAchievementBadge
            key={progress.achievement.id}
            progress={progress}
            delay={(recentAchievements.length + index) * 100}
          />
        ))}
      </ScrollView>
      
      {achievements.next_targets.length > 0 && (
        <View style={styles.nextTargets}>
          <Text style={styles.nextTargetsTitle}>Next Goals</Text>
          {achievements.next_targets.slice(0, 2).map((target) => (
            <NextTargetItem key={target.type} target={target} />
          ))}
        </View>
      )}
    </View>
  );
};

// Achievement Badge Component
const AchievementBadge: React.FC<{
  achievement: Achievement;
  delay?: number;
}> = ({ achievement, delay = 0 }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }, delay);
    
    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View style={[styles.badge, { opacity: fadeAnim }]}>
      <Text style={styles.badgeIcon}>{achievement.icon}</Text>
      <Text style={styles.badgeName}>{achievement.name}</Text>
      <Text style={styles.badgePoints}>+{achievement.points}pts</Text>
    </Animated.View>
  );
};
```

### Streak Calendar Component
```typescript
// apps/mobile/components/stats/StreakCalendar.tsx
export interface StreakCalendarProps {
  currentStreak: number;
  longestStreak: number;
  streakHistory?: StreakHistoryEntry[];
  showWeeks?: number;
}

export const StreakCalendar: React.FC<StreakCalendarProps> = ({
  currentStreak,
  longestStreak,
  streakHistory = [],
  showWeeks = 8
}) => {
  const weeks = generateWeeksData(showWeeks, streakHistory);
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.streakInfo}>
          <Text style={styles.currentStreak}>{currentStreak}</Text>
          <Text style={styles.streakLabel}>Day Streak</Text>
        </View>
        
        <View style={styles.bestStreak}>
          <Text style={styles.bestStreakNumber}>Best: {longestStreak}</Text>
        </View>
      </View>
      
      <View style={styles.calendar}>
        <View style={styles.weekDayLabels}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day) => (
            <Text key={day} style={styles.weekDayLabel}>{day}</Text>
          ))}
        </View>
        
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.map((day, dayIndex) => (
              <StreakDay
                key={`${weekIndex}-${dayIndex}`}
                day={day}
                delay={weekIndex * 50 + dayIndex * 10}
              />
            ))}
          </View>
        ))}
      </View>
      
      <View style={styles.legend}>
        <LegendItem color="#E0E0E0" label="No votes" />
        <LegendItem color="#C8E6C9" label="Voted" />
        <LegendItem color="#4CAF50" label="Streak day" />
        <LegendItem color="#FF5722" label="Streak broken" />
      </View>
    </View>
  );
};

const StreakDay: React.FC<{
  day: DayData;
  delay: number;
}> = ({ day, delay }) => {
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  
  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }, delay);
    
    return () => clearTimeout(timer);
  }, []);

  const getDayStyle = () => {
    if (day.isToday) return [styles.day, styles.today];
    if (day.isStreakDay) return [styles.day, styles.streakDay];
    if (day.hasVotes) return [styles.day, styles.votedDay];
    if (day.brokeStreak) return [styles.day, styles.brokenDay];
    return [styles.day, styles.noVoteDay];
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }]}>
      <View style={getDayStyle()}>
        <Text style={styles.dayNumber}>{day.date}</Text>
        {day.votesCount > 0 && (
          <Text style={styles.votesCount}>{day.votesCount}</Text>
        )}
      </View>
    </Animated.View>
  );
};
```

### Points Breakdown Chart
```typescript
// apps/mobile/components/stats/PointsBreakdown.tsx
import { PieChart, BarChart } from 'react-native-chart-kit';

export interface PointsBreakdownProps {
  breakdown: CategoryBreakdown[];
  trends: TimeSeriesData[];
  showChart?: 'pie' | 'bar' | 'both';
}

export const PointsBreakdown: React.FC<PointsBreakdownProps> = ({
  breakdown,
  trends,
  showChart = 'both'
}) => {
  const pieData = breakdown.map((category, index) => ({
    name: category.name,
    population: category.points,
    color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    legendFontColor: '#666',
    legendFontSize: 12,
  }));

  const barData = {
    labels: trends.slice(-7).map(t => format(new Date(t.date), 'MMM dd')),
    datasets: [{
      data: trends.slice(-7).map(t => t.value)
    }]
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Points Breakdown</Text>
      
      {(showChart === 'pie' || showChart === 'both') && (
        <View style={styles.chartContainer}>
          <PieChart
            data={pieData}
            width={screenWidth - 32}
            height={200}
            chartConfig={{
              color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
            }}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="15"
            absolute
          />
        </View>
      )}
      
      {(showChart === 'bar' || showChart === 'both') && (
        <View style={styles.chartContainer}>
          <Text style={styles.chartTitle}>Last 7 Days</Text>
          <BarChart
            data={barData}
            width={screenWidth - 32}
            height={200}
            chartConfig={{
              backgroundColor: '#fff',
              backgroundGradientFrom: '#fff',
              backgroundGradientTo: '#fff',
              decimalPlaces: 0,
              color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})`,
            }}
            verticalLabelRotation={30}
          />
        </View>
      )}
      
      <View style={styles.categoryList}>
        {breakdown.map((category, index) => (
          <CategoryRow
            key={category.name}
            category={category}
            color={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
          />
        ))}
      </View>
    </View>
  );
};

const CategoryRow: React.FC<{
  category: CategoryBreakdown;
  color: string;
}> = ({ category, color }) => (
  <View style={styles.categoryRow}>
    <View style={[styles.colorIndicator, { backgroundColor: color }]} />
    <Text style={styles.categoryName}>{category.name}</Text>
    <Text style={styles.categoryPoints}>{category.points} pts</Text>
    <Text style={styles.categoryPercentage}>
      {Math.round((category.points / category.total) * 100)}%
    </Text>
  </View>
);
```

### Responsive Layout Hook
```typescript
// apps/mobile/hooks/useResponsiveLayout.ts
export const useResponsiveLayout = () => {
  const { width, height } = useWindowDimensions();
  
  const isTablet = width >= 768;
  const isLandscape = width > height;
  
  const getColumns = () => {
    if (isTablet && isLandscape) return 4;
    if (isTablet) return 3;
    return 2;
  };
  
  const getCardWidth = () => {
    const padding = 32; // Total horizontal padding
    const spacing = 16; // Space between cards
    const columns = getColumns();
    
    return (width - padding - (spacing * (columns - 1))) / columns;
  };
  
  return {
    isTablet,
    isLandscape,
    columns: getColumns(),
    cardWidth: getCardWidth(),
    screenWidth: width,
    screenHeight: height
  };
};
```

## Accessibility Features
```typescript
// Accessibility helpers
export const addAccessibilityProps = (
  component: React.ComponentType<any>,
  label: string,
  hint?: string,
  value?: string
) => {
  return {
    accessible: true,
    accessibilityLabel: label,
    accessibilityHint: hint,
    accessibilityValue: value ? { text: value } : undefined,
    accessibilityRole: 'button' as const,
  };
};

// Usage in components
<TouchableOpacity
  {...addAccessibilityProps(
    TouchableOpacity,
    `Points: ${stats.current_points}`,
    'Tap to view detailed points breakdown',
    `${stats.current_points} points`
  )}
  onPress={onViewPoints}
>
```

## Dark Mode Support
```typescript
// apps/mobile/styles/theme.ts
export const lightTheme = {
  colors: {
    background: '#FFFFFF',
    surface: '#F5F5F5',
    text: '#333333',
    textSecondary: '#666666',
    accent: '#4CAF50',
    // ...
  }
};

export const darkTheme = {
  colors: {
    background: '#121212',
    surface: '#1E1E1E',
    text: '#FFFFFF',
    textSecondary: '#BBBBBB',
    accent: '#66BB6A',
    // ...
  }
};

// Usage in components
const styles = (theme: Theme) => StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    // ...
  },
  text: {
    color: theme.colors.text,
    // ...
  }
});
```

## Files to Create/Modify
- `apps/mobile/components/stats/StatsOverview.tsx` - Main stats overview
- `apps/mobile/components/stats/StatsCard.tsx` - Individual stat card
- `apps/mobile/components/stats/AchievementShowcase.tsx` - Achievement display
- `apps/mobile/components/stats/StreakCalendar.tsx` - Streak visualization
- `apps/mobile/components/stats/PointsBreakdown.tsx` - Points charts
- `apps/mobile/hooks/useResponsiveLayout.ts` - Responsive layout hook
- `apps/mobile/styles/statsStyles.ts` - Shared stats styles
- `apps/mobile/utils/chartHelpers.ts` - Chart utility functions

## Animations and Micro-interactions
- Smooth loading animations for stats cards
- Counter animations for number changes
- Progress bar animations for achievements
- Streak calendar day highlighting
- Pull-to-refresh functionality
- Haptic feedback for interactions

## Testing Considerations
- Visual testing across different screen sizes
- Accessibility testing with screen readers
- Performance testing with large datasets
- Animation performance on lower-end devices
- Dark mode visual consistency
- Interactive element touch target sizes

## Performance Optimizations
- Lazy loading for large achievement lists
- Memoization for expensive calculations
- Virtual scrolling for long lists
- Image caching for achievement icons
- Optimized chart rendering

## Estimated Effort
**4-5 days**

## Definition of Done
- All stats components render correctly
- Responsive design works on all screen sizes
- Animations are smooth and performant
- Accessibility features fully implemented
- Dark mode support complete
- Interactive features working
- Performance optimized for mobile
- Manual testing confirms great user experience