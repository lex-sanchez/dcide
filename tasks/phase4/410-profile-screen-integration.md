# Task 410: Integrate Stats Components into Profile Screen

## Overview
Integrate all gamification stats components into the main user profile screen with proper data fetching, state management, loading states, and user experience optimization. Create a cohesive and engaging profile experience that showcases user achievements and progress.

## Acceptance Criteria
- [ ] Seamless integration of all stats components into profile screen
- [ ] Efficient data fetching with loading states and error handling
- [ ] Pull-to-refresh functionality for real-time updates
- [ ] Smooth navigation between different stats views
- [ ] Tab/section organization for different stat categories
- [ ] Performance optimized for smooth scrolling
- [ ] Proper state management with Zustand
- [ ] Offline support with cached data

## Profile Screen Architecture

### Main Profile Screen Structure
```typescript
// apps/mobile/app/(tabs)/profile.tsx
export default function ProfileScreen() {
  const { user, isLoading: userLoading } = useAuth();
  const { stats, achievements, loading, error, refreshStats } = useUserStats(user?.id);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshStats();
    setRefreshing(false);
  }, [refreshStats]);

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <ProfileOverview stats={stats} achievements={achievements} />;
      case 'achievements':
        return <AchievementsTab achievements={achievements} />;
      case 'history':
        return <StatsHistory userId={user.id} />;
      case 'settings':
        return <ProfileSettings />;
      default:
        return <ProfileOverview stats={stats} achievements={achievements} />;
    }
  };

  if (userLoading || loading) {
    return <ProfileSkeleton />;
  }

  if (error) {
    return <ErrorScreen onRetry={handleRefresh} />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FA" />
      
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#4CAF50']}
            tintColor="#4CAF50"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader user={user} stats={stats} />
        
        <ProfileTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          tabCounts={{
            achievements: achievements?.unlocked_achievements.length || 0,
            history: stats?.total_votes_cast || 0
          }}
        />
        
        <Animated.View
          style={[
            styles.contentContainer,
            {
              opacity: loading ? 0.6 : 1
            }
          ]}
        >
          {renderContent()}
        </Animated.View>
      </ScrollView>
    </View>
  );
}
```

### Profile Header Component
```typescript
// apps/mobile/components/profile/ProfileHeader.tsx
export interface ProfileHeaderProps {
  user: User;
  stats: UserStatsResponse | null;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({ user, stats }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <Animated.View style={[styles.header, { opacity: fadeAnim }]}>
      <LinearGradient
        colors={['#4CAF50', '#66BB6A']}
        style={styles.headerGradient}
      >
        <View style={styles.profileInfo}>
          <Avatar
            size={80}
            source={{ uri: user.avatar_url }}
            fallback={user.username.charAt(0).toUpperCase()}
          />
          
          <View style={styles.userInfo}>
            <Text style={styles.username}>{user.username}</Text>
            <Text style={styles.memberSince}>
              Member since {format(new Date(user.created_at), 'MMM yyyy')}
            </Text>
            
            {stats?.current_rank && (
              <View style={styles.rankBadge}>
                <Icon name="trophy" size={16} color="#FFD700" />
                <Text style={styles.rankText}>Rank #{stats.current_rank}</Text>
              </View>
            )}
          </View>
        </View>
        
        <View style={styles.quickStats}>
          <QuickStat
            icon="🏆"
            value={stats?.current_points.toLocaleString() || '0'}
            label="Points"
            color="#FFD700"
          />
          <QuickStat
            icon="🔥"
            value={`${stats?.current_streak || 0}`}
            label="Day Streak"
            color="#FF6B35"
          />
          <QuickStat
            icon="🎯"
            value={`${stats?.total_votes_cast || 0}`}
            label="Votes"
            color="#4ECDC4"
          />
        </View>
      </LinearGradient>
    </Animated.View>
  );
};

const QuickStat: React.FC<{
  icon: string;
  value: string;
  label: string;
  color: string;
}> = ({ icon, value, label, color }) => (
  <View style={styles.quickStat}>
    <Text style={styles.quickStatIcon}>{icon}</Text>
    <Text style={styles.quickStatValue}>{value}</Text>
    <Text style={styles.quickStatLabel}>{label}</Text>
  </View>
);
```

