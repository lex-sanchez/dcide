# Ticket: Rate Limiting Middleware

**ID:** 309  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** High  
**Dependencies:** None  
**Estimated Effort:** 2-3 hours  

## Description
Implement comprehensive rate limiting middleware to prevent abuse and ensure fair usage across all API endpoints. This includes decision creation limits, voting limits, and general API call restrictions.

## Acceptance Criteria
- [ ] Implements multiple rate limiting strategies (sliding window, fixed window)
- [ ] Different limits for different endpoints
- [ ] User-based and IP-based limiting
- [ ] Redis-backed for distributed systems
- [ ] Graceful degradation if Redis unavailable
- [ ] Clear error messages with retry-after headers
- [ ] Bypass for premium users (future)
- [ ] Rate limit headers in all responses
- [ ] Dashboard for monitoring rate limit violations

## Technical Implementation

### Core Rate Limiter: `/apps/backend/lib/rateLimiter/index.ts`

```typescript
import { Redis } from '@upstash/redis';
import { NextApiRequest, NextApiResponse } from 'next';
import crypto from 'crypto';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_URL!,
  token: process.env.UPSTASH_REDIS_TOKEN!,
});

export interface RateLimitConfig {
  windowMs: number;          // Time window in milliseconds
  max: number;               // Max requests in window
  keyGenerator?: (req: NextApiRequest) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  message?: string;
  standardHeaders?: boolean;
  legacyHeaders?: boolean;
  handler?: (req: NextApiRequest, res: NextApiResponse) => void;
}

export class RateLimiter {
  private config: RateLimitConfig;
  private prefix: string;

  constructor(prefix: string, config: RateLimitConfig) {
    this.prefix = prefix;
    this.config = {
      standardHeaders: true,
      legacyHeaders: false,
      skipSuccessfulRequests: false,
      skipFailedRequests: false,
      keyGenerator: this.defaultKeyGenerator,
      message: 'Too many requests, please try again later.',
      ...config
    };
  }

  /**
   * Middleware function for rate limiting
   */
  middleware() {
    return async (req: NextApiRequest, res: NextApiResponse, next: () => void) => {
      const key = this.config.keyGenerator!(req);
      const identifier = `${this.prefix}:${key}`;
      
      try {
        const result = await this.checkLimit(identifier);
        
        // Set rate limit headers
        if (this.config.standardHeaders) {
          res.setHeader('RateLimit-Limit', this.config.max.toString());
          res.setHeader('RateLimit-Remaining', result.remaining.toString());
          res.setHeader('RateLimit-Reset', new Date(result.resetTime).toISOString());
        }

        if (this.config.legacyHeaders) {
          res.setHeader('X-RateLimit-Limit', this.config.max.toString());
          res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
          res.setHeader('X-RateLimit-Reset', result.resetTime.toString());
        }

        if (!result.allowed) {
          res.setHeader('Retry-After', Math.ceil((result.resetTime - Date.now()) / 1000).toString());
          
          if (this.config.handler) {
            this.config.handler(req, res);
          } else {
            res.status(429).json({
              error: 'Too Many Requests',
              message: this.config.message,
              retryAfter: result.resetTime
            });
          }
          return;
        }

        next();
      } catch (error) {
        console.error('Rate limiter error:', error);
        // Fail open if Redis is unavailable
        next();
      }
    };
  }

  /**
   * Check if request is within rate limit
   */
  private async checkLimit(identifier: string): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }> {
    const now = Date.now();
    const window = Math.floor(now / this.config.windowMs);
    const key = `${identifier}:${window}`;
    const resetTime = (window + 1) * this.config.windowMs;

    try {
      // Use Redis pipeline for atomic operations
      const pipeline = redis.pipeline();
      pipeline.incr(key);
      pipeline.expire(key, Math.ceil(this.config.windowMs / 1000));
      
      const results = await pipeline.exec();
      const count = results[0] as number;
      
      const allowed = count <= this.config.max;
      const remaining = Math.max(0, this.config.max - count);

      // Log violations
      if (!allowed) {
        await this.logViolation(identifier, count);
      }

      return { allowed, remaining, resetTime };
    } catch (error) {
      // Fallback to in-memory rate limiting
      return this.fallbackRateLimit(identifier);
    }
  }

  /**
   * Fallback in-memory rate limiting
   */
  private memoryStore = new Map<string, { count: number; resetTime: number }>();
  
  private fallbackRateLimit(identifier: string): {
    allowed: boolean;
    remaining: number;
    resetTime: number;
  } {
    const now = Date.now();
    const window = Math.floor(now / this.config.windowMs);
    const resetTime = (window + 1) * this.config.windowMs;
    const key = `${identifier}:${window}`;

    // Clean old entries
    for (const [k, v] of this.memoryStore.entries()) {
      if (v.resetTime < now) {
        this.memoryStore.delete(k);
      }
    }

    const entry = this.memoryStore.get(key) || { count: 0, resetTime };
    entry.count++;
    this.memoryStore.set(key, entry);

    const allowed = entry.count <= this.config.max;
    const remaining = Math.max(0, this.config.max - entry.count);

    return { allowed, remaining, resetTime };
  }

  /**
   * Default key generator using user ID or IP
   */
  private defaultKeyGenerator(req: NextApiRequest): string {
    // Try to get user ID from auth
    const userId = (req as any).user?.id;
    if (userId) {
      return `user:${userId}`;
    }

    // Fallback to IP address
    const ip = req.headers['x-forwarded-for'] || 
                req.headers['x-real-ip'] || 
                req.socket.remoteAddress || 
                'unknown';
    
    return `ip:${crypto.createHash('sha256').update(String(ip)).digest('hex').substring(0, 16)}`;
  }

  /**
   * Log rate limit violations for monitoring
   */
  private async logViolation(identifier: string, attemptCount: number) {
    try {
      await redis.zadd(
        `${this.prefix}:violations`,
        Date.now(),
        `${identifier}:${attemptCount}`
      );
      
      // Keep only last 1000 violations
      await redis.zremrangebyrank(`${this.prefix}:violations`, 0, -1001);
    } catch (error) {
      console.error('Failed to log rate limit violation:', error);
    }
  }
}

/**
 * Sliding window rate limiter for more accurate limiting
 */
export class SlidingWindowRateLimiter extends RateLimiter {
  async checkLimit(identifier: string): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }> {
    const now = Date.now();
    const windowStart = now - this.config.windowMs;
    
    try {
      // Remove old entries
      await redis.zremrangebyscore(identifier, '-inf', windowStart);
      
      // Count current window entries
      const count = await redis.zcard(identifier);
      
      if (count < this.config.max) {
        // Add current request
        await redis.zadd(identifier, now, `${now}:${crypto.randomBytes(4).toString('hex')}`);
        await redis.expire(identifier, Math.ceil(this.config.windowMs / 1000));
        
        return {
          allowed: true,
          remaining: this.config.max - count - 1,
          resetTime: now + this.config.windowMs
        };
      }
      
      // Get oldest entry to determine reset time
      const oldest = await redis.zrange(identifier, 0, 0, { withScores: true });
      const resetTime = oldest[0] ? Number(oldest[0].score) + this.config.windowMs : now + this.config.windowMs;
      
      return {
        allowed: false,
        remaining: 0,
        resetTime
      };
    } catch (error) {
      return super.fallbackRateLimit(identifier);
    }
  }
}
```

