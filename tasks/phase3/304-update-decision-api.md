# Ticket: Update Decision API Endpoint (Close Early)

**ID:** 304  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** High  
**Dependencies:** 301 (Database Schema)  
**Estimated Effort:** 2 hours  

## Description
Implement the PUT /api/decisions/:id endpoint to allow decision owners to close their decisions early. This provides users control over their decision timeline and triggers result calculation.

## Acceptance Criteria
- [ ] Only decision owner can close their own decision
- [ ] Cannot close already closed decisions
- [ ] Sets is_active to false and closed_at timestamp
- [ ] Returns updated decision with final results
- [ ] Triggers notification to voters about early closure
- [ ] Invalidates any caches for the decision
- [ ] Returns appropriate error codes for unauthorized/invalid requests
- [ ] Atomic update prevents race conditions

## Technical Implementation

### API Route: `/api/decisions/[id].ts` (PUT method)

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { validateAuth } from '@/lib/auth';
import { invalidateDecisionCache } from '@/lib/cache';
import { notifyDecisionClosed } from '@/lib/notifications';

const ParamsSchema = z.object({
  id: z.string().uuid()
});

const UpdateSchema = z.object({
  action: z.enum(['close'])
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Handle GET requests (from ticket 303)
  if (req.method === 'GET') {
    return handleGetDecision(req, res);
  }

  if (req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Authenticate user
    const user = await validateAuth(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Validate decision ID
    const paramsResult = ParamsSchema.safeParse({ id: req.query.id });
    if (!paramsResult.success) {
      return res.status(400).json({ 
        error: 'Invalid decision ID',
        details: paramsResult.error.issues 
      });
    }

    // Validate action
    const bodyResult = UpdateSchema.safeParse(req.body);
    if (!bodyResult.success) {
      return res.status(400).json({ 
        error: 'Invalid request',
        details: bodyResult.error.issues 
      });
    }

    const { id } = paramsResult.data;
    const { action } = bodyResult.data;

    if (action !== 'close') {
      return res.status(400).json({ 
        error: 'Invalid action',
        message: 'Only "close" action is supported'
      });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    // Fetch decision to verify ownership
    const { data: decision, error: fetchError } = await supabase
      .from('decisions')
      .select('*, options(*)')
      .eq('id', id)
      .single();

    if (fetchError || !decision) {
      return res.status(404).json({ 
        error: 'Decision not found',
        message: 'The requested decision does not exist'
      });
    }

    // Verify ownership
    if (decision.user_id !== user.id) {
      return res.status(403).json({ 
        error: 'Forbidden',
        message: 'You can only close your own decisions'
      });
    }

    // Check if already closed
    if (!decision.is_active) {
      return res.status(400).json({ 
        error: 'Invalid operation',
        message: 'This decision is already closed'
      });
    }

    // Close the decision atomically
    const { data: updatedDecision, error: updateError } = await supabase
      .from('decisions')
      .update({
        is_active: false,
        closed_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('is_active', true) // Ensure it's still active (prevents race condition)
      .select(`
        *,
        options (
          id,
          text,
          vote_count,
          display_order
        )
      `)
      .single();

    if (updateError) {
      console.error('Update error:', updateError);
      return res.status(500).json({ 
        error: 'Failed to close decision',
        message: updateError.message
      });
    }

    if (!updatedDecision) {
      // Decision was already closed by another request (race condition)
      return res.status(409).json({ 
        error: 'Conflict',
        message: 'Decision was already closed'
      });
    }

    // Invalidate cache
    await invalidateDecisionCache(id);

    // Get list of voters to notify
    const { data: voters } = await supabase
      .from('votes')
      .select('user_id')
      .eq('decision_id', id);

    // Send notifications asynchronously (don't block response)
    if (voters && voters.length > 0) {
      notifyDecisionClosed(
        id, 
        decision.title,
        voters.map(v => v.user_id),
        true // early closure flag
      ).catch(error => {
        console.error('Notification error:', error);
        // Don't fail the request if notifications fail
      });
    }

    // Calculate results
    const totalVotes = updatedDecision.options.reduce(
      (sum, opt) => sum + opt.vote_count, 
      0
    );

    const optionsWithPercentages = updatedDecision.options.map(option => ({
      ...option,
      percentage: totalVotes > 0 
        ? Math.round((option.vote_count / totalVotes) * 100)
        : 0
    }));

    // Find winning option
    let winningOptionId = null;
    if (totalVotes > 0) {
      const maxVotes = Math.max(...updatedDecision.options.map(o => o.vote_count));
      const winner = updatedDecision.options.find(o => o.vote_count === maxVotes);
      winningOptionId = winner?.id || null;
    }

    // Return closed decision with results
    return res.status(200).json({
      success: true,
      message: 'Decision closed successfully',
      data: {
        ...updatedDecision,
        options: optionsWithPercentages,
        total_votes: totalVotes,
        winning_option_id: winningOptionId
      }
    });

  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to update decision'
    });
  }
}
```

### Notification Service Update: `/apps/backend/lib/notifications.ts`

```typescript
import { createClient } from '@supabase/supabase-js';
import { sendPushNotification } from './push';

export async function notifyDecisionClosed(
  decisionId: string,
  decisionTitle: string,
  voterIds: string[],
  earlyClosure: boolean = false
) {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  // Get push tokens for all voters
  const { data: tokens } = await supabase
    .from('push_tokens')
    .select('token, platform')
    .in('user_id', voterIds);

  if (!tokens || tokens.length === 0) return;

  const message = earlyClosure
    ? `The decision "${decisionTitle}" was closed early. See the results!`
    : `The decision "${decisionTitle}" has ended. See the results!`;

  // Send push notifications in batches
  const notifications = tokens.map(({ token, platform }) => 
    sendPushNotification({
      token,
      platform,
      title: 'Decision Closed',
      body: message,
      data: {
        type: 'decision_closed',
        decision_id: decisionId
      }
    })
  );

  await Promise.allSettled(notifications);
}
```

### Database Trigger (Optional): `/supabase/migrations/002_close_decision_trigger.sql`

```sql
-- Trigger to automatically update total_votes when decision closes
CREATE OR REPLACE FUNCTION update_decision_totals()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_active = false AND OLD.is_active = true THEN
    -- Update total votes count
    UPDATE decisions
    SET total_votes = (
      SELECT COUNT(*)
      FROM votes
      WHERE decision_id = NEW.id
    )
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER decision_closed_trigger
  AFTER UPDATE OF is_active ON decisions
  FOR EACH ROW
  EXECUTE FUNCTION update_decision_totals();
```

## Testing Checklist

### Valid Scenarios:
- [ ] Owner can close their active decision
- [ ] Response includes final vote counts and percentages
- [ ] closed_at timestamp is set correctly
- [ ] is_active is set to false
- [ ] Cache is invalidated after closing
- [ ] Notifications sent to voters

### Error Scenarios:
- [ ] Unauthenticated request returns 401
- [ ] Non-owner closing attempt returns 403
- [ ] Closing already closed decision returns 400
- [ ] Invalid decision ID returns 404
- [ ] Invalid UUID format returns 400
- [ ] Race condition handled (409 response)

### Edge Cases:
- [ ] Decision with no votes closes successfully
- [ ] Decision at exact expiry time
- [ ] Concurrent close requests handled properly

## cURL Test Examples:

```bash
# Close decision as owner
curl -X PUT http://localhost:3000/api/decisions/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer OWNER_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "close"}'

# Attempt to close as non-owner (should fail)
curl -X PUT http://localhost:3000/api/decisions/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer OTHER_USER_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "close"}'

# Attempt to close without auth (should fail)
curl -X PUT http://localhost:3000/api/decisions/550e8400-e29b-41d4-a716-446655440000 \
  -H "Content-Type: application/json" \
  -d '{"action": "close"}'
```

## Response Example:

```json
{
  "success": true,
  "message": "Decision closed successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "What should I have for lunch?",
    "description": "Can't decide",
    "user_id": "user-123",
    "is_active": false,
    "closed_at": "2024-01-01T12:30:00Z",
    "expires_at": "2024-01-01T13:00:00Z",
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
    "winning_option_id": "option-1"
  }
}
```

## Notes
- Atomic update with is_active check prevents race conditions
- Notifications are sent asynchronously to avoid blocking the response
- Consider implementing a "reopen" action for accidental closures (future)
- May want to log early closures for analytics purposes
- Cache invalidation is critical for data consistency