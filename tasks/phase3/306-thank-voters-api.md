# Ticket: Thank Voters API Endpoint

**ID:** 306  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** Medium  
**Dependencies:** 301 (Database Schema), Phase 5 Notifications  
**Estimated Effort:** 2 hours  

## Description
Implement the POST /api/users/thanks/:id endpoint to allow decision creators to thank all voters after a decision closes. This enhances user engagement and provides positive feedback to participants.

## Acceptance Criteria
- [ ] Only decision owner can thank voters for their decision
- [ ] Can only thank once per decision
- [ ] Only works for closed decisions
- [ ] Records thank you in database
- [ ] Sends push notifications to all voters
- [ ] Awards bonus points to voters who participated
- [ ] Returns list of notified users count
- [ ] Handles users without push tokens gracefully

## Technical Implementation

### API Route: `/api/users/thanks/[id].ts`

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { validateAuth } from '@/lib/auth';
import { sendBatchNotifications } from '@/lib/notifications';

const ParamsSchema = z.object({
  id: z.string().uuid()
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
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

    const decisionId = paramsResult.data.id;

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    // Fetch decision to verify ownership and status
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .select(`
        *,
        thanks (id),
        profiles!decisions_user_id_fkey (username)
      `)
      .eq('id', decisionId)
      .single();

    if (decisionError || !decision) {
      return res.status(404).json({ 
        error: 'Decision not found',
        message: 'The requested decision does not exist'
      });
    }

    // Verify ownership
    if (decision.user_id !== user.id) {
      return res.status(403).json({ 
        error: 'Forbidden',
        message: 'You can only thank voters for your own decisions'
      });
    }

    // Check if decision is closed
    if (decision.is_active) {
      return res.status(400).json({ 
        error: 'Invalid operation',
        message: 'You can only thank voters after closing the decision'
      });
    }

    // Check if already thanked
    if (decision.thanks && decision.thanks.length > 0) {
      return res.status(400).json({ 
        error: 'Already thanked',
        message: 'You have already thanked voters for this decision'
      });
    }

    // Get all voters for this decision
    const { data: votes, error: votesError } = await supabase
      .from('votes')
      .select(`
        user_id,
        option_id,
        profiles!votes_user_id_fkey (
          id,
          username,
          points
        ),
        options!votes_option_id_fkey (
          text,
          vote_count
        )
      `)
      .eq('decision_id', decisionId);

    if (votesError) {
      console.error('Votes fetch error:', votesError);
      return res.status(500).json({ 
        error: 'Failed to fetch voters',
        message: votesError.message
      });
    }

    if (!votes || votes.length === 0) {
      return res.status(400).json({ 
        error: 'No voters',
        message: 'This decision has no votes to thank'
      });
    }

    // Start transaction to record thanks and award points
    const { error: thanksError } = await supabase
      .from('thanks')
      .insert({
        decision_id: decisionId,
        from_user_id: user.id
      });

    if (thanksError) {
      console.error('Thanks insert error:', thanksError);
      return res.status(500).json({ 
        error: 'Failed to record thanks',
        message: thanksError.message
      });
    }

    // Award bonus points to voters (2 points for being thanked)
    const THANK_YOU_POINTS = 2;
    const pointUpdates = votes.map(vote => ({
      user_id: vote.user_id,
      points_to_add: THANK_YOU_POINTS
    }));

    // Batch update points
    for (const update of pointUpdates) {
      await supabase.rpc('increment_user_points', {
        p_user_id: update.user_id,
        p_points: update.points_to_add
      });
    }

    // Get push tokens for all voters
    const voterIds = votes.map(v => v.user_id);
    const { data: pushTokens } = await supabase
      .from('push_tokens')
      .select('user_id, token, platform')
      .in('user_id', voterIds);

    // Prepare notification data
    const notificationData = {
      title: 'Thank You! 🙏',
      body: `${decision.profiles.username} thanks you for voting on "${decision.title}"! You earned ${THANK_YOU_POINTS} bonus points.`,
      data: {
        type: 'thank_you',
        decision_id: decisionId,
        points_earned: THANK_YOU_POINTS
      }
    };

    // Send push notifications
    let notificationsSent = 0;
    if (pushTokens && pushTokens.length > 0) {
      const results = await sendBatchNotifications(
        pushTokens.map(pt => ({
          token: pt.token,
          platform: pt.platform,
          ...notificationData
        }))
      );
      notificationsSent = results.filter(r => r.status === 'fulfilled').length;
    }

    // Log thank you event for analytics
    await supabase
      .from('events')
      .insert({
        type: 'thank_you_sent',
        user_id: user.id,
        metadata: {
          decision_id: decisionId,
          voters_count: votes.length,
          notifications_sent: notificationsSent,
          total_points_awarded: votes.length * THANK_YOU_POINTS
        }
      });

    return res.status(200).json({
      success: true,
      message: 'Thank you sent to all voters',
      data: {
        voters_thanked: votes.length,
        notifications_sent: notificationsSent,
        points_awarded_each: THANK_YOU_POINTS,
        total_points_awarded: votes.length * THANK_YOU_POINTS
      }
    });

  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to send thank you'
    });
  }
}
```

### Database Function for Points: `/supabase/migrations/003_points_functions.sql`

```sql
-- Function to safely increment user points
CREATE OR REPLACE FUNCTION increment_user_points(
  p_user_id UUID,
  p_points INTEGER
)
RETURNS void AS $$
BEGIN
  UPDATE profiles
  SET 
    points = points + p_points,
    updated_at = NOW()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- Function to get thank you stats
