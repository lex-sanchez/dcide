# Ticket: Content Moderation Service

**ID:** 307  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** Critical  
**Dependencies:** None  
**Estimated Effort:** 3-4 hours  

## Description
Implement a content moderation service that integrates with OpenAI's Moderation API to screen all user-generated text for inappropriate content. This service will be used across all text inputs including decision titles, descriptions, and options.

## Acceptance Criteria
- [ ] Integrates with OpenAI Moderation API
- [ ] Screens text for all categories of inappropriate content
- [ ] Implements fallback profanity filter for API failures
- [ ] Caches moderation results to reduce API calls
- [ ] Handles rate limiting and retries gracefully
- [ ] Provides detailed moderation feedback for debugging
- [ ] Supports batch moderation for multiple texts
- [ ] Response time < 500ms for typical content
- [ ] Logs all moderation actions for review

## Technical Implementation

### Core Moderation Service: `/apps/backend/lib/moderation/index.ts`

```typescript
import OpenAI from 'openai';
import { Redis } from '@upstash/redis';
import crypto from 'crypto';
import { profanityFilter } from './profanityFilter';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_URL!,
  token: process.env.UPSTASH_REDIS_TOKEN!,
});

export interface ModerationResult {
  flagged: boolean;
  categories: {
    sexual: boolean;
    hate: boolean;
    harassment: boolean;
    'self-harm': boolean;
    'sexual/minors': boolean;
    'hate/threatening': boolean;
    'violence/graphic': boolean;
    'self-harm/intent': boolean;
    'self-harm/instructions': boolean;
    'harassment/threatening': boolean;
    violence: boolean;
  };
  scores: Record<string, number>;
  reason?: string;
  cached?: boolean;
}

export class ModerationService {
  private static instance: ModerationService;
  private requestQueue: Array<() => Promise<any>> = [];
  private processing = false;
  private rateLimitDelay = 0;

  private constructor() {}

  static getInstance(): ModerationService {
    if (!ModerationService.instance) {
      ModerationService.instance = new ModerationService();
    }
    return ModerationService.instance;
  }

  /**
   * Moderate a single text input
   */
  async moderateContent(text: string): Promise<ModerationResult> {
    if (!text || text.trim().length === 0) {
      return this.createSafeResult();
    }

    // Check cache first
    const cacheKey = this.getCacheKey(text);
    const cached = await this.getCachedResult(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    try {
      // Try OpenAI moderation first
      const result = await this.callOpenAIModeration(text);
      
      // Cache the result
      await this.cacheResult(cacheKey, result);
      
      // Log if flagged
      if (result.flagged) {
        await this.logModeration(text, result);
      }

      return result;
    } catch (error) {
      console.error('OpenAI moderation failed:', error);
      
      // Fallback to local profanity filter
      return this.fallbackModeration(text);
    }
  }

  /**
   * Moderate multiple texts in batch
   */
  async moderateBatch(texts: string[]): Promise<ModerationResult[]> {
    // Check cache for all texts
    const cacheKeys = texts.map(text => this.getCacheKey(text));
    const cachedResults = await Promise.all(
      cacheKeys.map(key => this.getCachedResult(key))
    );

    const uncachedTexts: string[] = [];
    const uncachedIndices: number[] = [];
    
    texts.forEach((text, index) => {
      if (!cachedResults[index]) {
        uncachedTexts.push(text);
        uncachedIndices.push(index);
      }
    });

    // If all are cached, return immediately
    if (uncachedTexts.length === 0) {
      return cachedResults.map(r => ({ ...r!, cached: true }));
    }

    try {
      // Batch API call for uncached texts
      const response = await this.rateLimitedRequest(() =>
        openai.moderations.create({
          input: uncachedTexts,
        })
      );

      // Process and cache new results
      const newResults = await Promise.all(
        response.results.map(async (result, idx) => {
          const moderationResult = this.mapOpenAIResult(result);
          const cacheKey = this.getCacheKey(uncachedTexts[idx]);
          await this.cacheResult(cacheKey, moderationResult);
          
          if (moderationResult.flagged) {
            await this.logModeration(uncachedTexts[idx], moderationResult);
          }
          
          return moderationResult;
        })
      );

      // Merge cached and new results
      const finalResults: ModerationResult[] = [...cachedResults] as ModerationResult[];
      uncachedIndices.forEach((originalIndex, newIndex) => {
        finalResults[originalIndex] = newResults[newIndex];
      });

      return finalResults;
    } catch (error) {
      console.error('Batch moderation failed:', error);
      
      // Fallback for all uncached texts
      return texts.map((text, index) => 
        cachedResults[index] || this.fallbackModeration(text)
      );
    }
  }

  /**
   * Call OpenAI moderation with rate limiting
   */
  private async callOpenAIModeration(text: string): Promise<ModerationResult> {
    const response = await this.rateLimitedRequest(() =>
      openai.moderations.create({
        input: text,
      })
    );

    return this.mapOpenAIResult(response.results[0]);
  }

  /**
   * Map OpenAI response to our format
   */
  private mapOpenAIResult(result: any): ModerationResult {
    const flaggedCategories = Object.entries(result.categories)
      .filter(([_, flagged]) => flagged)
      .map(([category]) => category);

    return {
      flagged: result.flagged,
      categories: result.categories,
      scores: result.category_scores,
      reason: flaggedCategories.length > 0 
        ? `Content flagged for: ${flaggedCategories.join(', ')}`
        : undefined
    };
  }

  /**
   * Fallback moderation using local profanity filter
   */
  private fallbackModeration(text: string): ModerationResult {
    const hasProfanity = profanityFilter.check(text);
    
    return {
      flagged: hasProfanity,
      categories: {
        sexual: false,
        hate: hasProfanity,
        harassment: hasProfanity,
        'self-harm': false,
        'sexual/minors': false,
        'hate/threatening': false,
        'violence/graphic': false,
        'self-harm/intent': false,
        'self-harm/instructions': false,
        'harassment/threatening': false,
        violence: false,
      },
      scores: {},
      reason: hasProfanity ? 'Content contains profanity (fallback filter)' : undefined
    };
  }

  /**
   * Rate-limited request wrapper
   */
  private async rateLimitedRequest<T>(
    fn: () => Promise<T>
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const execute = async () => {
        try {
          if (this.rateLimitDelay > 0) {
            await new Promise(r => setTimeout(r, this.rateLimitDelay));
          }
          
          const result = await fn();
          this.rateLimitDelay = Math.max(0, this.rateLimitDelay - 100);
          resolve(result);
        } catch (error: any) {
          if (error?.status === 429) {
            // Rate limited, increase delay
            this.rateLimitDelay = Math.min(5000, this.rateLimitDelay + 1000);
            setTimeout(() => execute(), this.rateLimitDelay);
          } else {
            reject(error);
          }
        }
      };

      execute();
    });
  }

  /**
   * Generate cache key for text
   */
  private getCacheKey(text: string): string {
    const hash = crypto
      .createHash('sha256')
      .update(text.toLowerCase().trim())
      .digest('hex');
    return `moderation:${hash}`;
  }

  /**
   * Get cached moderation result
   */
  private async getCachedResult(key: string): Promise<ModerationResult | null> {
    try {
      const cached = await redis.get(key);
      return cached ? JSON.parse(cached as string) : null;
    } catch {
      return null;
    }
  }

  /**
   * Cache moderation result
   */
  private async cacheResult(key: string, result: ModerationResult): Promise<void> {
    try {
      // Cache for 24 hours
      await redis.setex(key, 86400, JSON.stringify(result));
    } catch (error) {
      console.error('Cache write failed:', error);
    }
  }

  /**
   * Log flagged content for review
   */
  private async logModeration(text: string, result: ModerationResult): Promise<void> {
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    await supabase
      .from('moderation_logs')
      .insert({
        content: text.substring(0, 500), // Truncate for storage
        flagged: true,
        categories: result.categories,
        scores: result.scores,
        reason: result.reason,
        created_at: new Date().toISOString()
      });
  }

  /**
   * Create a safe (non-flagged) result
   */
  private createSafeResult(): ModerationResult {
    return {
      flagged: false,
      categories: {
        sexual: false,
        hate: false,
        harassment: false,
        'self-harm': false,
        'sexual/minors': false,
        'hate/threatening': false,
        'violence/graphic': false,
        'self-harm/intent': false,
        'self-harm/instructions': false,
        'harassment/threatening': false,
        violence: false,
      },
      scores: {}
    };
  }
}

// Export singleton instance
export const moderationService = ModerationService.getInstance();

// Export convenience function
export async function moderateContent(text: string): Promise<ModerationResult> {
  return moderationService.moderateContent(text);
}

export async function moderateBatch(texts: string[]): Promise<ModerationResult[]> {
  return moderationService.moderateBatch(texts);
}
```

