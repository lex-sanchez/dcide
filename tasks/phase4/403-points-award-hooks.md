# Task 403: Implement Points Award Integration Hooks

## Overview
Integrate the points calculation service with existing API endpoints to automatically award points when users perform actions. This ensures points are awarded consistently across all user interactions.

## Acceptance Criteria
- [ ] Vote submission automatically awards points
- [ ] Decision creation automatically awards points  
- [ ] Decision milestone triggers award bonus points
- [ ] Thanks functionality awards points to voters
- [ ] Streak bonuses are calculated and awarded daily
- [ ] All point awards are atomic and logged
- [ ] No duplicate point awards for same action

## Integration Points

### Vote Submission Hook
Integrate with existing vote endpoint to award points
```typescript
// In apps/backend/api/votes/index.ts (POST handler)
export async function submitVote(req: Request, res: Response) {
  const { decision_id, option_id } = req.body;
  const userId = req.user.id;
  
  try {
    // Existing vote submission logic
    const vote = await voteService.submitVote(userId, decision_id, option_id);
    
    // NEW: Award points for voting
    await pointsService.awardVotePoints(userId, vote.id);
    
    // NEW: Check for decision milestones and award creator
    await checkDecisionMilestones(decision_id);
    
    res.json({ success: true, vote });
  } catch (error) {
    // Handle errors
  }
}
```

### Decision Creation Hook
Integrate with decision creation endpoint
```typescript
// In apps/backend/api/decisions/index.ts (POST handler)
export async function createDecision(req: Request, res: Response) {
  const decisionData = req.body;
  const userId = req.user.id;
  
  try {
    // Existing decision creation logic
    const decision = await decisionService.createDecision(userId, decisionData);
    
    // NEW: Award points for creating decision
    await pointsService.awardDecisionPoints(userId, decision.id, 'created');
    
    res.json({ success: true, decision });
  } catch (error) {
    // Handle errors
  }
}
```

### Decision Milestone Checker
Background service to check and award milestone points
```typescript
// New service: apps/backend/lib/services/DecisionMilestonesService.ts
export class DecisionMilestonesService {
  async checkMilestones(decisionId: string): Promise<void> {
    const decision = await this.getDecisionWithVoteCount(decisionId);
    const milestones = await this.getAwardedMilestones(decisionId);
    
    // First vote milestone
    if (decision.total_votes === 1 && !milestones.includes('first_vote')) {
      await pointsService.awardDecisionPoints(
        decision.user_id, 
        decisionId, 
        'first_vote'
      );
      await this.recordMilestone(decisionId, 'first_vote');
    }
    
    // 10 votes milestone
    if (decision.total_votes >= 10 && !milestones.includes('ten_votes')) {
      await pointsService.awardDecisionPoints(
        decision.user_id, 
        decisionId, 
        'ten_votes'
      );
      await this.recordMilestone(decisionId, 'ten_votes');
    }
    
    // 50 votes milestone
    if (decision.total_votes >= 50 && !milestones.includes('fifty_votes')) {
      await pointsService.awardDecisionPoints(
        decision.user_id, 
        decisionId, 
        'fifty_votes'
      );
      await this.recordMilestone(decisionId, 'fifty_votes');
    }
  }
}
```

### Thank You Hook
Integrate with thanks endpoint
```typescript
// In apps/backend/api/users/thanks/[id].ts (POST handler)
export async function thankVoters(req: Request, res: Response) {
  const decisionId = req.params.id;
  const fromUserId = req.user.id;
  
  try {
    // Existing thanks logic
    const thanks = await thanksService.createThanks(fromUserId, decisionId);
    
    // NEW: Award points to all voters on this decision
    const voters = await voteService.getDecisionVoters(decisionId);
    
    for (const voter of voters) {
      await pointsService.awardPoints(
        voter.user_id,
        5, // 5 points for receiving thanks
        'thanks_received',
        decisionId
      );
    }
    
    res.json({ success: true, thanks });
  } catch (error) {
    // Handle errors
  }
}
```

