import { Request, Response, NextFunction } from 'express';
import { rateLimitCache } from '../lib/cache';
import { env } from '../lib/env';
import { AuthenticatedRequest } from './auth';

export interface RateLimitInfo {
  remaining: {
    minute: number;
    hour: number;
  };
  resetTime: {
    minute: number;
    hour: number;
  };
}

export class RateLimitError extends Error {
  public readonly retryAfterSeconds: number;
  public readonly limitInfo: RateLimitInfo;

  constructor(message: string, retryAfterSeconds: number, limitInfo: RateLimitInfo) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
    this.limitInfo = limitInfo;
  }
}

/**
 * Rate limiting middleware for voting actions
 */
export const rateLimitVoting = (action: 'vote' | 'skip') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const { user } = req as AuthenticatedRequest;
      
      if (!user) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required for rate limiting'
        });
        return;
      }

      const limitsPerMinute = parseInt(env.RATE_LIMIT_VOTES_PER_MINUTE);
      const limitsPerHour = parseInt(env.RATE_LIMIT_VOTES_PER_HOUR);

      const rateLimitCheck = rateLimitCache.checkRateLimit(
        user.id, 
        limitsPerMinute, 
        limitsPerHour
      );

      const now = Date.now();
      const minuteRemainingMs = Math.max(0, rateLimitCheck.resetTimeMinute - now);
      const hourRemainingMs = Math.max(0, rateLimitCheck.resetTimeHour - now);
      
      const limitInfo: RateLimitInfo = {
        remaining: {
          minute: Math.max(0, limitsPerMinute - rateLimitCheck.minuteCount),
          hour: Math.max(0, limitsPerHour - rateLimitCheck.hourCount)
        },
        resetTime: {
          minute: rateLimitCheck.resetTimeMinute,
          hour: rateLimitCheck.resetTimeHour
        }
      };

      // Set rate limit headers
      setRateLimitHeaders(res, limitsPerMinute, limitsPerHour, limitInfo);

      if (!rateLimitCheck.allowed) {
        const retryAfterSeconds = Math.ceil(Math.min(minuteRemainingMs, hourRemainingMs) / 1000);
        
        const error = new RateLimitError(
          'Rate limit exceeded. Please wait before trying again.',
          retryAfterSeconds,
          limitInfo
        );

        res.status(429).json({
          error: 'RATE_LIMIT_EXCEEDED',
          message: error.message,
          retry_after_seconds: error.retryAfterSeconds,
          limits: {
            per_minute: {
              limit: limitsPerMinute,
              remaining: limitInfo.remaining.minute,
              reset_at: Math.floor(limitInfo.resetTime.minute / 1000)
            },
            per_hour: {
              limit: limitsPerHour,
              remaining: limitInfo.remaining.hour,
              reset_at: Math.floor(limitInfo.resetTime.hour / 1000)
            }
          }
        });
        return;
      }

      // Record the action
      rateLimitCache.recordAction(user.id, action);
      
      // Update limit info after recording action
      const updatedLimitInfo: RateLimitInfo = {
        remaining: {
          minute: Math.max(0, limitInfo.remaining.minute - 1),
          hour: Math.max(0, limitInfo.remaining.hour - 1)
        },
        resetTime: limitInfo.resetTime
      };

      // Update headers with new remaining counts
      setRateLimitHeaders(res, limitsPerMinute, limitsPerHour, updatedLimitInfo);

      // Attach rate limit info to request for use in route handlers
      (req as any).rateLimitInfo = updatedLimitInfo;

      next();
      
    } catch (error) {
      console.error('Rate limiting error:', error);
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Rate limiting check failed'
      });
    }
  };
};

/**
 * Set standard rate limit headers
 */
function setRateLimitHeaders(
  res: Response, 
  limitsPerMinute: number, 
  limitsPerHour: number, 
  limitInfo: RateLimitInfo
): void {
  // Per-minute headers
  res.setHeader('X-RateLimit-Limit-Minute', limitsPerMinute.toString());
  res.setHeader('X-RateLimit-Remaining-Minute', limitInfo.remaining.minute.toString());
  res.setHeader('X-RateLimit-Reset-Minute', Math.floor(limitInfo.resetTime.minute / 1000).toString());
  
  // Per-hour headers
  res.setHeader('X-RateLimit-Limit-Hour', limitsPerHour.toString());
  res.setHeader('X-RateLimit-Remaining-Hour', limitInfo.remaining.hour.toString());
  res.setHeader('X-RateLimit-Reset-Hour', Math.floor(limitInfo.resetTime.hour / 1000).toString());
}