### Profanity Filter Fallback: `/apps/backend/lib/moderation/profanityFilter.ts`

```typescript
import Filter from 'bad-words';

class ProfanityFilter {
  private filter: Filter;

  constructor() {
    this.filter = new Filter();
    
    // Add custom words if needed
    this.filter.addWords('customword1', 'customword2');
    
    // Remove overly strict words if needed
    this.filter.removeWords('heck', 'darn');
  }

  check(text: string): boolean {
    try {
      return this.filter.isProfane(text);
    } catch {
      return false;
    }
  }

  clean(text: string): string {
    try {
      return this.filter.clean(text);
    } catch {
      return text;
    }
  }
}

export const profanityFilter = new ProfanityFilter();
```

### Database Schema for Logs: `/supabase/migrations/004_moderation_logs.sql`

```sql
-- Moderation logs table for review and analytics
CREATE TABLE moderation_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  content TEXT,
  flagged BOOLEAN NOT NULL,
  categories JSONB,
  scores JSONB,
  reason TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Index for querying flagged content
CREATE INDEX idx_moderation_flagged ON moderation_logs(flagged, created_at DESC);

-- Cleanup old logs after 30 days
CREATE OR REPLACE FUNCTION cleanup_old_moderation_logs()
RETURNS void AS $$
BEGIN
  DELETE FROM moderation_logs
  WHERE created_at < NOW() - INTERVAL '30 days';
END;
$$ LANGUAGE plpgsql;
```

