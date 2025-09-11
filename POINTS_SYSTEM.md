# Points System Implementation

This document provides a comprehensive overview of the Points System implementation for DCide, covering all three tasks:

- **Task 402**: Points Update API Endpoints
- **Task 403**: Points Award Integration Hooks  
- **Task 404**: Points Transaction History System

## 🎯 Overview

The points system gamifies user engagement by rewarding users for participating in the decision-making process. Users earn points for:

- **Voting on decisions** (1-8 points with streak bonuses)
- **Creating decisions** (2 points)
- **Decision milestones** (3-10 points for creators)
- **Receiving thanks** (5 points for voters)
- **Daily streaks** (1-7 points + milestone bonuses)

## 🏗️ Architecture

### Database Schema

The enhanced database includes several new tables:

```sql
-- Enhanced points_transactions table
ALTER TABLE points_transactions ADD COLUMN 
  transaction_type transaction_type DEFAULT 'award',
  category transaction_category DEFAULT 'voting',
  metadata JSONB,
  user_agent TEXT,
  ip_address INET,
  reversed_by UUID REFERENCES points_transactions(id),
  is_reversed BOOLEAN DEFAULT FALSE,
  batch_id UUID,
  admin_user_id UUID REFERENCES profiles(id),
  admin_note TEXT;

-- Decision milestones tracking
CREATE TABLE decision_milestones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  milestone_type decision_event_type NOT NULL,
  awarded_at TIMESTAMP DEFAULT NOW(),
  points_awarded INTEGER NOT NULL,
  transaction_id UUID REFERENCES points_transactions(id),
  UNIQUE(decision_id, milestone_type)
);

-- User streak tracking  
CREATE TABLE user_streaks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_activity_date DATE,
  total_streak_days INTEGER DEFAULT 0,
  weekly_bonuses_earned INTEGER DEFAULT 0,
  monthly_bonuses_earned INTEGER DEFAULT 0
);

-- Thanks tracking
CREATE TABLE thanks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(from_user_id, decision_id)
);
```

### Services Architecture

```
┌─────────────────────┐    ┌──────────────────────┐    ┌─────────────────────┐
│   PointsService     │────│PointsTransactionService│────│DecisionMilestonesService│
│   (Core Logic)      │    │   (Logging & History)    │    │   (Achievement Tracking)│
└─────────────────────┘    └──────────────────────┘    └─────────────────────┘
           │                           │                           │
           └───────────────────────────┼───────────────────────────┘
                                      │
                           ┌──────────────────────┐
                           │StreakSchedulerService│
                           │   (Daily Processing) │
                           └──────────────────────┘
```

## 📚 API Endpoints

### User Endpoints

#### GET /api/users/points
Get current user's point balance and recent transactions.

**Response:**
```json
{
  "current_points": 150,
  "recent_transactions": [...],
  "total_earned_today": 8,
  "total_earned_this_week": 45
}
```

#### GET /api/users/points/history
Get detailed transaction history with filtering and pagination.

**Query Parameters:**
- `limit`: Number of transactions (1-100, default: 20)
- `offset`: Pagination offset (default: 0)  
- `category`: Filter by transaction category
- `type`: Filter by transaction type
- `start_date`, `end_date`: Date range filters
- `include_summary`: Include summary statistics

**Response:**
```json
{
  "transactions": [...],
  "total_count": 150,
  "has_more": true,
  "summary": {
    "by_category": {...},
    "by_type": {...}
  }
}
```

#### GET /api/users/points/transactions/{id}
Get detailed information about a specific transaction.

#### POST /api/users/thanks/{decision_id}  
Thank all voters on a decision (decision creator only).

### Internal Endpoints

#### POST /api/internal/points/award
Internal endpoint for awarding points (used by backend services).

**Authentication:** Requires `Bearer {INTERNAL_API_SECRET}` header.

**Request:**
```json
{
  "user_id": "uuid",
  "points": 5,
  "reason": "Voted on decision",
  "reference_id": "vote_uuid",
  "reference_type": "vote"
}
```

### Admin Endpoints

#### POST /api/admin/points/adjust
Manual point adjustment (admin only).

#### GET /api/admin/points/transactions
Transaction overview for monitoring.

#### POST /api/admin/points/transactions/{id}/reverse
Reverse a transaction (admin only).

### Public Endpoints

#### GET /api/leaderboard/points
Get points leaderboard.

**Query Parameters:**
- `period`: 'daily' | 'weekly' | 'monthly' | 'all_time'
- `limit`: Number of entries (1-50, default: 10)

## 🎮 Points Configuration

```typescript
export const POINTS_CONFIG = {
  // Voting actions
  VOTE_CAST: 1,
  VOTE_STREAK_DAILY_MAX: 7,
  FIRST_VOTER_BONUS: 1,
  
  // Decision creation actions  
  CREATE_DECISION: 2,
  DECISION_FIRST_VOTE: 3,
  DECISION_VOTES_10: 5,
  DECISION_VOTES_50: 10,
  
  // Social actions
  RECEIVE_THANKS: 5,
  
  // Streak bonuses
  DAILY_STREAK: 1,
  WEEKLY_STREAK_BONUS: 5,   // 7 days
  MONTHLY_STREAK_BONUS: 25, // 30 days
} as const;
```

## 🔄 Integration Hooks

The points system is integrated into existing workflows:

### Vote Submission Hook
```typescript
// In submitVote() function
const pointsResult = await pointsService.awardVotePoints(userId, voteId, decisionId);
const milestoneResult = await decisionMilestonesService.checkMilestones(decisionId);
```

### Decision Creation Hook  
```typescript
// In createDecision() function
await pointsService.awardDecisionPoints(userId, decisionId, 'created');
```

