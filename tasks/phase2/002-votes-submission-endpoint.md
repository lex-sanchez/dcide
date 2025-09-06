# Task 002: Implement POST /api/votes Endpoint

## Overview
Implement the vote submission endpoint that handles user votes and updates vote counts atomically.

## Acceptance Criteria
- [ ] POST `/api/votes` accepts vote submissions
- [ ] Validates user hasn't already voted on the decision
- [ ] Validates option belongs to the decision
- [ ] Validates decision is still active and not expired
- [ ] Atomically increments vote counts (option + decision total)
- [ ] Updates user's voting streak and stats
- [ ] Returns updated vote counts
- [ ] Prevents duplicate votes with proper error messages
- [ ] Has comprehensive input validation

## Technical Implementation

### Request Format
```typescript
{
  decision_id: string,
  option_id: string
}
```

### Response Format
```typescript
{
  success: true,
  vote_id: string,
  updated_counts: {
    option_vote_count: number,
    decision_total_votes: number
  },
  user_stats: {
    points_earned: number,
    current_streak: number
  }
}
```

### Database Transaction
```sql
BEGIN;

-- Insert vote
INSERT INTO votes (user_id, decision_id, option_id)
VALUES ($1, $2, $3);

-- Update option vote count
UPDATE options 
SET vote_count = vote_count + 1 
WHERE id = $3;

-- Update decision total votes
UPDATE decisions 
SET total_votes = total_votes + 1 
WHERE id = $2;

-- Update user stats (points, streak)
UPDATE profiles 
SET 
  points = points + 5,
  current_streak = CASE 
    WHEN last_vote_date = CURRENT_DATE THEN current_streak
    WHEN last_vote_date = CURRENT_DATE - INTERVAL '1 day' THEN current_streak + 1
    ELSE 1
  END,
  longest_streak = GREATEST(longest_streak, current_streak + 1),
  last_vote_date = CURRENT_DATE
WHERE id = $1;

COMMIT;
```

### Validation Rules
- Decision exists and is active
- Decision hasn't expired
- Option belongs to decision
- User hasn't voted on this decision
- User is authenticated

## Files to Modify
- `apps/backend/api/votes/index.ts` - Implement POST `/` route
- `apps/backend/lib/database.ts` - Add vote submission function
- `apps/backend/middleware/validation.ts` - Add vote validation
- `packages/shared/types/api.ts` - Add VoteSubmissionRequest/Response types
- `packages/shared/utils/validation.ts` - Add vote validation schemas

## Dependencies
- Task 001 (decisions endpoint for testing)
- Database schema (✅ implemented)
- Authentication middleware (✅ exists)

## Testing Considerations
- Test successful vote submission
- Test duplicate vote prevention
- Test invalid option/decision combinations
- Test expired decision handling
- Test transaction rollback on errors
- Test streak calculation logic
- Test points calculation

## Edge Cases
- Decision expires during vote submission
- Concurrent votes on same decision
- Invalid UUIDs in request
- User tries to vote on own decision

## Estimated Effort
**1.5 days**

## Definition of Done
- Vote submission works end-to-end
- All validation rules enforced
- Transaction ensures data consistency
- Proper error responses for all edge cases
- User stats update correctly
- Manual testing passes