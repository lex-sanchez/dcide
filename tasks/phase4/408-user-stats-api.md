# Task 408: Implement User Stats API Endpoints

## Overview
Create comprehensive API endpoints that provide detailed user statistics for the gamification system. This includes points, streaks, voting history, decision performance, and achievement data for display in profile screens.

## Acceptance Criteria
- [ ] GET /api/users/stats - Complete user statistics overview
- [ ] GET /api/users/stats/detailed - Detailed stats with historical data
- [ ] GET /api/users/achievements - User achievements and milestones
- [ ] GET /api/users/leaderboard - User ranking information
- [ ] Efficient database queries with proper caching
- [ ] Configurable time period filtering
- [ ] Privacy controls for public vs private stats

## API Endpoints

### GET /api/users/stats
Basic user statistics overview for profile display
```typescript
Response: {
  user_id: string;
  current_points: number;
  points_this_week: number;
  points_this_month: number;
  current_streak: number;
  longest_streak: number;
  total_votes_cast: number;
  total_decisions_created: number;
  total_votes_received: number;
  decisions_with_10plus_votes: number;
  thanks_received: number;
  member_since: string;
  last_active: string;
  achievements_count: number;
  current_rank?: number; // Only if user opts into leaderboard
}
```

### GET /api/users/stats/detailed
Detailed statistics with time-series data
```typescript
Query Parameters:
- period: 'week' | 'month' | 'quarter' | 'year' | 'all_time'
- include_trends: boolean (default: true)
- include_history: boolean (default: false)

Response: {
  overview: UserStatsOverview;
  trends: {
    points_trend: TimeSeriesData[];
    voting_trend: TimeSeriesData[];
    streak_trend: TimeSeriesData[];
  };
  breakdowns: {
    points_by_category: CategoryBreakdown[];
    votes_by_day_of_week: DayBreakdown[];
    decision_performance: DecisionPerformanceStats[];
  };
  comparisons: {
    vs_last_period: ComparisonMetrics;
    vs_all_users: PercentileRank;
  };
  history?: {
    streak_history: StreakHistoryEntry[];
    milestone_history: MilestoneEntry[];
  };
}
```

### GET /api/users/achievements
User achievements and progress
```typescript
Response: {
  unlocked_achievements: Achievement[];
  in_progress_achievements: {
    achievement: Achievement;
    current_progress: number;
    target_value: number;
    percentage_complete: number;
  }[];
  recent_milestones: {
    milestone_type: string;
    achieved_at: string;
    value: number;
    points_awarded: number;
  }[];
  next_targets: {
    type: string;
    description: string;
    current_value: number;
    target_value: number;
    estimated_days_to_complete?: number;
  }[];
}
```

### GET /api/users/leaderboard
User's leaderboard position and nearby users
```typescript
Query Parameters:
- scope: 'global' | 'weekly' | 'monthly'
- metric: 'points' | 'streak' | 'votes_cast' | 'decisions_created'
- include_nearby: boolean (default: true)

Response: {
  user_rank: number;
  user_value: number;
  total_participants: number;
  percentile: number;
  nearby_users: {
    rank: number;
    username: string;
    value: number;
    is_current_user: boolean;
  }[];
  top_10?: {
    rank: number;
    username: string;
    value: number;
  }[];
}
```

## Database Implementation

### Optimized Stats Queries
```typescript
// Main stats query with all basic metrics
const getUserStatsQuery = `
  WITH user_stats AS (
    SELECT 
      p.id,
      p.points as current_points,
      p.current_streak,
      p.longest_streak,
      p.created_at as member_since,
      p.updated_at as last_active,
      
      -- Points in time periods
      COALESCE((
        SELECT SUM(points) 
        FROM points_transactions pt 
        WHERE pt.user_id = p.id 
          AND pt.created_at >= date_trunc('week', CURRENT_DATE)
          AND pt.points > 0
      ), 0) as points_this_week,
      
      COALESCE((
        SELECT SUM(points) 
        FROM points_transactions pt 
        WHERE pt.user_id = p.id 
          AND pt.created_at >= date_trunc('month', CURRENT_DATE)
          AND pt.points > 0
      ), 0) as points_this_month,
      
      -- Voting stats
      COALESCE((SELECT COUNT(*) FROM votes v WHERE v.user_id = p.id), 0) as total_votes_cast,
      
      -- Decision stats
      COALESCE((SELECT COUNT(*) FROM decisions d WHERE d.user_id = p.id), 0) as total_decisions_created,
      
      COALESCE((
        SELECT COUNT(*) 
        FROM decisions d 
        WHERE d.user_id = p.id AND d.total_votes >= 10
      ), 0) as decisions_with_10plus_votes,
      
      -- Social stats
      COALESCE((
        SELECT SUM(d.total_votes)
        FROM decisions d 
        WHERE d.user_id = p.id
      ), 0) as total_votes_received,
      
      COALESCE((
        SELECT COUNT(*)
        FROM thanks t
        JOIN decisions d ON t.decision_id = d.id
        WHERE d.user_id = p.id
      ), 0) as thanks_received
      
    FROM profiles p
    WHERE p.id = $1
  )
  SELECT 
    us.*,
    COALESCE((
      SELECT COUNT(*) 
      FROM user_achievements ua 
      WHERE ua.user_id = us.id
    ), 0) as achievements_count
  FROM user_stats us
