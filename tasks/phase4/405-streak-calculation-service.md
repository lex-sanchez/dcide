# Task 405: Implement Streak Calculation Service

## Overview
Create a comprehensive streak tracking service that calculates and maintains user voting streaks. This includes daily streak tracking, longest streak records, and streak bonus calculations based on consecutive daily voting activity.

## Acceptance Criteria
- [ ] Calculate current voting streaks based on daily activity
- [ ] Track and update longest streak records
- [ ] Handle streak resets for missed days
- [ ] Timezone-aware streak calculations
- [ ] Streak bonus point calculations
- [ ] Handle edge cases (first-time users, timezone changes)

## Streak Calculation Rules

### Daily Streak Definition
- A streak continues if user votes at least once in a calendar day
- Streaks are calculated in user's local timezone (or UTC if unknown)
- Missing a single day breaks the streak
- Streak resets to 1 on the next voting day after a break

### Streak Milestones
- **Daily bonus**: +1 point per day (max +7 for 7+ day streaks)
- **Weekly milestone**: +5 bonus points at 7 days
- **Monthly milestone**: +25 bonus points at 30 days
- **Quarterly milestone**: +100 bonus points at 90 days (future)

## Technical Implementation

### StreakService Interface
```typescript
export interface StreakService {
  // Core streak calculations
  calculateCurrentStreak(userId: string, asOfDate?: Date): Promise<number>;
  updateStreakOnVote(userId: string, voteDate: Date): Promise<StreakUpdate>;
  resetStreakIfNeeded(userId: string): Promise<boolean>;
  
  // Streak queries
  getCurrentStreak(userId: string): Promise<number>;
  getLongestStreak(userId: string): Promise<number>;
  getStreakHistory(userId: string, days: number): Promise<StreakDay[]>;
  
  // Batch operations
  updateAllUserStreaks(targetDate?: Date): Promise<StreakBatchResult>;
  getUsersWithActiveStreaks(minStreak?: number): Promise<UserStreak[]>;
  
  // Utilities
  getStreakBonus(streakDays: number): number;
  isStreakDay(userId: string, date: Date): Promise<boolean>;
  getNextStreakMilestone(currentStreak: number): StreakMilestone | null;
}

interface StreakUpdate {
  previousStreak: number;
  newStreak: number;
  wasReset: boolean;
  bonusPoints: number;
  milestoneReached?: string;
}
```

### Core Service Implementation
```typescript
export class StreakCalculationService implements StreakService {
  async calculateCurrentStreak(userId: string, asOfDate = new Date()): Promise<number> {
    // Get user's timezone or default to UTC
    const userTimezone = await this.getUserTimezone(userId) || 'UTC';
    const targetDate = this.toUserDate(asOfDate, userTimezone);
    
    // Get voting history ordered by date descending
    const votingDays = await this.getUserVotingDays(userId, userTimezone);
    
    if (votingDays.length === 0) return 0;
    
    let streak = 0;
    let currentDate = targetDate;
    
    // Count consecutive voting days backwards from target date
    for (const votingDay of votingDays) {
      if (this.isSameDay(votingDay, currentDate, userTimezone)) {
        streak++;
        currentDate = this.subtractDays(currentDate, 1);
      } else {
        // Check if there's a gap
        const daysDiff = this.getDaysDifference(votingDay, currentDate, userTimezone);
        if (daysDiff > 1) {
          break; // Gap found, streak ends
        }
        // Continue if it's the next consecutive day
        if (daysDiff === 1) {
          streak++;
          currentDate = votingDay;
        }
      }
    }
    
    return streak;
  }

  async updateStreakOnVote(userId: string, voteDate: Date): Promise<StreakUpdate> {
    const userTimezone = await this.getUserTimezone(userId) || 'UTC';
    const voteDay = this.toUserDate(voteDate, userTimezone);
    
    // Get current streak data
    const profile = await this.getUserProfile(userId);
    const lastVoteDate = profile.last_vote_date 
      ? this.toUserDate(new Date(profile.last_vote_date), userTimezone)
      : null;
    
    let newStreak: number;
    let wasReset = false;
    
    if (!lastVoteDate) {
      // First vote ever
      newStreak = 1;
    } else {
      const daysDiff = this.getDaysDifference(lastVoteDate, voteDay, userTimezone);
      
      if (daysDiff === 0) {
        // Same day, no streak change
        return {
          previousStreak: profile.current_streak,
          newStreak: profile.current_streak,
          wasReset: false,
          bonusPoints: 0
        };
      } else if (daysDiff === 1) {
        // Next consecutive day
        newStreak = profile.current_streak + 1;
      } else {
        // Gap in voting, reset streak
        newStreak = 1;
        wasReset = true;
      }
    }
    
    // Calculate bonus points
    const bonusPoints = this.getStreakBonus(newStreak);
    
    // Check for milestones
    const milestoneReached = this.checkStreakMilestone(profile.current_streak, newStreak);
    
    // Update database
    await this.updateUserStreak(userId, {
      currentStreak: newStreak,
      longestStreak: Math.max(profile.longest_streak, newStreak),
      lastVoteDate: voteDate
    });
    
    return {
      previousStreak: profile.current_streak,
      newStreak,
      wasReset,
      bonusPoints,
      milestoneReached
    };
  }

  async updateAllUserStreaks(targetDate = new Date()): Promise<StreakBatchResult> {
    const users = await this.getAllActiveUsers();
    const results: StreakBatchResult = {
      processed: 0,
      streaksReset: 0,
      errors: []
    };
    
    for (const user of users) {
      try {
        const currentStreak = await this.calculateCurrentStreak(user.id, targetDate);
        const wasReset = currentStreak < user.current_streak;
        
        if (user.current_streak !== currentStreak) {
          await this.updateUserStreak(user.id, {
            currentStreak,
            lastVoteDate: user.last_vote_date
          });
          
          if (wasReset) {
            results.streaksReset++;
          }
        }
        
        results.processed++;
      } catch (error) {
        results.errors.push({
          userId: user.id,
          error: error.message
        });
      }
    }
    
    return results;
  }

  getStreakBonus(streakDays: number): number {
    // Daily bonus: +1 point per day, capped at 7
    return Math.min(streakDays, 7);
  }

  checkStreakMilestone(oldStreak: number, newStreak: number): string | undefined {
    const milestones = [
      { days: 7, name: 'weekly_streak' },
      { days: 30, name: 'monthly_streak' },
      { days: 90, name: 'quarterly_streak' }
    ];
    
    for (const milestone of milestones) {
      if (oldStreak < milestone.days && newStreak >= milestone.days) {
        return milestone.name;
      }
    }
    
    return undefined;
  }

  // Helper methods for date calculations
  private toUserDate(date: Date, timezone: string): Date {
    // Convert to user's timezone for day calculations
    return new Date(date.toLocaleString('en-US', { timeZone: timezone }));
  }

  private isSameDay(date1: Date, date2: Date, timezone: string): boolean {
    const d1 = this.toUserDate(date1, timezone);
    const d2 = this.toUserDate(date2, timezone);
    
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  }

  private getDaysDifference(date1: Date, date2: Date, timezone: string): number {
    const d1 = this.toUserDate(date1, timezone);
    const d2 = this.toUserDate(date2, timezone);
    
    // Set to midnight to compare days only
    d1.setHours(0, 0, 0, 0);
    d2.setHours(0, 0, 0, 0);
    
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
}
```

