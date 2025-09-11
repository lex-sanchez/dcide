# Task 406: Implement Streak Update Middleware

## Overview
Create middleware that automatically updates user voting streaks when votes are submitted. This ensures streaks are calculated and maintained in real-time as users interact with the app.

## Acceptance Criteria
- [ ] Automatically update streaks on every vote submission
- [ ] Award appropriate streak bonus points
- [ ] Handle streak resets gracefully
- [ ] Trigger milestone notifications when reached
- [ ] Ensure atomic operations (vote + streak update)
- [ ] Non-blocking implementation (don't delay vote response)

## Middleware Implementation

### Vote Streak Middleware
```typescript
// apps/backend/middleware/streakMiddleware.ts
export interface StreakMiddleware {
  updateStreakOnVote: (userId: string, voteDate: Date) => Promise<void>;
  processStreakUpdate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}

export class VoteStreakMiddleware implements StreakMiddleware {
  constructor(
    private streakService: StreakCalculationService,
    private pointsService: PointsService,
    private notificationService: NotificationService
  ) {}

  async updateStreakOnVote(userId: string, voteDate: Date): Promise<void> {
    try {
      // Calculate and update streak
      const streakUpdate = await this.streakService.updateStreakOnVote(userId, voteDate);
      
      // Award streak bonus points if applicable
      if (streakUpdate.bonusPoints > 0) {
        await this.pointsService.awardPoints(
          userId,
          streakUpdate.bonusPoints,
          `daily_streak_bonus_${streakUpdate.newStreak}`,
          undefined,
          'streak'
        );
      }
      
      // Handle milestone achievements
      if (streakUpdate.milestoneReached) {
        await this.handleStreakMilestone(userId, streakUpdate);
      }
      
      // Log streak update for audit
      console.log('Streak updated:', {
        userId,
        previousStreak: streakUpdate.previousStreak,
        newStreak: streakUpdate.newStreak,
        bonusPoints: streakUpdate.bonusPoints,
        wasReset: streakUpdate.wasReset,
        milestoneReached: streakUpdate.milestoneReached
      });
      
    } catch (error) {
      console.error('Failed to update streak for user:', userId, error);
      // Don't throw - streak update failures shouldn't block voting
    }
  }

  async processStreakUpdate(req: Request, res: Response, next: NextFunction): Promise<void> {
    // This middleware runs after successful vote submission
    res.on('finish', async () => {
      if (res.statusCode === 200 && req.method === 'POST') {
        await this.updateStreakOnVote(req.user.id, new Date());
      }
    });
    
    next();
  }

  private async handleStreakMilestone(userId: string, streakUpdate: StreakUpdate): Promise<void> {
    const milestoneRewards = {
      'weekly_streak': { points: 5, title: 'Week Warrior!' },
      'monthly_streak': { points: 25, title: 'Month Master!' },
      'quarterly_streak': { points: 100, title: 'Quarter Champion!' }
    };
    
    const milestone = milestoneRewards[streakUpdate.milestoneReached!];
    if (!milestone) return;
    
    // Award milestone bonus points
    await this.pointsService.awardPoints(
      userId,
      milestone.points,
      `${streakUpdate.milestoneReached}_milestone`,
      undefined,
      'milestone'
    );
    
    // Trigger milestone notification
    await this.notificationService.sendMilestoneNotification(userId, {
      type: streakUpdate.milestoneReached!,
      streakDays: streakUpdate.newStreak,
      bonusPoints: milestone.points,
      title: milestone.title
    });
  }
}
```

### Integration with Vote Endpoint
```typescript
// apps/backend/api/votes/index.ts
import { VoteStreakMiddleware } from '../../middleware/streakMiddleware';

const streakMiddleware = new VoteStreakMiddleware(
  streakService,
  pointsService,
  notificationService
);

export default async function handler(req: Request, res: Response) {
  // Apply streak middleware to POST requests
  if (req.method === 'POST') {
    await streakMiddleware.processStreakUpdate(req, res, () => {});
  }
  
  switch (req.method) {
    case 'POST':
      return await submitVote(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}

async function submitVote(req: Request, res: Response) {
  try {
    // Existing vote submission logic
    const { decision_id, option_id } = req.body;
    const userId = req.user.id;
    
    // Validate and submit vote
    const vote = await voteService.submitVote(userId, decision_id, option_id);
    
    // Award basic voting points
    await pointsService.awardVotePoints(userId, vote.id);
    
    // Return success response
    res.json({ 
      success: true, 
      vote,
      message: 'Vote submitted successfully' 
    });
    
    // Streak middleware will run after response is sent
    
  } catch (error) {
    console.error('Vote submission failed:', error);
    res.status(400).json({ error: error.message });
  }
}
```

## Asynchronous Streak Processing

### Background Job Queue Approach
```typescript
// apps/backend/lib/jobs/StreakUpdateJob.ts
export class StreakUpdateJob {
  static async process(data: StreakUpdateJobData): Promise<void> {
    const { userId, voteDate, voteId } = data;
    
    try {
      const streakUpdate = await streakService.updateStreakOnVote(userId, voteDate);
      
      // Award bonus points
      if (streakUpdate.bonusPoints > 0) {
        await pointsService.awardPoints(
          userId,
          streakUpdate.bonusPoints,
          `streak_bonus_${streakUpdate.newStreak}`,
          voteId,
          'streak'
        );
      }
      
      // Handle milestones
      if (streakUpdate.milestoneReached) {
        await handleMilestoneAchievement(userId, streakUpdate);
      }
      
      console.log(`Streak update completed for user ${userId}:`, streakUpdate);
      
    } catch (error) {
      console.error(`Streak update job failed for user ${userId}:`, error);
      throw error; // Let job queue handle retries
    }
  }
}

// Queue the job in vote handler
async function submitVote(req: Request, res: Response) {
  // ... existing vote logic ...
  
  // Queue streak update for background processing
  await jobQueue.add('streak-update', {
    userId: req.user.id,
    voteDate: new Date(),
    voteId: vote.id
  });
  
  res.json({ success: true, vote });
}
```

## Streak Reset Detection

### Daily Streak Checker Service
```typescript
// apps/backend/lib/services/StreakCheckerService.ts
export class StreakCheckerService {
  async checkAndResetInactiveStreaks(): Promise<StreakResetResult> {
    const usersToCheck = await this.getUsersWithActiveStreaks();
    const results: StreakResetResult = {
      checked: 0,
      reset: 0,
      errors: []
    };
    
    for (const user of usersToCheck) {
      try {
        const shouldReset = await this.shouldResetUserStreak(user);
        
        if (shouldReset) {
          await this.resetUserStreak(user.id);
          results.reset++;
          
          // Optionally send streak lost notification
          await this.sendStreakLostNotification(user);
        }
        
        results.checked++;
        
      } catch (error) {
        results.errors.push({
          userId: user.id,
          error: error.message
        });
      }
    }
    
    return results;
  }

  private async shouldResetUserStreak(user: UserProfile): Promise<boolean> {
    if (user.current_streak === 0) return false;
    
    const userTimezone = user.timezone || 'UTC';
    const yesterday = this.getYesterday(userTimezone);
    const lastVoteDay = user.last_vote_date 
      ? this.toUserDate(new Date(user.last_vote_date), userTimezone)
      : null;
    
    if (!lastVoteDay) return true;
    
    // Reset if last vote was more than 1 day ago
    return this.getDaysDifference(lastVoteDay, yesterday, userTimezone) > 1;
  }

  private async resetUserStreak(userId: string): Promise<void> {
    await this.db.query(`
      UPDATE profiles 
      SET current_streak = 0, updated_at = NOW()
      WHERE id = $1
    `, [userId]);
  }

  private async sendStreakLostNotification(user: UserProfile): Promise<void> {
    // Only notify for streaks of 3+ days
    if (user.current_streak >= 3) {
      await notificationService.sendStreakLostNotification(user.id, {
        streakLost: user.current_streak,
        encouragementMessage: this.getEncouragementMessage(user.current_streak)
      });
    }
  }

  private getEncouragementMessage(lostStreak: number): string {
    if (lostStreak >= 30) return "Don't let that amazing month go to waste! Start a new streak today!";
    if (lostStreak >= 7) return "You had a great week streak! Time to start another one!";
    return "Every streak starts with a single vote. Keep going!";
  }
}
```

### Cron Job for Daily Streak Resets
```typescript
// apps/backend/api/cron/reset-streaks.ts
export default async function handler(req: Request, res: Response) {
  // Verify this is a legitimate cron request
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  try {
    const result = await streakCheckerService.checkAndResetInactiveStreaks();
    
    console.log('Daily streak reset completed:', result);
    
    res.json({
      success: true,
      checked: result.checked,
      reset: result.reset,
      errors: result.errors.length
    });
    
  } catch (error) {
    console.error('Daily streak reset failed:', error);
    res.status(500).json({ error: 'Streak reset failed' });
  }
}
```

## Error Handling and Recovery

### Streak Update Error Recovery
```typescript
export class StreakRecoveryService {
  async recoverFailedStreakUpdates(): Promise<void> {
    // Find votes from last 24 hours that might not have triggered streak updates
    const recentVotes = await this.getRecentVotesWithoutStreakUpdate();
    
    for (const vote of recentVotes) {
      try {
        await this.retryStreakUpdate(vote.user_id, vote.created_at);
      } catch (error) {
        console.error(`Failed to recover streak for vote ${vote.id}:`, error);
      }
    }
  }

  private async getRecentVotesWithoutStreakUpdate(): Promise<Vote[]> {
    // This is a complex query that identifies votes that might not have
    // triggered proper streak updates
    return await this.db.query(`
      SELECT DISTINCT v.user_id, v.created_at, v.id
      FROM votes v
      JOIN profiles p ON v.user_id = p.id
      WHERE v.created_at >= NOW() - INTERVAL '24 hours'
        AND (p.last_vote_date IS NULL OR p.last_vote_date < v.created_at)
      ORDER BY v.created_at
    `);
  }

  private async retryStreakUpdate(userId: string, voteDate: Date): Promise<void> {
    const middleware = new VoteStreakMiddleware(
      streakService,
      pointsService,
      notificationService
    );
    
    await middleware.updateStreakOnVote(userId, voteDate);
  }
}
```

## Files to Create/Modify
- `apps/backend/middleware/streakMiddleware.ts` - Main streak middleware
- `apps/backend/api/votes/index.ts` - Integrate middleware with vote endpoint
- `apps/backend/lib/services/StreakCheckerService.ts` - Daily streak reset service
- `apps/backend/lib/services/StreakRecoveryService.ts` - Error recovery service
- `apps/backend/api/cron/reset-streaks.ts` - Daily cron job for streak resets
- `apps/backend/lib/jobs/StreakUpdateJob.ts` - Background job processing

## Configuration

### Vercel Cron Configuration
```json
// vercel.json
{
  "functions": {
    "apps/backend/api/cron/reset-streaks.ts": {
      "maxDuration": 300
    }
  },
  "crons": [
    {
      "path": "/api/cron/reset-streaks",
      "schedule": "0 1 * * *"
    }
  ]
}
```

### Environment Variables
```env
# Cron job authentication
CRON_SECRET=your-secure-cron-secret

# Streak configuration
STREAK_BONUS_MAX_DAYS=7
STREAK_RESET_NOTIFICATION_MIN=3
```

## Testing Considerations
- Test streak updates with concurrent votes
- Test middleware doesn't block vote responses
- Test streak reset functionality
- Test milestone detection and rewards
- Test error recovery mechanisms
- Test cron job execution
- Integration tests with existing vote flow

## Performance Considerations
- Async processing to avoid blocking vote responses
- Batch database updates where possible
- Efficient timezone calculations
- Proper indexing for streak queries
- Job queue for heavy processing

## Monitoring and Alerting
- Track streak update success/failure rates
- Monitor milestone achievement rates
- Alert on streak processing delays
- Dashboard for streak statistics

## Estimated Effort
**2-3 days**

## Definition of Done
- Streak updates work seamlessly with vote submission
- Milestone detection and rewards functional
- Daily streak reset cron job working
- Error handling and recovery in place
- Performance doesn't impact vote response times
- All tests passing
- Manual testing confirms streaks update correctly