### Profile Tabs Component
```typescript
// apps/mobile/components/profile/ProfileTabs.tsx
export type ProfileTab = 'overview' | 'achievements' | 'history' | 'settings';

export interface ProfileTabsProps {
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  tabCounts?: {
    achievements: number;
    history: number;
  };
}

export const ProfileTabs: React.FC<ProfileTabsProps> = ({
  activeTab,
  onTabChange,
  tabCounts
}) => {
  const slideAnim = useRef(new Animated.Value(0)).current;
  
  const tabs = [
    { key: 'overview', label: 'Overview', icon: 'home' },
    { 
      key: 'achievements', 
      label: 'Achievements', 
      icon: 'award',
      badge: tabCounts?.achievements 
    },
    { 
      key: 'history', 
      label: 'Activity', 
      icon: 'activity',
      badge: tabCounts?.history 
    },
    { key: 'settings', label: 'Settings', icon: 'settings' }
  ];

  const activeIndex = tabs.findIndex(tab => tab.key === activeTab);
  
  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: activeIndex,
      tension: 100,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, [activeIndex]);

  return (
    <View style={styles.tabsContainer}>
      <View style={styles.tabsWrapper}>
        <Animated.View
          style={[
            styles.activeIndicator,
            {
              transform: [
                {
                  translateX: slideAnim.interpolate({
                    inputRange: [0, tabs.length - 1],
                    outputRange: [0, (Dimensions.get('window').width - 32) * 0.75],
                  }),
                },
              ],
            },
          ]}
        />
        
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tab,
              activeTab === tab.key && styles.activeTab
            ]}
            onPress={() => onTabChange(tab.key as ProfileTab)}
            accessibilityLabel={`${tab.label} tab`}
            accessibilityState={{ selected: activeTab === tab.key }}
          >
            <Icon
              name={tab.icon}
              size={20}
              color={activeTab === tab.key ? '#4CAF50' : '#666'}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === tab.key && styles.activeTabText
              ]}
            >
              {tab.label}
            </Text>
            
            {tab.badge && tab.badge > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {tab.badge > 99 ? '99+' : tab.badge}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};
```

### Profile Overview Component
```typescript
// apps/mobile/components/profile/ProfileOverview.tsx
export interface ProfileOverviewProps {
  stats: UserStatsResponse | null;
  achievements: UserAchievementsResponse | null;
}

export const ProfileOverview: React.FC<ProfileOverviewProps> = ({
  stats,
  achievements
}) => {
  const navigation = useNavigation();
  
  const sections = [
    {
      key: 'stats',
      component: (
        <StatsOverview
          stats={stats}
          onViewDetails={() => navigation.navigate('StatsDetail')}
        />
      )
    },
    {
      key: 'achievements',
      component: (
        <AchievementShowcase
          achievements={achievements}
          onViewAll={() => navigation.navigate('AchievementsList')}
        />
      )
    },
    {
      key: 'streak',
      component: (
        <StreakCalendar
          currentStreak={stats?.current_streak || 0}
          longestStreak={stats?.longest_streak || 0}
        />
      )
    },
    {
      key: 'activity',
      component: (
        <RecentActivity
          userId={stats?.user_id}
          limit={5}
          onViewAll={() => navigation.navigate('ActivityHistory')}
        />
      )
    }
  ];

  return (
    <View style={styles.container}>
      {sections.map((section, index) => (
        <Animated.View
          key={section.key}
          style={[
            styles.section,
            {
              opacity: new Animated.Value(0),
              transform: [
                {
                  translateY: new Animated.Value(20)
                }
              ]
            }
          ]}
          onLayout={() => {
            // Stagger animations
            setTimeout(() => {
              Animated.parallel([
                Animated.timing(new Animated.Value(0), {
                  toValue: 1,
                  duration: 500,
                  useNativeDriver: true,
                }),
                Animated.timing(new Animated.Value(20), {
                  toValue: 0,
                  duration: 500,
                  useNativeDriver: true,
                })
              ]).start();
            }, index * 100);
          }}
        >
          {section.component}
        </Animated.View>
      ))}
    </View>
  );
};
```

## Data Management with Zustand

