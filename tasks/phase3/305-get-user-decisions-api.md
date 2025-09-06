# Ticket: Get User Decisions API Endpoint

**ID:** 305  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** High  
**Dependencies:** 301 (Database Schema)  
**Estimated Effort:** 2-3 hours  

## Description
Implement the GET /api/decisions/mine endpoint to retrieve all decisions created by the authenticated user. This provides users with a comprehensive view of their decision history with filtering and pagination support.

## Acceptance Criteria
- [ ] Returns paginated list of user's decisions
- [ ] Includes active and closed decisions
- [ ] Shows vote counts and results for all own decisions
- [ ] Supports filtering by status (active/closed)
- [ ] Sorts by creation date (newest first) by default
- [ ] Includes basic stats for each decision
- [ ] Implements cursor-based pagination
- [ ] Authentication required
- [ ] Response time < 300ms for typical page size

## Technical Implementation

### API Route: `/api/decisions/mine.ts`

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { validateAuth } from '@/lib/auth';

const QuerySchema = z.object({
  status: z.enum(['active', 'closed', 'all']).optional().default('all'),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(
    z.number().min(1).max(50)
  ).optional().default('20'),
  cursor: z.string().optional(),
  sort: z.enum(['created', 'expires', 'votes']).optional().default('created')
});

interface DecisionWithStats {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  expires_at: string;
  closed_at: string | null;
  is_active: boolean;
  total_votes: number;
  options_count: number;
  has_thanked: boolean;
  time_remaining: number;
  winning_option?: {
    id: string;
    text: string;
    vote_count: number;
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Authenticate user
    const user = await validateAuth(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Validate query parameters
    const queryResult = QuerySchema.safeParse(req.query);
    if (!queryResult.success) {
      return res.status(400).json({ 
        error: 'Invalid query parameters',
        details: queryResult.error.issues 
      });
    }

    const { status, limit, cursor, sort } = queryResult.data;

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    // Build query
    let query = supabase
      .from('decisions')
      .select(`
        *,
        options (
          id,
          text,
          vote_count,
          display_order
        ),
        thanks (
          id
        )
      `)
      .eq('user_id', user.id);

    // Apply status filter
    if (status === 'active') {
      query = query.eq('is_active', true);
    } else if (status === 'closed') {
      query = query.eq('is_active', false);
    }

    // Apply sorting
    switch (sort) {
      case 'expires':
        query = query.order('expires_at', { ascending: false });
        break;
      case 'votes':
        query = query.order('total_votes', { ascending: false });
        break;
      case 'created':
      default:
        query = query.order('created_at', { ascending: false });
        break;
    }

    // Apply cursor pagination
    if (cursor) {
      query = query.lt('created_at', cursor);
    }

    // Apply limit
    query = query.limit(limit);

    const { data: decisions, error: queryError } = await query;

    if (queryError) {
      console.error('Query error:', queryError);
      return res.status(500).json({ 
        error: 'Failed to fetch decisions',
        message: queryError.message
      });
    }

    if (!decisions || decisions.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        pagination: {
          has_more: false,
          next_cursor: null
        }
      });
    }

    // Process decisions with statistics
    const processedDecisions: DecisionWithStats[] = decisions.map(decision => {
      const now = Date.now();
      const expiresAt = new Date(decision.expires_at).getTime();
      const timeRemaining = decision.is_active ? Math.max(0, expiresAt - now) : 0;

      // Find winning option if closed
      let winningOption = undefined;
      if (!decision.is_active && decision.options.length > 0) {
        const maxVotes = Math.max(...decision.options.map(o => o.vote_count));
        const winner = decision.options.find(o => o.vote_count === maxVotes);
        if (winner) {
          winningOption = {
            id: winner.id,
            text: winner.text,
            vote_count: winner.vote_count
          };
        }
      }

      return {
        id: decision.id,
        title: decision.title,
        description: decision.description,
        created_at: decision.created_at,
        expires_at: decision.expires_at,
        closed_at: decision.closed_at,
        is_active: decision.is_active && timeRemaining > 0,
        total_votes: decision.total_votes,
        options_count: decision.options.length,
        has_thanked: decision.thanks && decision.thanks.length > 0,
        time_remaining: timeRemaining,
        winning_option: winningOption,
        options: decision.options.sort((a, b) => a.display_order - b.display_order)
      };
    });

    // Check if there are more results
    const hasMore = decisions.length === limit;
    const nextCursor = hasMore 
      ? decisions[decisions.length - 1].created_at 
      : null;