### Daily Streak Scheduler
Background job to calculate and award streak bonuses
```typescript
// New service: apps/backend/lib/services/StreakSchedulerService.ts
export class StreakSchedulerService {
  // Run daily at midnight
  async calculateDailyStreaks(): Promise<void> {
    const users = await this.getUsersForStreakCalculation();
    
    for (const user of users) {
      const hasVotedToday = await this.checkUserVotedToday(user.id);
      const currentStreak = await streakService.updateStreak(user.id, hasVotedToday);
      
      if (hasVotedToday) {
        // Award streak bonus points
        const streakBonus = Math.min(currentStreak, 7); // Max 7 points
        await pointsService.awardPoints(
          user.id,
          streakBonus,
          `daily_streak_${currentStreak}`,
          null
        );
        
        // Special milestone bonuses
        if (currentStreak === 7) {
          await pointsService.awardPoints(user.id, 5, 'weekly_streak_bonus', null);
        }
        
        if (currentStreak === 30) {
          await pointsService.awardPoints(user.id, 25, 'monthly_streak_bonus', null);
        }
      }
    }
  }
}
```

## New Database Tables

### Decision Milestones Tracking
```sql
-- Track which milestones have been awarded for decisions
CREATE TABLE decision_milestones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  milestone_type TEXT NOT NULL, -- 'first_vote', 'ten_votes', 'fifty_votes'
  awarded_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(decision_id, milestone_type)
);

CREATE INDEX idx_decision_milestones_decision ON decision_milestones(decision_id);
```

## Files to Create/Modify
- `apps/backend/api/votes/index.ts` - Add points award to vote submission
- `apps/backend/api/decisions/index.ts` - Add points award to decision creation
- `apps/backend/api/users/thanks/[id].ts` - Add points award for thanks
- `apps/backend/lib/services/DecisionMilestonesService.ts` - New milestone checker
- `apps/backend/lib/services/StreakSchedulerService.ts` - New streak scheduler
- `supabase/migrations/20240907_decision_milestones.sql` - New milestone tracking table

## Background Job Integration
```typescript
// apps/backend/api/cron/daily-streaks.ts (Vercel cron job)
export default async function handler(req: Request, res: Response) {
  // Verify this is a cron request
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  try {
    await streakSchedulerService.calculateDailyStreaks();
    res.json({ success: true });
  } catch (error) {
    console.error('Daily streak calculation failed:', error);
    res.status(500).json({ error: 'Streak calculation failed' });
  }
}
```

## Error Handling Strategy
- Points awards should not fail the main action (vote, decision creation)
- Log point award failures but continue with primary operation
- Retry failed point awards with exponential backoff
- Dead letter queue for persistent failures

```typescript
// Wrapper for safe point awarding
async function safeAwardPoints(
  userId: string, 
  points: number, 
  reason: string,
  referenceId?: string
): Promise<void> {
  try {
    await pointsService.awardPoints(userId, points, reason, referenceId);
  } catch (error) {
    console.error('Point award failed:', { userId, points, reason, error });
    // Log to error tracking service
    // Add to retry queue
  }
}
```

## Testing Considerations
- Test points are awarded on successful votes/decisions
- Test points are not awarded on failed operations
- Test no duplicate points for same action
- Test milestone detection works correctly
- Test streak calculations are accurate
- Test error handling doesn't break main flows
- Integration tests with existing endpoints

## Performance Impact
- Point calculations should be fast (< 50ms)
- Use async operations where possible to not block main flows
- Database transactions should be atomic but quick
- Background jobs handle heavy computations

## Monitoring & Observability
- Log all point awards for audit trail
- Monitor point award success/failure rates
- Alert on point calculation errors
- Dashboard for point distribution metrics

## Estimated Effort
**2-3 days**

## Definition of Done
- All existing endpoints award points correctly
- Milestone detection and awards work
- Daily streak calculation runs successfully
- No duplicate point awards possible
- Error handling doesn't break existing flows
- Points are logged for audit purposes
- Integration tests pass
- Manual testing confirms points awarded as expected