### User Stats Store
```typescript
// apps/mobile/store/userStatsStore.ts
interface UserStatsState {
  stats: UserStatsResponse | null;
  achievements: UserAchievementsResponse | null;
  detailedStats: DetailedStatsResponse | null;
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
  
  // Actions
  fetchStats: (userId: string) => Promise<void>;
  fetchAchievements: (userId: string) => Promise<void>;
  fetchDetailedStats: (userId: string, options?: DetailedStatsOptions) => Promise<void>;
  refreshAllData: (userId: string) => Promise<void>;
  clearData: () => void;
}

export const useUserStatsStore = create<UserStatsState>((set, get) => ({
  stats: null,
  achievements: null,
  detailedStats: null,
  loading: false,
  error: null,
  lastUpdated: null,

  fetchStats: async (userId: string) => {
    set({ loading: true, error: null });
    
    try {
      const stats = await apiClient.get(`/users/stats`);
      set({ 
        stats: stats.data,
        loading: false,
        lastUpdated: Date.now()
      });
    } catch (error) {
      set({ 
        error: error.message,
        loading: false
      });
    }
  },

  fetchAchievements: async (userId: string) => {
    try {
      const achievements = await apiClient.get(`/users/achievements`);
      set({ achievements: achievements.data });
    } catch (error) {
      console.error('Failed to fetch achievements:', error);
    }
  },

  fetchDetailedStats: async (userId: string, options = {}) => {
    try {
      const response = await apiClient.get('/users/stats/detailed', {
        params: options
      });
      set({ detailedStats: response.data });
    } catch (error) {
      console.error('Failed to fetch detailed stats:', error);
    }
  },

  refreshAllData: async (userId: string) => {
    const { fetchStats, fetchAchievements } = get();
    
    await Promise.all([
      fetchStats(userId),
      fetchAchievements(userId)
    ]);
  },

  clearData: () => {
    set({
      stats: null,
      achievements: null,
      detailedStats: null,
      loading: false,
      error: null,
      lastUpdated: null
    });
  }
}));

// Hook wrapper for easier usage
export const useUserStats = (userId?: string) => {
  const {
    stats,
    achievements,
    loading,
    error,
    lastUpdated,
    fetchStats,
    fetchAchievements,
    refreshAllData
  } = useUserStatsStore();

  useEffect(() => {
    if (userId && (!lastUpdated || Date.now() - lastUpdated > 5 * 60 * 1000)) {
      refreshAllData(userId);
    }
  }, [userId, lastUpdated]);

  const refreshStats = useCallback(() => {
    if (userId) {
      return refreshAllData(userId);
    }
  }, [userId, refreshAllData]);

  return {
    stats,
    achievements,
    loading,
    error,
    refreshStats
  };
};
```

### Loading States and Skeleton Components
```typescript
// apps/mobile/components/profile/ProfileSkeleton.tsx
export const ProfileSkeleton: React.FC = () => {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const shimmerStyle = {
    opacity: shimmerAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.3, 0.8],
    }),
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerSkeleton}>
        <Animated.View style={[styles.avatarSkeleton, shimmerStyle]} />
        <View style={styles.userInfoSkeleton}>
          <Animated.View style={[styles.nameSkeleton, shimmerStyle]} />
          <Animated.View style={[styles.dateSkeleton, shimmerStyle]} />
        </View>
      </View>
      
      <View style={styles.quickStatsSkeleton}>
        {[1, 2, 3].map((i) => (
          <Animated.View
            key={i}
            style={[styles.statSkeleton, shimmerStyle]}
          />
        ))}
      </View>
      
      <View style={styles.tabsSkeleton}>
        <Animated.View style={[styles.tabsBarSkeleton, shimmerStyle]} />
      </View>
      
      <View style={styles.contentSkeleton}>
        {[1, 2, 3, 4].map((i) => (
          <Animated.View
            key={i}
            style={[styles.cardSkeleton, shimmerStyle]}
          />
        ))}
      </View>
    </View>
  );
};
```

## Error Handling and Offline Support

### Error Boundary Component
```typescript
// apps/mobile/components/profile/ProfileErrorBoundary.tsx
export class ProfileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Profile screen error:', error, errorInfo);
    // Log to error tracking service
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorScreen
          title="Something went wrong"
          message="We're having trouble loading your profile. Please try again."
          onRetry={() => this.setState({ hasError: false })}
        />
      );
    }

    return this.props.children;
  }
}
```