    // Calculate summary statistics
    const stats = {
      total_decisions: processedDecisions.length,
      active_decisions: processedDecisions.filter(d => d.is_active).length,
      closed_decisions: processedDecisions.filter(d => !d.is_active).length,
      total_votes_received: processedDecisions.reduce((sum, d) => sum + d.total_votes, 0)
    };

    return res.status(200).json({
      success: true,
      data: processedDecisions,
      stats,
      pagination: {
        has_more: hasMore,
        next_cursor: nextCursor
      }
    });

  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to fetch user decisions'
    });
  }
}
```

### Response Types: `/packages/shared/types/decision.ts`

```typescript
export interface UserDecisionsResponse {
  success: boolean;
  data: DecisionWithStats[];
  stats: {
    total_decisions: number;
    active_decisions: number;
    closed_decisions: number;
    total_votes_received: number;
  };
  pagination: {
    has_more: boolean;
    next_cursor: string | null;
  };
}

export interface DecisionWithStats {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  expires_at: string;
  closed_at: string | null;
  is_active: boolean;
  total_votes: number;
  options_count: number;
  has_thanked: boolean;
  time_remaining: number;
  winning_option?: {
    id: string;
    text: string;
    vote_count: number;
  };
  options: Array<{
    id: string;
    text: string;
    vote_count: number;
    display_order: number;
  }>;
}
```

### Database Index Optimization:

```sql
-- Additional indexes for user decisions query
CREATE INDEX idx_decisions_user_created 
  ON decisions(user_id, created_at DESC);

CREATE INDEX idx_decisions_user_active 
  ON decisions(user_id, is_active, created_at DESC);

CREATE INDEX idx_decisions_user_votes 
  ON decisions(user_id, total_votes DESC);
```

## Testing Checklist

### Valid Scenarios:
- [ ] Returns all user's decisions by default
- [ ] Filters by active status correctly
- [ ] Filters by closed status correctly
- [ ] Pagination with cursor works properly
- [ ] Limit parameter restricts results
- [ ] Sort by creation date works
- [ ] Sort by expiry date works
- [ ] Sort by vote count works
- [ ] Empty result set handled gracefully
- [ ] Stats calculation is accurate

### Error Scenarios:
- [ ] Unauthenticated request returns 401
- [ ] Invalid status filter returns 400
- [ ] Invalid limit (too high) returns 400
- [ ] Invalid cursor format handled
- [ ] Database error handled gracefully

### Performance:
- [ ] Response time < 300ms for 20 items
- [ ] Query uses indexes efficiently
- [ ] No N+1 query problems

## cURL Test Examples:

```bash
# Get all user decisions
curl -X GET "http://localhost:3000/api/decisions/mine" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get only active decisions
curl -X GET "http://localhost:3000/api/decisions/mine?status=active" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get closed decisions with pagination
curl -X GET "http://localhost:3000/api/decisions/mine?status=closed&limit=10" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get next page using cursor
curl -X GET "http://localhost:3000/api/decisions/mine?cursor=2024-01-01T12:00:00Z&limit=10" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Sort by vote count
curl -X GET "http://localhost:3000/api/decisions/mine?sort=votes" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Response Example:

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "What should I have for lunch?",
      "description": "Can't decide between options",
      "created_at": "2024-01-01T10:00:00Z",
      "expires_at": "2024-01-01T13:00:00Z",
      "closed_at": null,
      "is_active": true,
      "total_votes": 25,
      "options_count": 3,
      "has_thanked": false,
      "time_remaining": 7200000,
      "options": [
        {
          "id": "opt-1",
          "text": "Pizza",
          "vote_count": 15,
          "display_order": 0
        },
        {
          "id": "opt-2",
          "text": "Sushi",
          "vote_count": 10,
          "display_order": 1
        }
      ]
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440001",
      "title": "Movie night selection",
      "description": null,
      "created_at": "2024-01-01T08:00:00Z",
      "expires_at": "2024-01-01T09:00:00Z",
      "closed_at": "2024-01-01T09:00:00Z",
      "is_active": false,
      "total_votes": 42,
      "options_count": 4,
      "has_thanked": true,
      "time_remaining": 0,
      "winning_option": {
        "id": "opt-3",
        "text": "Inception",
        "vote_count": 20
      },
      "options": [...]
    }
  ],
  "stats": {
    "total_decisions": 2,
    "active_decisions": 1,
    "closed_decisions": 1,
    "total_votes_received": 67
  },
  "pagination": {
    "has_more": false,
    "next_cursor": null
  }
}
```

## Notes
- Cursor-based pagination is more efficient than offset for large datasets
- Consider caching user decision lists with short TTL
- Stats could be pre-calculated and stored for better performance
- May want to add search/filter by title in the future
- Consider adding export functionality for user data (GDPR compliance)