### Milestone Detection
Automatically checks for milestones after each vote and awards creator points:
- First vote: 3 points
- 10 votes: 5 points  
- 50 votes: 10 points

## ⏰ Background Jobs

### Daily Streak Calculation
Runs daily at midnight via Vercel cron jobs.

**Endpoint:** `POST /api/cron/daily-streaks`

**Process:**
1. Gets all users who need streak calculation
2. Checks if each user voted today
3. Updates streaks and awards streak bonuses
4. Awards milestone bonuses (weekly/monthly)
5. Updates materialized views

**Configuration in `vercel.json`:**
```json
{
  "crons": [
    {
      "path": "/api/cron/daily-streaks",
      "schedule": "0 0 * * *"
    }
  ]
}
```

## 🛡️ Security & Validation

### Input Validation
All endpoints use Zod schemas for request validation:

```typescript
const awardPointsSchema = z.object({
  user_id: z.string().uuid(),
  points: z.number().int().min(1).max(100),
  reason: z.string().min(1).max(200)
});
```

### Authentication & Authorization
- **User endpoints**: Require valid JWT token
- **Internal endpoints**: Require `INTERNAL_API_SECRET`
- **Admin endpoints**: Require admin role verification
- **Rate limiting**: 100 requests per hour per user

### Duplicate Prevention
Unique constraints prevent duplicate point awards:
```sql
CREATE UNIQUE INDEX idx_points_transactions_unique_award 
  ON points_transactions(user_id, reference_id, reference_type, event_type) 
  WHERE reference_id IS NOT NULL;
```

## 📊 Transaction Categories & Types

### Categories
- `voting`: Points from casting votes
- `creating`: Points from creating decisions
- `social`: Thanks and social bonuses
- `streak`: Daily/weekly/monthly streak bonuses
- `milestone`: Decision milestone achievements
- `admin`: Manual adjustments
- `system`: System corrections

### Types  
- `award`: Positive point addition
- `deduct`: Point removal (rare)
- `adjustment`: Admin manual change
- `reversal`: Reversal of previous transaction

## 🧪 Testing

Run the comprehensive test suite:

```bash
cd apps/backend
npm run test:points
```

The test suite covers:
- ✅ Points calculation and awarding
- ✅ Duplicate prevention
- ✅ Transaction logging and history
- ✅ Transaction enrichment
- ✅ Milestone detection and recording
- ✅ Streak calculation and point awarding
- ✅ Admin features and reversals
- ✅ Performance with large datasets
- ✅ Concurrent operation handling

## 📈 Performance Optimizations

### Database Optimizations
- Comprehensive indexing strategy
- Materialized views for summaries
- Partitioning for large tables
- Archival system for old transactions

### Caching Strategy
- User point balances cached where appropriate
- Leaderboard queries optimized with proper indexes
- Background job results cached

### Query Optimization
```sql
-- Efficient transaction history query
SELECT * FROM points_transactions 
WHERE user_id = $1 AND is_reversed = FALSE
ORDER BY created_at DESC 
LIMIT $2 OFFSET $3;

-- Fast leaderboard query
SELECT user_id, username, points, 
       ROW_NUMBER() OVER (ORDER BY points DESC) as rank
FROM profiles 
WHERE points > 0 
LIMIT 50;
```

## 🔍 Monitoring & Observability

### Logging
All point awards are logged with comprehensive context:
```typescript
console.log(`[PointsService] Awarded ${points} points to user ${userId} for: ${reason}`);
```

### Error Handling
- Points awards don't fail primary operations (voting, decision creation)
- Failed awards logged for retry
- Dead letter queues for persistent failures
- Admin alerts on unusual activity

### Metrics Tracked
- Point award success/failure rates
- Transaction volume by category
- User engagement metrics
- System performance metrics

## 🚀 Deployment

### Environment Variables
```bash
# Required for internal API authentication
INTERNAL_API_SECRET=your-secret-key

# Required for cron job authentication  
CRON_SECRET=your-cron-secret

# Supabase configuration
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-key
```

### Database Migrations
Apply the new migration:
```bash
# Apply the enhanced points system migration
supabase db push
```

### Vercel Configuration
The system includes proper Vercel configuration for:
- API routes with correct middleware
- Cron job scheduling
- Environment variable management
- Serverless function optimization

## 🎊 Features Completed

### ✅ Task 402: Points Update API Endpoints
- [x] Internal API for awarding points
- [x] API to retrieve user point balance and history  
- [x] Admin endpoint for manual point adjustments
- [x] Proper authentication and authorization
- [x] Input validation and error handling
- [x] Rate limiting implementation

### ✅ Task 403: Points Award Integration Hooks  
- [x] Vote submission automatically awards points
- [x] Decision creation automatically awards points
- [x] Decision milestone triggers award bonus points
- [x] Thanks functionality awards points to voters
- [x] Streak bonuses calculated and awarded daily
- [x] All point awards are atomic and logged
- [x] No duplicate point awards possible

### ✅ Task 404: Points Transaction History System
- [x] Complete transaction logging for all point awards
- [x] User-friendly transaction history display
- [x] Admin audit capabilities
- [x] Transaction categorization and filtering
- [x] Data retention and archival strategy  
- [x] Performance optimized for large transaction volumes

## 🔮 Future Enhancements

### Potential Improvements
1. **Real-time notifications** for point awards
2. **Achievement badges** system
3. **Point redemption** features
4. **Advanced analytics** dashboard
5. **Seasonal events** and bonus periods
6. **Team/group** points features

### Scalability Considerations
- Read replicas for heavy reporting
- Redis caching layer
- Event-driven architecture
- Microservices separation

---

*This implementation provides a robust, scalable, and comprehensive points system that enhances user engagement while maintaining data integrity and performance.*