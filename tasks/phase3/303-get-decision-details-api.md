# Ticket: Get Decision Details API Endpoint

**ID:** 303  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** High  
**Dependencies:** 301 (Database Schema)  
**Estimated Effort:** 2 hours  

## Description
Implement the GET /api/decisions/:id endpoint to retrieve decision details with options. This endpoint provides different levels of detail based on whether the user owns the decision and if it's still active.

## Acceptance Criteria
- [ ] Endpoint returns decision details with all options
- [ ] Decision owner can see vote counts even while active
- [ ] Non-owners can only see decision details (no vote counts) while active
- [ ] Everyone can see full results after decision closes
- [ ] Returns 404 for non-existent decisions
- [ ] Returns vote percentage calculations
- [ ] Includes user's own vote if they voted
- [ ] No authentication required for viewing public decisions
- [ ] Response time < 200ms

## Technical Implementation

### API Route: `/api/decisions/[id].ts`

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { validateOptionalAuth } from '@/lib/auth';

const ParamsSchema = z.object({
  id: z.string().uuid()
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Validate decision ID
    const paramsResult = ParamsSchema.safeParse({ id: req.query.id });
    if (!paramsResult.success) {
      return res.status(400).json({ 
        error: 'Invalid decision ID',
        details: paramsResult.error.issues 
      });
    }

    const { id } = paramsResult.data;

    // Get optional user authentication
    const user = await validateOptionalAuth(req);
    const userId = user?.id || null;

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    // Fetch decision with options
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .select(`
        *,
        options (
          id,
          text,
          vote_count,
          display_order,
          created_at
        ),
        profiles!decisions_user_id_fkey (
          username
        )
      `)
      .eq('id', id)
      .single();

    if (decisionError || !decision) {
      return res.status(404).json({ 
        error: 'Decision not found',
        message: 'The requested decision does not exist'
      });
    }

    // Check if user has voted on this decision
    let userVote = null;
    if (userId) {
      const { data: vote } = await supabase
        .from('votes')
        .select('option_id, created_at')
        .eq('decision_id', id)
        .eq('user_id', userId)
        .single();
      
      userVote = vote;
    }

    // Determine what information to show
    const isOwner = userId && decision.user_id === userId;
    const isClosed = !decision.is_active || new Date(decision.expires_at) <= new Date();
    const showResults = isOwner || isClosed;

    // Calculate vote percentages if showing results
    let processedOptions = decision.options;
    if (showResults && decision.total_votes > 0) {
      processedOptions = decision.options.map(option => ({
        ...option,
        percentage: Math.round((option.vote_count / decision.total_votes) * 100),
        vote_count: showResults ? option.vote_count : undefined
      }));
    } else if (!showResults) {
      // Hide vote counts for non-owners on active decisions
      processedOptions = decision.options.map(option => ({
        id: option.id,
        text: option.text,
        display_order: option.display_order,
        created_at: option.created_at
      }));
    }

    // Sort options by display order
    processedOptions.sort((a, b) => a.display_order - b.display_order);

    // Find winning option if closed
    let winningOptionId = null;
    if (isClosed && decision.total_votes > 0) {
      const maxVotes = Math.max(...decision.options.map(o => o.vote_count));
      const winner = decision.options.find(o => o.vote_count === maxVotes);
      winningOptionId = winner?.id || null;
    }

    // Build response
    const response = {
      id: decision.id,
      title: decision.title,
      description: decision.description,
      created_by: decision.profiles.username,
      expires_at: decision.expires_at,
      created_at: decision.created_at,
      closed_at: decision.closed_at,
      is_active: decision.is_active && new Date(decision.expires_at) > new Date(),
      is_owner: isOwner,
      total_votes: showResults ? decision.total_votes : null,
      options: processedOptions,
      winning_option_id: winningOptionId,
      user_vote: userVote ? {
        option_id: userVote.option_id,
        voted_at: userVote.created_at
      } : null,
      can_view_results: showResults,
      time_remaining: decision.is_active ? 
        Math.max(0, new Date(decision.expires_at).getTime() - Date.now()) : 
        0
    };

    return res.status(200).json({
      success: true,
      data: response
    });

  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to fetch decision details'
    });
  }
}
```

### Supporting Types: `/packages/shared/types/decision.ts`

```typescript
export interface DecisionDetails {
  id: string;
  title: string;
  description: string | null;
  created_by: string;
  expires_at: string;
  created_at: string;
  closed_at: string | null;
  is_active: boolean;
  is_owner: boolean;
  total_votes: number | null;
  options: OptionDetail[];
  winning_option_id: string | null;
  user_vote: {
    option_id: string;
    voted_at: string;
  } | null;
  can_view_results: boolean;
  time_remaining: number;
}