### Offline Data Caching
```typescript
// apps/mobile/services/cacheService.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

export class ProfileCacheService {
  private static readonly CACHE_KEYS = {
    USER_STATS: 'user_stats',
    USER_ACHIEVEMENTS: 'user_achievements',
    LAST_UPDATE: 'profile_last_update'
  };

  static async cacheUserStats(userId: string, stats: UserStatsResponse): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `${this.CACHE_KEYS.USER_STATS}_${userId}`,
        JSON.stringify(stats)
      );
      await AsyncStorage.setItem(
        `${this.CACHE_KEYS.LAST_UPDATE}_${userId}`,
        Date.now().toString()
      );
    } catch (error) {
      console.error('Failed to cache user stats:', error);
    }
  }

  static async getCachedUserStats(userId: string): Promise<UserStatsResponse | null> {
    try {
      const cachedData = await AsyncStorage.getItem(`${this.CACHE_KEYS.USER_STATS}_${userId}`);
      return cachedData ? JSON.parse(cachedData) : null;
    } catch (error) {
      console.error('Failed to get cached stats:', error);
      return null;
    }
  }

  static async isCacheValid(userId: string, maxAge: number = 5 * 60 * 1000): Promise<boolean> {
    try {
      const lastUpdateStr = await AsyncStorage.getItem(`${this.CACHE_KEYS.LAST_UPDATE}_${userId}`);
      if (!lastUpdateStr) return false;
      
      const lastUpdate = parseInt(lastUpdateStr);
      return Date.now() - lastUpdate < maxAge;
    } catch (error) {
      return false;
    }
  }
}
```

## Performance Optimizations

### Lazy Loading and Code Splitting
```typescript
// Lazy load heavy components
const AchievementsList = lazy(() => import('./AchievementsList'));
const StatsDetail = lazy(() => import('./StatsDetail'));
const ActivityHistory = lazy(() => import('./ActivityHistory'));

// Use Suspense for loading states
<Suspense fallback={<ComponentSkeleton />}>
  <AchievementsList />
</Suspense>
```

### Memoization and Optimization
```typescript
// Memoize expensive components
const MemoizedStatsOverview = React.memo(StatsOverview);
const MemoizedAchievementShowcase = React.memo(AchievementShowcase);

// Optimize re-renders with selective updates
const ProfileOverview = React.memo(({ stats, achievements }) => {
  // Component implementation
}, (prevProps, nextProps) => {
  return (
    prevProps.stats?.current_points === nextProps.stats?.current_points &&
    prevProps.stats?.current_streak === nextProps.stats?.current_streak &&
    prevProps.achievements?.unlocked_achievements.length === 
      nextProps.achievements?.unlocked_achievements.length
  );
});
```

## Files to Create/Modify
- `apps/mobile/app/(tabs)/profile.tsx` - Main profile screen
- `apps/mobile/components/profile/ProfileHeader.tsx` - Profile header
- `apps/mobile/components/profile/ProfileTabs.tsx` - Tab navigation
- `apps/mobile/components/profile/ProfileOverview.tsx` - Overview content
- `apps/mobile/components/profile/ProfileSkeleton.tsx` - Loading skeleton
- `apps/mobile/components/profile/ProfileErrorBoundary.tsx` - Error handling
- `apps/mobile/store/userStatsStore.ts` - Zustand store
- `apps/mobile/services/cacheService.ts` - Offline caching
- `apps/mobile/hooks/useUserStats.ts` - Stats hook

## Navigation Integration
```typescript
// Add new screens to navigation stack
// apps/mobile/app/(tabs)/_layout.tsx
export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <TabBarIcon name="person" color={color} />,
        }}
      />
    </Tabs>
  );
}

// Add modal screens
// apps/mobile/app/_layout.tsx
<Stack.Screen name="StatsDetail" options={{ presentation: 'modal' }} />
<Stack.Screen name="AchievementsList" options={{ presentation: 'modal' }} />
<Stack.Screen name="ActivityHistory" options={{ presentation: 'modal' }} />
```

## Testing Strategy
- Unit tests for stats calculations and formatting
- Component testing for UI interactions
- Integration tests for data fetching
- Performance testing for smooth scrolling
- Accessibility testing with screen readers
- Error handling and offline scenario testing

## Performance Monitoring
- Track component render times
- Monitor data fetching performance  
- Watch for memory leaks in animations
- Profile scroll performance on various devices

## Estimated Effort
**3-4 days**

## Definition of Done
- Profile screen fully integrated with all stats components
- Data fetching and state management working smoothly
- Loading states and error handling implemented
- Pull-to-refresh functionality working
- Performance optimized for smooth experience
- Offline support with cached data
- All animations and interactions polished
- Accessibility features complete
- Manual testing across different devices confirms great UX