### Endpoint-Specific Rate Limiters: `/apps/backend/lib/rateLimiter/limits.ts`

```typescript
import { RateLimiter, SlidingWindowRateLimiter } from './index';

// Decision creation: 10 per day per user
export const decisionCreationLimiter = new RateLimiter('decision:create', {
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 10,
  message: 'You can only create 10 decisions per day. Please try again tomorrow.'
});

// Voting: 10 per minute (anti-spam cooldown)
export const votingLimiter = new SlidingWindowRateLimiter('vote', {
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: 'Voting cooldown active. Take a 15-second break!'
});

// Voting: 100 per hour (hard limit)
export const votingHourlyLimiter = new RateLimiter('vote:hourly', {
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 100,
  message: 'You\'ve reached the hourly voting limit. Come back later!'
});

// General API: 100 requests per minute
export const generalApiLimiter = new RateLimiter('api:general', {
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  message: 'Too many API requests. Please slow down.'
});

// Auth endpoints: 5 attempts per 15 minutes
export const authLimiter = new RateLimiter('auth', {
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: 'Too many authentication attempts. Please try again later.',
  skipSuccessfulRequests: true // Only count failed attempts
});

// Password reset: 3 per hour
export const passwordResetLimiter = new RateLimiter('password:reset', {
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  message: 'Too many password reset requests. Please check your email or try again later.'
});

// Premium user limits (higher limits)
export const premiumDecisionLimiter = new RateLimiter('premium:decision', {
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 50, // 5x regular limit
  message: 'Premium decision limit reached for today.'
});

export const premiumVotingLimiter = new SlidingWindowRateLimiter('premium:vote', {
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 3x regular limit
  message: 'Premium voting cooldown active.'
});
```

