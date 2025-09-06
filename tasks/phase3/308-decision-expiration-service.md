# Ticket: Decision Expiration Service

**ID:** 308  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** High  
**Dependencies:** 301 (Database Schema)  
**Estimated Effort:** 3 hours  

## Description
Implement a background service that automatically closes expired decisions. This ensures decisions are closed on time without requiring manual intervention and maintains data consistency.

## Acceptance Criteria
- [ ] Cron job runs every minute to check for expired decisions
- [ ] Closes all decisions past their expiry time
- [ ] Updates is_active flag and closed_at timestamp
- [ ] Calculates final vote totals
- [ ] Sends notifications to decision owners
- [ ] Handles large batches efficiently
- [ ] Logs all closure actions
- [ ] Prevents duplicate processing
- [ ] Handles errors gracefully without blocking other closures

## Technical Implementation

### Vercel Cron Job: `/apps/backend/api/cron/expire-decisions.ts`

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { notifyDecisionOwners } from '@/lib/notifications';

// Vercel cron job configuration
export const config = {
  api: {
    bodyParser: false,
  },
};

interface ExpiredDecision {
  id: string;
  user_id: string;
  title: string;
  expires_at: string;
  total_votes: number;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Verify this is called by Vercel Cron (security)
  const authHeader = req.headers.authorization;
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const startTime = Date.now();
  const results = {
    processed: 0,
    closed: 0,
    errors: 0,
    duration: 0
  };

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    // Find all expired active decisions
    const { data: expiredDecisions, error: fetchError } = await supabase
      .from('decisions')
      .select('id, user_id, title, expires_at, total_votes')
      .eq('is_active', true)
      .lte('expires_at', new Date().toISOString())
      .limit(100); // Process in batches to avoid timeout

    if (fetchError) {
      console.error('Failed to fetch expired decisions:', fetchError);
      return res.status(500).json({ 
        error: 'Failed to fetch expired decisions',
        details: fetchError.message 
      });
    }

    if (!expiredDecisions || expiredDecisions.length === 0) {
      results.duration = Date.now() - startTime;
      return res.status(200).json({
        message: 'No expired decisions to process',
        ...results
      });
    }

    results.processed = expiredDecisions.length;

    // Process each decision
    const closurePromises = expiredDecisions.map(async (decision) => {
      try {
        await closeDecision(supabase, decision);
        results.closed++;
        return { success: true, decisionId: decision.id };
      } catch (error) {
        console.error(`Failed to close decision ${decision.id}:`, error);
        results.errors++;
        return { success: false, decisionId: decision.id, error };
      }
    });

    const closureResults = await Promise.allSettled(closurePromises);

    // Send notifications to owners (non-blocking)
    const successfulClosures = closureResults
      .filter(r => r.status === 'fulfilled' && r.value.success)
      .map(r => (r as any).value.decisionId);

    if (successfulClosures.length > 0) {
      notifyOwnersAboutExpiry(supabase, successfulClosures).catch(error => {
        console.error('Failed to send notifications:', error);
      });
    }

    // Log the job execution
    await supabase
      .from('cron_logs')
      .insert({
        job_name: 'expire_decisions',
        executed_at: new Date().toISOString(),
        decisions_processed: results.processed,
        decisions_closed: results.closed,
        errors: results.errors,
        duration_ms: Date.now() - startTime
      });

    results.duration = Date.now() - startTime;

    return res.status(200).json({
      message: 'Decision expiration job completed',
      ...results
    });

  } catch (error) {
    console.error('Unexpected error in expiration job:', error);
    results.duration = Date.now() - startTime;
    return res.status(500).json({
      error: 'Internal server error',
      ...results
    });
  }
}

/**
 * Close a single expired decision
 */
async function closeDecision(
  supabase: any,
  decision: ExpiredDecision
): Promise<void> {
  // Start transaction-like operation
  const closedAt = new Date().toISOString();

  // Get final vote count
  const { count: voteCount } = await supabase
    .from('votes')
    .select('*', { count: 'exact', head: true })
    .eq('decision_id', decision.id);

  // Update decision status
  const { error: updateError } = await supabase
    .from('decisions')
    .update({
      is_active: false,
      closed_at: closedAt,
      total_votes: voteCount || 0
    })
    .eq('id', decision.id)
    .eq('is_active', true); // Ensure it hasn't been closed already

  if (updateError) {
    throw new Error(`Failed to update decision: ${updateError.message}`);
  }

  // Update option vote counts (if needed)
  const { data: votes } = await supabase
    .from('votes')
    .select('option_id')
    .eq('decision_id', decision.id);

  if (votes && votes.length > 0) {
    // Count votes per option
    const voteCounts = votes.reduce((acc: Record<string, number>, vote) => {
      acc[vote.option_id] = (acc[vote.option_id] || 0) + 1;
      return acc;
    }, {});

    // Update each option's vote count
    for (const [optionId, count] of Object.entries(voteCounts)) {
      await supabase
        .from('options')
        .update({ vote_count: count })
        .eq('id', optionId);
    }
  }

  // Invalidate cache
  if (process.env.UPSTASH_REDIS_URL) {
    const { invalidateDecisionCache } = await import('@/lib/cache');
    await invalidateDecisionCache(decision.id);
  }
}

/**
 * Send notifications to decision owners about expiry
 */