## Testing Checklist

### Functionality:
- [ ] Clean text passes moderation
- [ ] Profane text is flagged
- [ ] Hate speech is detected
- [ ] Violence content is flagged
- [ ] Sexual content is detected
- [ ] Self-harm content is flagged
- [ ] Cache hit returns same result
- [ ] Batch moderation works correctly

### Error Handling:
- [ ] API failure triggers fallback filter
- [ ] Rate limiting handled gracefully
- [ ] Network errors don't crash service
- [ ] Invalid API key handled
- [ ] Empty text handled safely

### Performance:
- [ ] Cached results return < 50ms
- [ ] API calls complete < 500ms
- [ ] Batch processing more efficient than individual
- [ ] Rate limiting doesn't block other requests

## Integration Example:

```typescript
// In decision creation endpoint
import { moderateContent, moderateBatch } from '@/lib/moderation';

// Single text moderation
const titleModeration = await moderateContent(title);
if (titleModeration.flagged) {
  return res.status(400).json({
    error: 'Content moderation failed',
    message: titleModeration.reason
  });
}

// Batch moderation for options
const optionsModeration = await moderateBatch(options);
const flaggedOptions = optionsModeration
  .map((result, index) => result.flagged ? options[index] : null)
  .filter(Boolean);

if (flaggedOptions.length > 0) {
  return res.status(400).json({
    error: 'Some options contain inappropriate content',
    flagged_options: flaggedOptions
  });
}
```

## Notes
- OpenAI moderation is free but has rate limits
- Cache significantly reduces API calls for common phrases
- Consider implementing user trust levels to skip moderation for trusted users
- May want to implement shadow banning for repeat offenders
- Profanity filter library needs regular updates
- Consider implementing custom moderation rules for specific use cases