export interface OptionDetail {
  id: string;
  text: string;
  vote_count?: number;
  percentage?: number;
  display_order: number;
  created_at: string;
}
```

### Caching Strategy: `/apps/backend/lib/cache.ts`

```typescript
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_URL!,
  token: process.env.UPSTASH_REDIS_TOKEN!,
});

export async function getCachedDecision(id: string) {
  const cached = await redis.get(`decision:${id}`);
  if (cached) {
    return JSON.parse(cached as string);
  }
  return null;
}

export async function cacheDecision(id: string, data: any, ttl: number = 10) {
  // Cache for 10 seconds by default (short TTL for active decisions)
  await redis.setex(`decision:${id}`, ttl, JSON.stringify(data));
}

export async function invalidateDecisionCache(id: string) {
  await redis.del(`decision:${id}`);
}
```

## Testing Checklist

### Scenarios:
- [ ] Fetch active decision as owner shows all details
- [ ] Fetch active decision as non-owner hides vote counts
- [ ] Fetch closed decision shows full results to everyone
- [ ] Fetch with user's vote shows their selection
- [ ] Non-existent decision returns 404
- [ ] Invalid UUID format returns 400
- [ ] Unauthenticated request for public decision succeeds
- [ ] Time remaining calculation is accurate
- [ ] Vote percentages add up to 100%
- [ ] Winning option correctly identified

### Performance:
- [ ] Response time < 200ms
- [ ] Database query uses indexes efficiently
- [ ] Caching reduces database load

## cURL Test Examples:

```bash
# Get decision as unauthenticated user
curl -X GET http://localhost:3000/api/decisions/550e8400-e29b-41d4-a716-446655440000

# Get decision as authenticated user
curl -X GET http://localhost:3000/api/decisions/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Test invalid decision ID
curl -X GET http://localhost:3000/api/decisions/invalid-id

# Test non-existent decision
curl -X GET http://localhost:3000/api/decisions/550e8400-e29b-41d4-a716-446655440999
```

## Response Examples:

### Active Decision (Non-Owner):
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "What should I have for lunch?",
    "description": "Can't decide",
    "created_by": "foodie123",
    "expires_at": "2024-01-01T13:00:00Z",
    "is_active": true,
    "is_owner": false,
    "total_votes": null,
    "options": [
      {
        "id": "option-1",
        "text": "Pizza",
        "display_order": 0
      },
      {
        "id": "option-2",
        "text": "Sushi",
        "display_order": 1
      }
    ],
    "can_view_results": false,
    "time_remaining": 3600000
  }
}
```

### Closed Decision (Anyone):
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "What should I have for lunch?",
    "is_active": false,
    "total_votes": 42,
    "options": [
      {
        "id": "option-1",
        "text": "Pizza",
        "vote_count": 25,
        "percentage": 60,
        "display_order": 0
      },
      {
        "id": "option-2",
        "text": "Sushi",
        "vote_count": 17,
        "percentage": 40,
        "display_order": 1
      }
    ],
    "winning_option_id": "option-1",
    "can_view_results": true
  }
}
```

## Notes
- Consider implementing GraphQL for more flexible data fetching
- Cache strategy uses short TTL for active decisions to ensure freshness
- May need to implement view count tracking for analytics
- Consider adding social sharing metadata in response