### Middleware Integration: `/apps/backend/middleware/rateLimitMiddleware.ts`

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import {
  generalApiLimiter,
  decisionCreationLimiter,
  votingLimiter,
  votingHourlyLimiter,
  authLimiter,
  premiumDecisionLimiter,
  premiumVotingLimiter
} from '@/lib/rateLimiter/limits';

export function withRateLimit(
  handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void>,
  limiterType?: 'decision' | 'vote' | 'auth' | 'general'
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    // Apply general rate limit first
    const generalMiddleware = generalApiLimiter.middleware();
    
    await new Promise<void>((resolve, reject) => {
      generalMiddleware(req, res, () => resolve());
    });

    // Apply specific rate limits based on type
    if (limiterType) {
      const user = (req as any).user;
      const isPremium = user?.is_premium || false;

      let specificLimiter;
      switch (limiterType) {
        case 'decision':
          specificLimiter = isPremium ? premiumDecisionLimiter : decisionCreationLimiter;
          break;
        case 'vote':
          // Apply both per-minute and per-hour limits
          const minuteLimiter = isPremium ? premiumVotingLimiter : votingLimiter;
          await new Promise<void>((resolve) => {
            minuteLimiter.middleware()(req, res, () => resolve());
          });
          
          if (!isPremium) {
            specificLimiter = votingHourlyLimiter;
          }
          break;
        case 'auth':
          specificLimiter = authLimiter;
          break;
      }

      if (specificLimiter) {
        await new Promise<void>((resolve) => {
          specificLimiter.middleware()(req, res, () => resolve());
        });
      }
    }

    // If we got here, rate limits passed
    return handler(req, res);
  };
}
```

### Monitoring Dashboard: `/apps/backend/api/admin/rate-limits.ts`

```typescript
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Admin auth check
  if (!isAdmin(req)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_URL!,
    token: process.env.UPSTASH_REDIS_TOKEN!,
  });

  // Get recent violations
  const violations = await redis.zrange(
    'decision:create:violations',
    -100,
    -1,
    { withScores: true }
  );

  // Parse and format violations
  const formattedViolations = violations.map(v => {
    const [identifier, count] = v.member.split(':');
    return {
      identifier,
      attemptCount: parseInt(count),
      timestamp: new Date(v.score).toISOString()
    };
  });

  // Get current rate limit statuses for top users
  const topUsers = await redis.zrevrange(
    'user:activity',
    0,
    19,
    { withScores: true }
  );

  return res.status(200).json({
    violations: formattedViolations,
    topUsers,
    limits: {
      decision_creation: '10/day',
      voting_spam: '10/minute',
      voting_hourly: '100/hour',
      general_api: '100/minute',
      auth_attempts: '5/15min'
    }
  });
}
```

## Testing Checklist

### Functionality:
- [ ] Rate limits enforced correctly
- [ ] Different limits for different endpoints
- [ ] Headers set correctly in responses
- [ ] Retry-After header accurate
- [ ] Premium users get higher limits
- [ ] Sliding window works correctly

### Error Handling:
- [ ] Redis failure falls back gracefully
- [ ] Clear error messages returned
- [ ] 429 status code returned correctly
- [ ] Violations logged properly

### Performance:
- [ ] Minimal latency added to requests
- [ ] Memory fallback doesn't leak memory
- [ ] Redis operations are atomic

## Testing Commands:

```bash
# Test decision creation limit
for i in {1..12}; do
  curl -X POST http://localhost:3000/api/decisions \
    -H "Authorization: Bearer TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"title":"Test","options":["A","B"],"timeLimit":"1h"}'
done

# Test voting rate limit
for i in {1..15}; do
  curl -X POST http://localhost:3000/api/votes \
    -H "Authorization: Bearer TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"decisionId":"test","optionId":"test"}'
  sleep 0.5
done

# Check rate limit headers
curl -I http://localhost:3000/api/decisions/mine \
  -H "Authorization: Bearer TOKEN"
```

## Notes
- Consider implementing distributed rate limiting for multi-server deployments
- May need to implement IP-based rate limiting for unauthenticated endpoints
- Premium limits should be configurable via environment variables
- Consider implementing progressive delays instead of hard blocks
- Monitor for patterns that might indicate bot activity
- Rate limit data can be used for usage analytics