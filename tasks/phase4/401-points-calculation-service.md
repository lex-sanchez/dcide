# Task 401: Implement Points Calculation Service

## Overview
Create a comprehensive backend service that handles all points calculations and awards based on user actions in the Dcide app. This forms the foundation of the gamification system.

## Acceptance Criteria
- [ ] Core PointsService class with all point calculation methods
- [ ] Point award rules for different user actions
- [ ] Atomic database transactions for point updates
- [ ] Validation to prevent point manipulation
- [ ] Logging for point transactions
- [ ] Integration with existing vote and decision endpoints

## Points Calculation Rules

### Voting Actions
- **Vote cast**: +1 point
- **Daily voting streak bonus**: +1 point per day (max +7 for 7+ day streak)
- **Vote on decision that gets 10+ votes**: +2 bonus points

### Decision Creation Actions  
- **Create decision**: +2 points
- **Decision receives first vote**: +3 points
- **Decision receives 10+ votes**: +5 points
- **Decision receives 50+ votes**: +10 points

### Social Actions
- **Receive "thank you" from decision creator**: +5 points
- **First voter on a decision**: +1 bonus point

### Streak Bonuses
- **Daily streak maintained**: +1 point
- **Weekly streak (7 days)**: +5 bonus points
- **Monthly streak (30 days)**: +25 bonus points

## Technical Implementation

### Service Interface
```typescript
interface PointsService {
  // Core point calculation
  calculateVotePoints(userId: string, isStreakBonus?: boolean): Promise<number>;
  calculateDecisionPoints(decisionId: string, eventType: DecisionEventType): Promise<number>;
  
  // Point awarding
  awardPoints(userId: string, points: number, reason: string): Promise<void>;
  awardVotePoints(userId: string, voteId: string): Promise<void>;
  awardDecisionPoints(userId: string, decisionId: string, eventType: DecisionEventType): Promise<void>;
  
  // Validation
  validatePointsAward(userId: string, points: number): Promise<boolean>;
  
  // Utilities
  getUserCurrentPoints(userId: string): Promise<number>;
  getPointsHistory(userId: string, limit?: number): Promise<PointsTransaction[]>;
}
```

### Database Queries
```typescript
// Update user points atomically
const updateUserPoints = `
  UPDATE profiles 
  SET points = points + $2, updated_at = NOW()
  WHERE id = $1
  RETURNING points
`;

// Get current user points
const getUserPoints = `
  SELECT points FROM profiles WHERE id = $1
`;

// Check if user already received points for this action
const checkPointsAwarded = `
  SELECT id FROM points_transactions 
  WHERE user_id = $1 AND reference_id = $2 AND reason = $3
`;
```

### Points Transaction Table
```sql
-- New table for tracking point transactions
CREATE TABLE points_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) NOT NULL,
  points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  reference_id UUID, -- Links to vote_id, decision_id, etc.
  reference_type TEXT, -- 'vote', 'decision', 'streak', 'thanks'
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_points_transactions_user ON points_transactions(user_id);
CREATE INDEX idx_points_transactions_reference ON points_transactions(reference_id, reference_type);
```

## Files to Create/Modify
- `apps/backend/lib/services/PointsService.ts` - Main points calculation service
- `apps/backend/lib/database/pointsQueries.ts` - Database queries for points
- `packages/shared/types/points.ts` - Points-related type definitions
- `supabase/migrations/20240907_create_points_transactions.sql` - New migration for points tracking

## Dependencies
- Existing user profiles table with points column
- Votes and decisions tables for reference data
- Database transaction support

## Integration Points
- Vote submission endpoint should call `awardVotePoints()`
- Decision creation endpoint should call `awardDecisionPoints()`
- Decision milestone triggers (10+ votes, etc.)

## Testing Considerations
- Test point calculations for all user actions
- Test atomic transactions (no partial point awards)
- Test duplicate prevention (can't earn same points twice)
- Test concurrent user actions don't create race conditions
- Test streak bonus calculations
- Test point validation edge cases

## Error Handling
- Handle database transaction failures gracefully
- Log all point awards for audit trails
- Prevent negative point awards
- Handle edge cases (deleted decisions, invalid users)

## Performance Considerations
- Use database transactions for atomic operations
- Batch point updates where possible
- Index points_transactions table for quick lookups
- Consider caching user points for frequent reads

## Estimated Effort
**2-3 days**

## Definition of Done
- All point calculation rules implemented correctly
- Points are awarded atomically and consistently
- No duplicate point awards possible
- Proper error handling and logging
- Integration tests pass with existing vote/decision flows
- Manual testing confirms points are awarded as expected