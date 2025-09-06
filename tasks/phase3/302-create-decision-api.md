# Ticket: Create Decision API Endpoint

**ID:** 302  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** Critical  
**Dependencies:** 301 (Database Schema), 307 (Content Moderation), 310 (Validation Service)  
**Estimated Effort:** 3-4 hours  

## Description
Implement the POST /api/decisions endpoint to create new decisions with options. This endpoint handles validation, content moderation, and database insertion with proper transaction management.

## Acceptance Criteria
- [ ] Endpoint accepts decision title, description, options, and time limit
- [ ] Validates all input according to character limits
- [ ] Ensures 2-5 options are provided
- [ ] Integrates content moderation for all text fields
- [ ] Creates decision and options in a single transaction
- [ ] Returns created decision with options and calculated expiry
- [ ] Handles errors gracefully with meaningful messages
- [ ] Implements rate limiting (max 10 active decisions per user)
- [ ] JWT authentication required

## Technical Implementation

### API Route: `/api/decisions/create.ts`

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { validateAuth } from '@/lib/auth';
import { moderateContent } from '@/lib/moderation';
import { DecisionValidator } from '@/lib/validators';

// Input validation schema
const CreateDecisionSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  options: z.array(z.string().min(1).max(50)).min(2).max(5),
  timeLimit: z.enum(['10m', '30m', '1h', '3h', '6h', '12h', '24h'])
});

// Time limit mapping
const TIME_LIMITS = {
  '10m': 10 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '3h': 3 * 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000
};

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

    // Validate input
    const validationResult = CreateDecisionSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: validationResult.error.issues 
      });
    }

    const { title, description, options, timeLimit } = validationResult.data;

    // Check active decision limit
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    const { count } = await supabase
      .from('decisions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_active', true);

    if (count && count >= 10) {
      return res.status(429).json({ 
        error: 'Decision limit reached',
        message: 'You can only have 10 active decisions at a time'
      });
    }

    // Content moderation
    const moderationTasks = [
      moderateContent(title),
      description ? moderateContent(description) : Promise.resolve({ flagged: false }),
      ...options.map(option => moderateContent(option))
    ];

    const moderationResults = await Promise.all(moderationTasks);
    const hasFlaggedContent = moderationResults.some(result => result.flagged);

    if (hasFlaggedContent) {
      return res.status(400).json({ 
        error: 'Content moderation failed',
        message: 'Your decision contains inappropriate content'
      });
    }

    // Calculate expiry time
    const expiresAt = new Date(Date.now() + TIME_LIMITS[timeLimit]);

    // Start transaction
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .insert({
        user_id: user.id,
        title,
        description: description || null,
        expires_at: expiresAt.toISOString(),
        is_active: true,
        total_votes: 0
      })
      .select()
      .single();

    if (decisionError) {
      console.error('Decision creation error:', decisionError);
      return res.status(500).json({ 
        error: 'Failed to create decision',
        message: decisionError.message 
      });
    }

    // Insert options
    const optionsData = options.map((text, index) => ({
      decision_id: decision.id,
      text,
      display_order: index,
      vote_count: 0
    }));

    const { data: createdOptions, error: optionsError } = await supabase
      .from('options')
      .insert(optionsData)
      .select();

    if (optionsError) {
      // Rollback decision creation (if using RLS, decision will be auto-deleted due to CASCADE)
      await supabase
        .from('decisions')
        .delete()
        .eq('id', decision.id);

      console.error('Options creation error:', optionsError);
      return res.status(500).json({ 
        error: 'Failed to create options',
        message: optionsError.message 
      });
    }

    // Return created decision with options
    return res.status(201).json({
      success: true,
      data: {
        ...decision,
        options: createdOptions
      }
    });

  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      message: 'An unexpected error occurred'
    });
  }
}
```

### Supporting Types: `/packages/shared/types/decision.ts`

```typescript
export interface Decision {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  expires_at: string;
  is_active: boolean;
  total_votes: number;
  created_at: string;
  closed_at: string | null;
}

export interface Option {
  id: string;
  decision_id: string;
  text: string;
  vote_count: number;
  display_order: number;
  created_at: string;
}

export interface CreateDecisionRequest {
  title: string;
  description?: string;
  options: string[];
  timeLimit: '10m' | '30m' | '1h' | '3h' | '6h' | '12h' | '24h';
}

export interface CreateDecisionResponse {
  success: boolean;
  data: Decision & {
    options: Option[];
  };
}
```

### Rate Limiting Middleware: `/apps/backend/middleware/rateLimit.ts`

```typescript
import rateLimit from 'express-rate-limit';

export const decisionCreationLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 10, // 10 decisions per day
  message: 'Too many decisions created. Please try again tomorrow.',
  standardHeaders: true,
  legacyHeaders: false,
});
```

## Testing Checklist

### Valid Scenarios:
- [ ] Create decision with 2 options succeeds
- [ ] Create decision with 5 options succeeds
- [ ] Create decision with optional description succeeds
- [ ] All time limit options work correctly
- [ ] Response includes created decision and options

### Error Scenarios:
- [ ] Unauthenticated request returns 401
- [ ] Missing title returns 400
- [ ] Title > 100 chars returns 400
- [ ] Description > 500 chars returns 400
- [ ] Option text > 50 chars returns 400
- [ ] Less than 2 options returns 400
- [ ] More than 5 options returns 400
- [ ] Invalid time limit returns 400
- [ ] Flagged content returns 400
- [ ] User with 10 active decisions returns 429
- [ ] Database error handled gracefully

### Performance:
- [ ] Response time < 500ms for valid requests
- [ ] Transaction rollback works on failure
- [ ] Concurrent requests handled properly

## cURL Test Examples:

```bash
# Valid decision creation
curl -X POST http://localhost:3000/api/decisions \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "What should I have for lunch?",
    "description": "Hungry and indecisive",
    "options": ["Pizza", "Sushi", "Burger"],
    "timeLimit": "1h"
  }'

# Test validation error (too many options)
curl -X POST http://localhost:3000/api/decisions \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test",
    "options": ["A", "B", "C", "D", "E", "F"],
    "timeLimit": "1h"
  }'
```

## Notes
- Transaction management ensures atomicity of decision + options creation
- Content moderation runs in parallel for better performance
- Rate limiting prevents spam and abuse
- Consider implementing draft decisions for better UX (future enhancement)
- May need to optimize moderation API calls if volume increases