async function notifyOwnersAboutExpiry(
  supabase: any,
  decisionIds: string[]
): Promise<void> {
  // Get decision details with owner info
  const { data: decisions } = await supabase
    .from('decisions')
    .select(`
      id,
      title,
      user_id,
      total_votes,
      profiles!decisions_user_id_fkey (
        id,
        username
      )
    `)
    .in('id', decisionIds);

  if (!decisions || decisions.length === 0) return;

  // Get push tokens for owners
  const ownerIds = decisions.map(d => d.user_id);
  const { data: pushTokens } = await supabase
    .from('push_tokens')
    .select('user_id, token, platform')
    .in('user_id', ownerIds);

  if (!pushTokens || pushTokens.length === 0) return;

  // Map tokens to decisions
  const notifications = decisions.map(decision => {
    const token = pushTokens.find(pt => pt.user_id === decision.user_id);
    if (!token) return null;

    return {
      token: token.token,
      platform: token.platform,
      title: 'Decision Closed',
      body: `Your decision "${decision.title}" has ended with ${decision.total_votes} votes. Check the results!`,
      data: {
        type: 'decision_expired',
        decision_id: decision.id
      }
    };
  }).filter(Boolean);

  if (notifications.length > 0) {
    const { sendBatchNotifications } = await import('@/lib/notifications');
    await sendBatchNotifications(notifications as any);
  }
}
```

### Vercel Cron Configuration: `/apps/backend/vercel.json`

```json
{
  "crons": [
    {
      "path": "/api/cron/expire-decisions",
      "schedule": "* * * * *"
    }
  ],
  "functions": {
    "api/cron/expire-decisions.ts": {
      "maxDuration": 60
    }
  }
}
```

### Database Tables for Logging: `/supabase/migrations/005_cron_logs.sql`

```sql
-- Cron job execution logs
CREATE TABLE cron_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_name TEXT NOT NULL,
  executed_at TIMESTAMP NOT NULL,
  decisions_processed INTEGER DEFAULT 0,
  decisions_closed INTEGER DEFAULT 0,
  errors INTEGER DEFAULT 0,
  duration_ms INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Index for querying recent logs
CREATE INDEX idx_cron_logs_job ON cron_logs(job_name, executed_at DESC);

-- Cleanup old logs after 7 days
CREATE OR REPLACE FUNCTION cleanup_old_cron_logs()
RETURNS void AS $$
BEGIN
  DELETE FROM cron_logs
  WHERE created_at < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql;

-- Database function for atomic decision closure
CREATE OR REPLACE FUNCTION close_expired_decisions()
RETURNS TABLE (
  closed_count INTEGER,
  error_count INTEGER
) AS $$
DECLARE
  v_closed_count INTEGER := 0;
  v_error_count INTEGER := 0;
BEGIN
  -- Close all expired decisions atomically
  WITH expired AS (
    UPDATE decisions
    SET 
      is_active = false,
      closed_at = NOW()
    WHERE 
      is_active = true 
      AND expires_at <= NOW()
    RETURNING id
  )
  SELECT COUNT(*) INTO v_closed_count FROM expired;

  RETURN QUERY SELECT v_closed_count, v_error_count;
END;
$$ LANGUAGE plpgsql;
```

### Alternative: Supabase Edge Function (if not using Vercel)

```typescript
// supabase/functions/expire-decisions/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  // Call the database function
  const { data, error } = await supabase.rpc('close_expired_decisions');

  if (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({ 
      message: 'Decisions expired successfully',
      closed: data.closed_count 
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
```

## Monitoring & Alerts

```typescript
// /apps/backend/lib/monitoring.ts
export async function checkCronHealth() {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  // Check if cron has run recently
  const { data: lastRun } = await supabase
    .from('cron_logs')
    .select('executed_at, errors')
    .eq('job_name', 'expire_decisions')
    .order('executed_at', { ascending: false })
    .limit(1)
    .single();

  if (!lastRun) {
    await sendAlert('Cron job has never run');
    return false;
  }

  const timeSinceLastRun = Date.now() - new Date(lastRun.executed_at).getTime();
  
  // Alert if hasn't run in 5 minutes
  if (timeSinceLastRun > 5 * 60 * 1000) {
    await sendAlert(`Cron job hasn't run in ${Math.floor(timeSinceLastRun / 60000)} minutes`);
    return false;
  }

  // Alert if last run had errors
  if (lastRun.errors > 0) {
    await sendAlert(`Cron job had ${lastRun.errors} errors in last run`);
  }

  return true;
}
```

## Testing Checklist

### Functionality:
- [ ] Expired decisions are closed automatically
- [ ] is_active set to false correctly
- [ ] closed_at timestamp set correctly
- [ ] Vote counts calculated accurately
- [ ] Cache invalidated for closed decisions
- [ ] Notifications sent to owners

### Performance:
- [ ] Handles 100+ expired decisions efficiently
- [ ] Completes within 60-second timeout
- [ ] Doesn't block on individual failures
- [ ] Database queries use indexes

### Error Handling:
- [ ] Individual decision failures don't stop batch
- [ ] Network errors handled gracefully
- [ ] Database errors logged properly
- [ ] Unauthorized access prevented

### Edge Cases:
- [ ] Already closed decisions not processed again
- [ ] Decisions expiring during processing handled
- [ ] Empty batch handled correctly
- [ ] Concurrent runs don't conflict

## Manual Testing:

```bash
# Trigger cron job manually (with auth)
curl -X POST http://localhost:3000/api/cron/expire-decisions \
  -H "Authorization: Bearer YOUR_CRON_SECRET"

# Check cron logs
curl -X GET http://localhost:3000/api/admin/cron-logs \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

## Notes
- Vercel cron has 60-second timeout limit
- Consider using Supabase Edge Functions for longer running jobs
- May need to implement distributed locking for horizontal scaling
- Monitor for drift between expiry time and actual closure time
- Consider implementing graceful degradation if notifications fail
- Add metrics for average closure delay