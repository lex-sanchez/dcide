# Task 003: Implement POST /api/votes/skip Endpoint

## Overview
Implement the skip endpoint that allows users to skip decisions they don't want to vote on, while tracking skips for rate limiting purposes.

## Acceptance Criteria
- [ ] POST `/api/votes/skip` accepts skip requests
- [ ] Validates decision exists and is active
- [ ] Prevents skipping own decisions
- [ ] Tracks skip for rate limiting (counts toward vote limit)
- [ ] Stores skip record for user session
- [ ] Returns success confirmation
- [ ] Maintains skip history for analytics
- [ ] Handles edge cases gracefully

## Technical Implementation

### Request Format
```typescript
{
  decision_id: string,
  reason?: 'not_interested' | 'inappropriate' | 'unclear' | 'other'
}
```

### Response Format
```typescript
{
  success: true,
  skipped_decision_id: string,
  remaining_votes_today: number
}
```

### Database Operations
```sql
-- Create skips table (add to migration)
CREATE TABLE public.skips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE(user_id, decision_id)
);

-- Insert skip record
INSERT INTO skips (user_id, decision_id, reason)
VALUES ($1, $2, $3)
ON CONFLICT (user_id, decision_id) DO NOTHING;
```

### Skip Tracking Logic
- Skips count toward daily rate limit (100 actions per day)
- Skips are stored to prevent showing same decision again
- Skips don't affect user points or streak
- Optional reason tracking for product analytics

### Validation Rules
- Decision exists and is active
- User hasn't already voted or skipped this decision
- User is not the decision creator
- Rate limit not exceeded

## Files to Modify
- `apps/backend/api/votes/index.ts` - Implement POST `/skip` route
- `apps/backend/lib/database.ts` - Add skip tracking functions
- `supabase/migrations/002_add_skips_table.sql` - Add skips table
- `packages/shared/types/api.ts` - Add SkipDecisionRequest/Response types
- `packages/shared/types/models.ts` - Add Skip type
- `packages/shared/types/database.ts` - Update database types

## Dependencies
- Task 001 (decisions endpoint)
- Task 004 (rate limiting - for daily limits)

## Testing Considerations
- Test successful skip
- Test duplicate skip prevention
- Test skip rate limiting
- Test invalid decision handling
- Test skip reason tracking
- Test exclusion in future decision fetches

## Edge Cases
- Decision expires while skipping
- User tries to skip own decision
- Concurrent skip/vote on same decision
- Invalid decision IDs

## Database Migration Required
Yes - need to add `skips` table with proper RLS policies:

```sql
-- RLS Policies for skips
CREATE POLICY "Users can view own skips" ON skips
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create skips" ON skips
  FOR INSERT WITH CHECK (auth.uid() = user_id);
```

## Estimated Effort
**1 day**

## Definition of Done
- Skip endpoint works correctly
- Skips are tracked and prevent re-showing decisions
- Rate limiting integration ready
- Database migration applied
- All validation rules work
- Manual testing passes