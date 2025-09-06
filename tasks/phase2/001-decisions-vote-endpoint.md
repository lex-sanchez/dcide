# Task 001: Implement GET /api/decisions/vote Endpoint

## Overview
Implement the core endpoint that fetches a random decision for users to vote on. This is the foundation of the voting loop.

## Acceptance Criteria
- [ ] GET `/api/decisions/vote` returns a random active decision
- [ ] Excludes decisions created by the current user
- [ ] Excludes decisions the user has already voted on
- [ ] Returns decision with all options included
- [ ] Returns 404 when no decisions available
- [ ] Includes proper authentication middleware
- [ ] Has input validation and error handling

## Technical Implementation

### API Response Format
```typescript
{
  id: string,
  title: string,
  description: string | null,
  expires_at: string,
  time_remaining_minutes: number,
  options: [
    {
      id: string,
      text: string,
      display_order: number
    }
  ]
}
```

### Database Query Logic
Use the randomization strategy from technical plan:
```sql
SELECT d.*, array_agg(
  json_build_object(
    'id', o.id,
    'text', o.text,
    'display_order', o.display_order
  ) ORDER BY o.display_order
) as options
FROM decisions d
JOIN options o ON d.id = o.decision_id
WHERE d.is_active = true 
  AND d.expires_at > NOW()
  AND d.user_id != $currentUserId
  AND d.id NOT IN (
    SELECT decision_id FROM votes WHERE user_id = $currentUserId
  )
GROUP BY d.id
ORDER BY RANDOM()
LIMIT 1
```

## Files to Modify
- `apps/backend/api/decisions/index.ts` - Implement GET `/vote` route
- `apps/backend/lib/database.ts` - Add database query function
- `packages/shared/types/api.ts` - Add VoteDecisionResponse type

## Dependencies
- Database schema (✅ already implemented)
- Authentication middleware (✅ exists)
- Shared types (✅ exists)

## Testing Considerations
- Test with authenticated user
- Test when no decisions available
- Test exclusion of own decisions
- Test exclusion of already voted decisions
- Test expired decision filtering
- Test response format validation

## Estimated Effort
**1 day**

## Definition of Done
- Endpoint returns proper decision data
- All exclusion rules work correctly
- Proper error responses for edge cases
- Manual testing with curl/Postman passes
- Ready for frontend integration