/**
 * Rate limiting middleware for decision creation
 * Limits the rate at which users can create decisions (not active decision count)
 */
export const rateLimitDecisionCreation = () => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const { user } = req as AuthenticatedRequest;
      
      if (!user) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required for rate limiting'
        });
        return;
      }

      // Decision creation limits (can be adjusted)
      const limitsPerMinute = 2; // 2 decisions per minute
      const limitsPerHour = 10;  // 10 decisions per hour

      const rateLimitCheck = rateLimitCache.checkRateLimit(
        `decision_creation:${user.id}`, 
        limitsPerMinute, 
        limitsPerHour
      );

      const now = Date.now();
      const minuteRemainingMs = Math.max(0, rateLimitCheck.resetTimeMinute - now);
      const hourRemainingMs = Math.max(0, rateLimitCheck.resetTimeHour - now);
      
      const limitInfo: RateLimitInfo = {
        remaining: {
          minute: Math.max(0, limitsPerMinute - rateLimitCheck.minuteCount),
          hour: Math.max(0, limitsPerHour - rateLimitCheck.hourCount)
        },
        resetTime: {
          minute: rateLimitCheck.resetTimeMinute,
          hour: rateLimitCheck.resetTimeHour
        }
      };

      // Set rate limit headers
      setRateLimitHeaders(res, limitsPerMinute, limitsPerHour, limitInfo);

      if (!rateLimitCheck.allowed) {
        const retryAfterSeconds = Math.ceil(Math.min(minuteRemainingMs, hourRemainingMs) / 1000);
        
        res.status(429).json({
          error: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many decisions created. Please wait before creating another decision.',
          retry_after_seconds: retryAfterSeconds,
          limits: {
            per_minute: {
              limit: limitsPerMinute,
              remaining: limitInfo.remaining.minute,
              reset_at: Math.floor(limitInfo.resetTime.minute / 1000)
            },
            per_hour: {
              limit: limitsPerHour,
              remaining: limitInfo.remaining.hour,
              reset_at: Math.floor(limitInfo.resetTime.hour / 1000)
            }
          }
        });
        return;
      }

      // Record the action
      rateLimitCache.recordAction(`decision_creation:${user.id}`, 'create');
      
      // Update limit info after recording action
      const updatedLimitInfo: RateLimitInfo = {
        remaining: {
          minute: Math.max(0, limitInfo.remaining.minute - 1),
          hour: Math.max(0, limitInfo.remaining.hour - 1)
        },
        resetTime: limitInfo.resetTime
      };

      // Update headers with new remaining counts
      setRateLimitHeaders(res, limitsPerMinute, limitsPerHour, updatedLimitInfo);

      // Attach rate limit info to request for use in route handlers
      (req as any).rateLimitInfo = updatedLimitInfo;

      next();
      
    } catch (error) {
      console.error('Decision creation rate limiting error:', error);
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Rate limiting check failed'
      });
    }
  };
};

/**
 * Get current rate limit status for a user (utility function)
 */
export function getRateLimitStatus(userId: string): RateLimitInfo {
  const limitsPerMinute = parseInt(env.RATE_LIMIT_VOTES_PER_MINUTE);
  const limitsPerHour = parseInt(env.RATE_LIMIT_VOTES_PER_HOUR);
  
  const rateLimitCheck = rateLimitCache.checkRateLimit(
    userId, 
    limitsPerMinute, 
    limitsPerHour
  );

  return {
    remaining: {
      minute: Math.max(0, limitsPerMinute - rateLimitCheck.minuteCount),
      hour: Math.max(0, limitsPerHour - rateLimitCheck.hourCount)
    },
    resetTime: {
      minute: rateLimitCheck.resetTimeMinute,
      hour: rateLimitCheck.resetTimeHour
    }
  };
}