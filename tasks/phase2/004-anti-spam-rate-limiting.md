# Task 004: Implement Anti-Spam Rate Limiting Middleware

## Overview
Implement rate limiting middleware to prevent abuse of the voting system according to the technical plan specifications.

## Acceptance Criteria
- [ ] Implement 10 votes per minute rate limit
- [ ] Implement 100 votes per hour hard limit  
- [ ] Rate limits apply to both votes and skips combined
- [ ] Store rate limit data in Redis or memory cache
- [ ] Return proper HTTP status codes and error messages
- [ ] Include rate limit headers in responses
- [ ] Differentiate between authenticated users (not IP-based)
- [ ] Handle rate limit exceeded gracefully
- [ ] Admin users can be exempted from limits

## Technical Implementation

### Rate Limiting Strategy
```typescript
// Rate limits per user (not IP)
const RATE_LIMITS = {
  VOTES_PER_MINUTE: 10,
  VOTES_PER_HOUR: 100
};

// Headers to include in response
const RATE_LIMIT_HEADERS = {
  'X-RateLimit-Limit-Minute': string,
  'X-RateLimit-Remaining-Minute': string,
  'X-RateLimit-Reset-Minute': string,
  'X-RateLimit-Limit-Hour': string, 
  'X-RateLimit-Remaining-Hour': string,
  'X-RateLimit-Reset-Hour': string
};
```

### Middleware Implementation
```typescript
// Sliding window approach using timestamps
const rateLimiter = async (userId: string, action: 'vote' | 'skip') => {
  const now = Date.now();
  const hourAgo = now - (60 * 60 * 1000);
  const minuteAgo = now - (60 * 1000);
  
  // Get recent actions
  const recentActions = await getRecentActions(userId, hourAgo);
  
  // Check hour limit
  const hourlyCount = recentActions.length;
  if (hourlyCount >= 100) {
    throw new RateLimitError('Hourly vote limit exceeded');
  }
  
  // Check minute limit
  const minutelyCount = recentActions.filter(a => a.timestamp > minuteAgo).length;
  if (minutelyCount >= 10) {
    throw new RateLimitError('Per-minute vote limit exceeded');
  }
  
  // Record action
  await recordAction(userId, action, now);
  
  return {
    remaining: {
      minute: 10 - minutelyCount - 1,
      hour: 100 - hourlyCount - 1
    }
  };
};
```

### Storage Options
**Option A: In-memory (simpler for MVP)**
- Use Map with user ID as key
- Store array of timestamps
- Clean up old entries periodically

**Option B: Redis (production ready)**
- Use sorted sets with timestamps as scores
- Leverage Redis expiration for cleanup
- Better for multi-instance deployments

### Error Responses
```typescript
// Rate limit exceeded response
{
  error: 'RATE_LIMIT_EXCEEDED',
  message: 'Too many votes. Please wait before voting again.',
  retry_after_seconds: number,
  limits: {
    per_minute: { limit: 10, remaining: 0, reset_at: timestamp },
    per_hour: { limit: 100, remaining: number, reset_at: timestamp }
  }
}
```

## Files to Create/Modify
- `apps/backend/middleware/rateLimiter.ts` - Rate limiting middleware
- `apps/backend/lib/cache.ts` - In-memory cache for rate limiting
- `apps/backend/api/votes/index.ts` - Apply middleware to vote routes
- `apps/backend/api/decisions/index.ts` - Apply to decision routes if needed
- `packages/shared/types/api.ts` - Add rate limit error types
- `packages/shared/constants/index.ts` - Add rate limit constants

## Dependencies
- Task 002 (votes endpoint)
- Task 003 (skip endpoint)

## Testing Considerations
- Test minute rate limit enforcement
- Test hour rate limit enforcement  
- Test rate limit reset timing
- Test headers in responses
- Test error message clarity
- Test with concurrent requests
- Load testing with multiple users

## Configuration
```typescript
// Environment variables
RATE_LIMIT_VOTES_PER_MINUTE=10
RATE_LIMIT_VOTES_PER_HOUR=100
RATE_LIMIT_STORAGE=memory // or 'redis'
REDIS_URL=redis://localhost:6379 // if using Redis
```

## Monitoring & Observability
- Log rate limit violations
- Track rate limit hit rates
- Monitor for unusual patterns
- Dashboard for admin visibility

## Future Enhancements
- Premium users get higher limits
- Dynamic rate limiting based on user behavior
- Temporary rate limit increases for good users
- Geographic or time-based adjustments

## Estimated Effort
**1 day**

## Definition of Done
- Rate limiting works correctly for all limits
- Proper error messages and HTTP status codes
- Rate limit headers included in responses  
- Memory usage stays reasonable
- Performance impact is minimal
- Manual testing with burst requests passes
- Ready for production deployment