`;

// Detailed trends query
const getDetailedTrendsQuery = `
  WITH daily_stats AS (
    SELECT 
      date_trunc('day', created_at) as day,
      SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as points_earned,
      COUNT(*) as transactions
    FROM points_transactions 
    WHERE user_id = $1 
      AND created_at >= $2
    GROUP BY date_trunc('day', created_at)
    ORDER BY day
  ),
  voting_stats AS (
    SELECT 
      date_trunc('day', created_at) as day,
      COUNT(*) as votes_cast
    FROM votes
    WHERE user_id = $1 
      AND created_at >= $2
    GROUP BY date_trunc('day', created_at)
    ORDER BY day
  )
  SELECT 
    ds.day,
    COALESCE(ds.points_earned, 0) as points,
    COALESCE(vs.votes_cast, 0) as votes
  FROM daily_stats ds
  FULL OUTER JOIN voting_stats vs ON ds.day = vs.day
  ORDER BY COALESCE(ds.day, vs.day)
`;
```

### Service Implementation
```typescript
// apps/backend/lib/services/UserStatsService.ts
export class UserStatsService {
  async getUserStats(userId: string): Promise<UserStatsResponse> {
    const stats = await this.db.query(getUserStatsQuery, [userId]);
    
    if (stats.rows.length === 0) {
      throw new Error('User not found');
    }

    const userStats = stats.rows[0];
    
    // Get current rank if user opts into leaderboard
    const currentRank = await this.getUserRank(userId);
    
    return {
      ...userStats,
      current_rank: currentRank
    };
  }

  async getDetailedStats(
    userId: string, 
    options: DetailedStatsOptions
  ): Promise<DetailedStatsResponse> {
    const { period = 'month', includeTrends = true, includeHistory = false } = options;
    
    const startDate = this.getStartDateForPeriod(period);
    const overview = await this.getUserStats(userId);
    
    let trends = null;
    if (includeTrends) {
      trends = await this.getUserTrends(userId, startDate);
    }
    
    const breakdowns = await this.getUserBreakdowns(userId, startDate);
    const comparisons = await this.getUserComparisons(userId, period);
    
    let history = null;
    if (includeHistory) {
      history = await this.getUserHistory(userId);
    }
    
    return {
      overview,
      trends,
      breakdowns,
      comparisons,
      history
    };
  }

  async getUserAchievements(userId: string): Promise<UserAchievementsResponse> {
    const [unlocked, inProgress, recentMilestones, nextTargets] = await Promise.all([
      this.getUnlockedAchievements(userId),
      this.getInProgressAchievements(userId),
      this.getRecentMilestones(userId),
      this.getNextTargets(userId)
    ]);

    return {
      unlocked_achievements: unlocked,
      in_progress_achievements: inProgress,
      recent_milestones: recentMilestones,
      next_targets: nextTargets
    };
  }

  async getUserLeaderboardPosition(
    userId: string,
    options: LeaderboardOptions
  ): Promise<LeaderboardResponse> {
    const { scope = 'global', metric = 'points', includeNearby = true } = options;
    
    const userRank = await this.getUserRankByMetric(userId, metric, scope);
    const totalParticipants = await this.getTotalParticipants(scope);
    const percentile = Math.round((1 - (userRank / totalParticipants)) * 100);
    
    let nearbyUsers = [];
    if (includeNearby) {
      nearbyUsers = await this.getNearbyUsers(userId, userRank, metric, scope);
    }
    
    const top10 = await this.getTop10Users(metric, scope);
    
    return {
      user_rank: userRank,
      user_value: await this.getUserMetricValue(userId, metric),
      total_participants: totalParticipants,
      percentile,
      nearby_users: nearbyUsers,
      top_10: top10
    };
  }

  private async getUserTrends(userId: string, startDate: Date): Promise<TrendsData> {
    const trends = await this.db.query(getDetailedTrendsQuery, [userId, startDate]);
    
    return {
      points_trend: trends.rows.map(row => ({
        date: row.day,
        value: row.points
      })),
      voting_trend: trends.rows.map(row => ({
        date: row.day,
        value: row.votes
      })),
      streak_trend: await this.getStreakTrend(userId, startDate)
    };
  }

  private async getUserBreakdowns(userId: string, startDate: Date): Promise<BreakdownData> {
    const [pointsByCategory, votesByDay, decisionPerformance] = await Promise.all([
      this.getPointsByCategory(userId, startDate),
      this.getVotesByDayOfWeek(userId, startDate),
      this.getDecisionPerformance(userId)
    ]);

    return {
      points_by_category: pointsByCategory,
      votes_by_day_of_week: votesByDay,
      decision_performance: decisionPerformance
    };
  }

  private async getUserComparisons(userId: string, period: string): Promise<ComparisonData> {
    const [vsLastPeriod, vsAllUsers] = await Promise.all([
      this.compareVsLastPeriod(userId, period),
      this.compareVsAllUsers(userId)
    ]);

    return {
      vs_last_period: vsLastPeriod,
      vs_all_users: vsAllUsers
    };
  }
}
```