### Database Queries
```typescript
// Get user's voting days in their timezone
const getUserVotingDays = `
  SELECT DISTINCT DATE(created_at AT TIME ZONE $2) as vote_date
  FROM votes 
  WHERE user_id = $1
  ORDER BY vote_date DESC
  LIMIT 365 -- Last year of data
`;

// Update user streak data
const updateUserStreak = `
  UPDATE profiles 
  SET 
    current_streak = $2,
    longest_streak = GREATEST(longest_streak, $2),
    last_vote_date = $3,
    updated_at = NOW()
  WHERE id = $1
  RETURNING current_streak, longest_streak
`;

// Get users who might need streak updates
const getUsersForStreakUpdate = `
  SELECT id, current_streak, longest_streak, last_vote_date
  FROM profiles 
  WHERE last_vote_date >= NOW() - INTERVAL '2 days'
    AND current_streak > 0
`;
```

## Additional Database Schema

### User Timezone Tracking
```sql
-- Add timezone tracking to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS
  timezone TEXT DEFAULT 'UTC';

-- Streak history table for detailed tracking
CREATE TABLE streak_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  streak_day INTEGER NOT NULL, -- 1, 2, 3, etc.
  votes_count INTEGER NOT NULL,
  milestone_reached TEXT, -- 'weekly', 'monthly', etc.
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, date)
);

CREATE INDEX idx_streak_history_user_date ON streak_history(user_id, date);
CREATE INDEX idx_streak_history_date ON streak_history(date);
```

## Files to Create/Modify
- `apps/backend/lib/services/StreakCalculationService.ts` - Main streak service
- `apps/backend/lib/database/streakQueries.ts` - Database queries
- `apps/backend/lib/utils/timezone.ts` - Timezone utility functions
- `packages/shared/types/streak.ts` - Streak type definitions
- `supabase/migrations/20240907_streak_tracking.sql` - Streak tables

## Edge Cases to Handle
- User changes timezone
- User votes at midnight (which day does it count?)
- System downtime causing missed streak updates
- First-time users (no previous voting history)
- Users with very long streaks (performance considerations)
- Leap years and daylight saving time changes

## Performance Considerations
- Limit streak calculations to recent data (last 365 days)
- Use database indexes for date-based queries
- Cache frequently accessed streak data
- Batch process streak updates for better performance
- Use database functions for complex date calculations

## Testing Considerations
- Test streak calculations across timezones
- Test streak resets after missed days
- Test milestone detection accuracy
- Test performance with large datasets
- Test edge cases (midnight votes, timezone changes)
- Test batch update functionality

## Estimated Effort
**2-3 days**

## Definition of Done
- Accurate streak calculations across timezones
- Proper streak reset functionality
- Milestone detection working
- Performance optimized for scale
- Edge cases handled gracefully
- Integration tests passing
- Manual testing confirms streak accuracy