CREATE OR REPLACE FUNCTION get_thank_stats(p_user_id UUID)
RETURNS TABLE (
  thanks_sent INTEGER,
  thanks_received INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*) FROM thanks WHERE from_user_id = p_user_id)::INTEGER as thanks_sent,
    (SELECT COUNT(*) 
     FROM thanks t 
     JOIN decisions d ON t.decision_id = d.id
     JOIN votes v ON v.decision_id = d.id
     WHERE v.user_id = p_user_id)::INTEGER as thanks_received;
END;
$$ LANGUAGE plpgsql;
```

### Notification Service Update: `/apps/backend/lib/notifications.ts`

```typescript
export async function sendBatchNotifications(
  notifications: Array<{
    token: string;
    platform: 'ios' | 'android';
    title: string;
    body: string;
    data?: Record<string, any>;
  }>
) {
  const expo = new Expo();
  
  // Create messages
  const messages = notifications.map(notif => ({
    to: notif.token,
    sound: 'default' as const,
    title: notif.title,
    body: notif.body,
    data: notif.data,
    priority: 'default' as const,
    badge: 1
  }));

  // Chunk messages for Expo's limits
  const chunks = expo.chunkPushNotifications(messages);
  const tickets = [];

  for (const chunk of chunks) {
    try {
      const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...ticketChunk);
    } catch (error) {
      console.error('Notification chunk error:', error);
    }
  }

  return tickets.map((ticket, index) => ({
    status: ticket.status === 'ok' ? 'fulfilled' : 'rejected',
    token: notifications[index].token,
    ticket
  }));
}
```

## Testing Checklist

### Valid Scenarios:
- [ ] Owner can thank voters for closed decision
- [ ] Thanks recorded in database
- [ ] Points awarded to all voters
- [ ] Notifications sent successfully
- [ ] Response includes accurate counts

### Error Scenarios:
- [ ] Unauthenticated request returns 401
- [ ] Non-owner attempt returns 403
- [ ] Active decision returns 400
- [ ] Already thanked returns 400
- [ ] Decision with no votes returns 400
- [ ] Non-existent decision returns 404
- [ ] Invalid UUID returns 400

### Edge Cases:
- [ ] Voters without push tokens still get points
- [ ] Large number of voters handled efficiently
- [ ] Failed notifications don't block the operation

## cURL Test Examples:

```bash
# Thank voters as decision owner
curl -X POST http://localhost:3000/api/users/thanks/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer OWNER_JWT_TOKEN"

# Attempt as non-owner (should fail)
curl -X POST http://localhost:3000/api/users/thanks/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer OTHER_USER_JWT_TOKEN"

# Attempt on active decision (should fail)
curl -X POST http://localhost:3000/api/users/thanks/ACTIVE_DECISION_ID \
  -H "Authorization: Bearer OWNER_JWT_TOKEN"

# Attempt second thank you (should fail)
curl -X POST http://localhost:3000/api/users/thanks/ALREADY_THANKED_DECISION_ID \
  -H "Authorization: Bearer OWNER_JWT_TOKEN"
```

## Response Example:

```json
{
  "success": true,
  "message": "Thank you sent to all voters",
  "data": {
    "voters_thanked": 42,
    "notifications_sent": 38,
    "points_awarded_each": 2,
    "total_points_awarded": 84
  }
}
```

## Notes
- Consider implementing thank you templates for personalization (future)
- Points system could be configurable per decision importance
- May want to track thank you rate for engagement metrics
- Consider daily/weekly digest of thanks for users who disable push
- Database function ensures atomic point updates
- Batch notification sending prevents API rate limit issues