### Caching Strategy
```typescript
// Redis caching for expensive queries
export class CachedUserStatsService extends UserStatsService {
  private cache: Redis;
  private readonly CACHE_TTL = 300; // 5 minutes

  async getUserStats(userId: string): Promise<UserStatsResponse> {
    const cacheKey = `user_stats:${userId}`;
    const cached = await this.cache.get(cacheKey);
    
    if (cached) {
      return JSON.parse(cached);
    }
    
    const stats = await super.getUserStats(userId);
    await this.cache.setex(cacheKey, this.CACHE_TTL, JSON.stringify(stats));
    
    return stats;
  }

  async invalidateUserStatsCache(userId: string): Promise<void> {
    const patterns = [
      `user_stats:${userId}`,
      `user_detailed_stats:${userId}:*`,
      `user_leaderboard:${userId}:*`
    ];
    
    for (const pattern of patterns) {
      const keys = await this.cache.keys(pattern);
      if (keys.length > 0) {
        await this.cache.del(...keys);
      }
    }
  }
}
```

## Achievement System Integration

### Achievement Definitions
```typescript
// Achievement configuration
const ACHIEVEMENTS = {
  first_vote: {
    id: 'first_vote',
    name: 'First Vote',
    description: 'Cast your first vote',
    icon: '🗳️',
    points: 5,
    category: 'voting'
  },
  week_streak: {
    id: 'week_streak',
    name: 'Week Warrior',
    description: 'Maintain a 7-day voting streak',
    icon: '🔥',
    points: 10,
    category: 'streak'
  },
  hundred_votes: {
    id: 'hundred_votes',
    name: 'Century Voter',
    description: 'Cast 100 votes',
    icon: '💯',
    points: 25,
    category: 'voting'
  },
  popular_decision: {
    id: 'popular_decision',
    name: 'Crowd Pleaser',
    description: 'Create a decision that gets 50+ votes',
    icon: '⭐',
    points: 50,
    category: 'creating'
  }
  // Add more achievements...
};
```

## API Route Implementation
```typescript
// apps/backend/api/users/stats.ts
export default async function handler(req: Request, res: Response) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const userId = req.user.id;
    const stats = await userStatsService.getUserStats(userId);
    
    res.json(stats);
    
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ error: 'Failed to fetch user statistics' });
  }
}

// apps/backend/api/users/stats/detailed.ts
export default async function handler(req: Request, res: Response) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const userId = req.user.id;
    const options = {
      period: req.query.period as string,
      includeTrends: req.query.include_trends !== 'false',
      includeHistory: req.query.include_history === 'true'
    };
    
    const detailedStats = await userStatsService.getDetailedStats(userId, options);
    
    res.json(detailedStats);
    
  } catch (error) {
    console.error('Error fetching detailed stats:', error);
    res.status(500).json({ error: 'Failed to fetch detailed statistics' });
  }
}
```

## Files to Create/Modify
- `apps/backend/lib/services/UserStatsService.ts` - Main stats service
- `apps/backend/lib/services/CachedUserStatsService.ts` - Cached version
- `apps/backend/api/users/stats.ts` - Basic stats endpoint
- `apps/backend/api/users/stats/detailed.ts` - Detailed stats endpoint
- `apps/backend/api/users/achievements.ts` - Achievements endpoint
- `apps/backend/api/users/leaderboard.ts` - Leaderboard endpoint
- `packages/shared/types/stats.ts` - Stats type definitions
- `apps/backend/lib/database/statsQueries.ts` - Database queries

## Performance Optimizations
- Use database views for complex repeated queries
- Implement Redis caching for expensive calculations
- Add database indexes for stats queries
- Use materialized views for leaderboard data
- Batch related queries together

## Testing Considerations
- Test stats accuracy with various user scenarios
- Test performance with large datasets
- Test caching behavior and invalidation
- Test privacy controls for public stats
- Test API pagination and filtering
- Load testing for leaderboard queries

## Privacy and Security
- Allow users to opt out of public leaderboards
- Sanitize usernames in public displays
- Rate limiting for stats API endpoints
- Validate user permissions for data access
- Audit logging for sensitive stats queries

## Estimated Effort
**3-4 days**

## Definition of Done
- All API endpoints implemented and tested
- Database queries optimized for performance
- Caching strategy implemented and working
- Achievement system integrated
- Privacy controls functioning
- API documentation complete
- Performance testing confirms scalability
- Manual testing shows accurate statistics