# Task 402: Implement Points Update API Endpoints

## Overview
Create API endpoints for handling point updates and queries. These endpoints will be used internally by the backend services and potentially by admin functions.

## Acceptance Criteria
- [ ] Internal API for awarding points to users
- [ ] API to retrieve user point balance and history
- [ ] Admin endpoint for manual point adjustments
- [ ] Proper authentication and authorization
- [ ] Input validation and error handling
- [ ] Rate limiting to prevent abuse

## API Endpoints

### GET /api/users/points
Get current user's point balance and recent transactions
```typescript
Response: {
  current_points: number;
  recent_transactions: {
    id: string;
    points: number;
    reason: string;
    reference_type: string;
    created_at: string;
  }[];
  total_earned_today: number;
  total_earned_this_week: number;
}
```

### GET /api/users/points/history
Get detailed points transaction history with pagination
```typescript
Query Parameters:
- limit: number (default: 20, max: 100)
- offset: number (default: 0)
- filter: 'vote' | 'decision' | 'streak' | 'thanks' | 'all'

Response: {
  transactions: PointsTransaction[];
  total_count: number;
  has_more: boolean;
}
```

### POST /api/internal/points/award (Internal only)
Award points to a user (used by backend services)
```typescript
Request: {
  user_id: string;
  points: number;
  reason: string;
  reference_id?: string;
  reference_type?: string;
}

Response: {
  success: boolean;
  new_balance: number;
  transaction_id: string;
}
```

### POST /api/admin/points/adjust (Admin only)
Manual point adjustment for admin use
```typescript
Request: {
  user_id: string;
  points: number; // Can be negative
  reason: string;
  admin_note?: string;
}

Response: {
  success: boolean;
  new_balance: number;
  transaction_id: string;
}
```

### GET /api/leaderboard/points (Future)
Get top users by points for leaderboard
```typescript
Query Parameters:
- period: 'daily' | 'weekly' | 'monthly' | 'all_time'
- limit: number (default: 10, max: 50)

Response: {
  leaderboard: {
    user_id: string;
    username: string;
    points: number;
    rank: number;
  }[];
  user_rank?: number; // Current user's rank
  user_points?: number; // Current user's points
}
```

## Technical Implementation

### API Route Structure
```typescript
// apps/backend/api/users/points.ts
export default async function handler(req: Request, res: Response) {
  switch (req.method) {
    case 'GET':
      return getUserPoints(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}

// apps/backend/api/users/points/history.ts
export default async function handler(req: Request, res: Response) {
  switch (req.method) {
    case 'GET':
      return getPointsHistory(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}
```

### Database Queries
```typescript
// Get user points with recent transactions
const getUserPointsWithHistory = `
  SELECT 
    p.points as current_points,
    COALESCE(
      json_agg(
        json_build_object(
          'id', pt.id,
          'points', pt.points,
          'reason', pt.reason,
          'reference_type', pt.reference_type,
          'created_at', pt.created_at
        )
        ORDER BY pt.created_at DESC
      ) FILTER (WHERE pt.id IS NOT NULL), '[]'::json
    ) as recent_transactions
  FROM profiles p
  LEFT JOIN (
    SELECT * FROM points_transactions 
    WHERE user_id = $1 
    ORDER BY created_at DESC 
    LIMIT 5
  ) pt ON p.id = pt.user_id
  WHERE p.id = $1
  GROUP BY p.id, p.points
`;

// Get points earned in time period
const getPointsInPeriod = `
  SELECT COALESCE(SUM(points), 0) as total_points
  FROM points_transactions 
  WHERE user_id = $1 
    AND created_at >= $2 
    AND points > 0
`;
```

### Validation Schemas
```typescript
const awardPointsSchema = z.object({
  user_id: z.string().uuid(),
  points: z.number().int().min(1).max(100),
  reason: z.string().min(1).max(200),
  reference_id: z.string().uuid().optional(),
  reference_type: z.enum(['vote', 'decision', 'streak', 'thanks', 'manual']).optional(),
});

const pointsHistorySchema = z.object({
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
  filter: z.enum(['vote', 'decision', 'streak', 'thanks', 'all']).optional(),
});
```

## Files to Create/Modify
- `apps/backend/api/users/points.ts` - Get user points endpoint
- `apps/backend/api/users/points/history.ts` - Points history endpoint  
- `apps/backend/api/internal/points/award.ts` - Internal point award endpoint
- `apps/backend/api/admin/points/adjust.ts` - Admin adjustment endpoint
- `apps/backend/lib/controllers/pointsController.ts` - Controller logic
- `packages/shared/types/api.ts` - Add points API types

## Authentication & Authorization
- User endpoints require valid JWT token
- Internal endpoints require server-side auth token
- Admin endpoints require admin role verification
- Rate limiting: 100 requests per hour per user

## Security Considerations
- Validate all input parameters
- Prevent point manipulation through API
- Log all point adjustments for audit
- Use database transactions for consistency
- Internal endpoints should not be publicly accessible

## Error Handling
- 400: Invalid input parameters
- 401: Unauthorized access
- 403: Insufficient permissions  
- 404: User not found
- 429: Rate limit exceeded
- 500: Internal server error

## Testing Considerations
- Test all endpoints with valid/invalid auth
- Test input validation edge cases
- Test rate limiting enforcement
- Test concurrent requests don't cause issues
- Test admin-only endpoint access control
- Integration tests with PointsService

## Performance Considerations
- Use database indexes for fast point lookups
- Paginate large transaction histories
- Cache user point balances where appropriate
- Optimize leaderboard queries with proper indexes

## Estimated Effort
**1-2 days**

## Definition of Done
- All API endpoints implemented and tested
- Proper authentication and authorization in place
- Input validation working correctly
- Rate limiting prevents abuse
- Integration with PointsService complete
- Manual API testing passes
- Ready for frontend integration