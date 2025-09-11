# Task 404: Implement Points Transaction History System

## Overview
Create a comprehensive system for tracking, storing, and retrieving detailed points transaction history. This provides transparency to users and audit capabilities for administrators.

## Acceptance Criteria
- [ ] Complete transaction logging for all point awards
- [ ] User-friendly transaction history display
- [ ] Admin audit capabilities
- [ ] Transaction categorization and filtering
- [ ] Data retention and archival strategy
- [ ] Performance optimized for large transaction volumes

## Transaction Data Model

### Enhanced Points Transactions Table
```sql
-- Extended points_transactions table with additional metadata
ALTER TABLE points_transactions ADD COLUMN IF NOT EXISTS
  transaction_type TEXT DEFAULT 'award', -- 'award', 'deduct', 'adjustment'
  category TEXT NOT NULL DEFAULT 'general', -- 'voting', 'creating', 'social', 'streak', 'milestone', 'admin'
  metadata JSONB, -- Store additional context
  user_agent TEXT, -- Track where transaction originated
  ip_address INET, -- For audit purposes
  reversed_by UUID REFERENCES points_transactions(id), -- For reversals
  is_reversed BOOLEAN DEFAULT FALSE,
  batch_id UUID; -- Group related transactions

-- Add indexes for performance
CREATE INDEX idx_points_transactions_category ON points_transactions(category);
CREATE INDEX idx_points_transactions_date ON points_transactions(created_at);
CREATE INDEX idx_points_transactions_batch ON points_transactions(batch_id);
CREATE INDEX idx_points_transactions_type ON points_transactions(transaction_type);
```

### Transaction Categories
```typescript
export enum TransactionCategory {
  VOTING = 'voting',           // Points from casting votes
  CREATING = 'creating',       // Points from creating decisions
  SOCIAL = 'social',          // Thanks, first voter bonuses
  STREAK = 'streak',          // Daily/weekly/monthly streak bonuses
  MILESTONE = 'milestone',    // Decision milestone achievements
  ADMIN = 'admin',            // Manual adjustments
  SYSTEM = 'system'           // System corrections
}

export enum TransactionType {
  AWARD = 'award',            // Positive point addition
  DEDUCT = 'deduct',          // Point removal (rare)
  ADJUSTMENT = 'adjustment',   // Admin manual change
  REVERSAL = 'reversal'       // Reversal of previous transaction
}
```

## Service Implementation

### Enhanced PointsTransactionService
```typescript
export class PointsTransactionService {
  async logTransaction(params: LogTransactionParams): Promise<PointsTransaction> {
    const transaction = await this.db.query(`
      INSERT INTO points_transactions (
        user_id, points, reason, reference_id, reference_type,
        transaction_type, category, metadata, user_agent, ip_address, batch_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `, [
      params.userId,
      params.points,
      params.reason,
      params.referenceId,
      params.referenceType,
      params.transactionType || TransactionType.AWARD,
      params.category,
      JSON.stringify(params.metadata || {}),
      params.userAgent,
      params.ipAddress,
      params.batchId
    ]);
    
    return transaction.rows[0];
  }

  async getUserTransactionHistory(
    userId: string, 
    options: TransactionHistoryOptions = {}
  ): Promise<TransactionHistoryResponse> {
    const {
      limit = 20,
      offset = 0,
      category,
      transactionType,
      startDate,
      endDate
    } = options;

    let whereClause = 'WHERE user_id = $1';
    const params = [userId];
    let paramIndex = 2;

    if (category) {
      whereClause += ` AND category = $${paramIndex}`;
      params.push(category);
      paramIndex++;
    }

    if (transactionType) {
      whereClause += ` AND transaction_type = $${paramIndex}`;
      params.push(transactionType);
      paramIndex++;
    }

    if (startDate) {
      whereClause += ` AND created_at >= $${paramIndex}`;
      params.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereClause += ` AND created_at <= $${paramIndex}`;
      params.push(endDate);
      paramIndex++;
    }

    const countQuery = `
      SELECT COUNT(*) as total
      FROM points_transactions 
      ${whereClause}
    `;

    const dataQuery = `
      SELECT *
      FROM points_transactions 
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, params),
      this.db.query(dataQuery, [...params, limit, offset])
    ]);

    return {
      transactions: dataResult.rows,
      total: parseInt(countResult.rows[0].total),
      hasMore: offset + limit < parseInt(countResult.rows[0].total)
    };
  }

  async getTransactionSummary(
    userId: string,
    period: 'day' | 'week' | 'month' | 'year' = 'month'
  ): Promise<TransactionSummary> {
    const startDate = this.getStartDateForPeriod(period);
    
    const summaryQuery = `
      SELECT 
        category,
        transaction_type,
        COUNT(*) as count,
        SUM(points) as total_points,
        AVG(points) as avg_points
      FROM points_transactions
      WHERE user_id = $1 
        AND created_at >= $2
        AND is_reversed = FALSE
      GROUP BY category, transaction_type
      ORDER BY total_points DESC
    `;

    const result = await this.db.query(summaryQuery, [userId, startDate]);
    
    return this.formatTransactionSummary(result.rows);
  }
}
```

## API Enhancements

### Enhanced History Endpoint
```typescript
// GET /api/users/points/history
export async function getPointsHistory(req: Request, res: Response) {
  const userId = req.user.id;
  const {
    limit = 20,
    offset = 0,
    category,
    type,
    start_date,
    end_date,
    include_summary = false
  } = req.query;

  try {
    const history = await pointsTransactionService.getUserTransactionHistory(userId, {
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
      category: category as TransactionCategory,
      transactionType: type as TransactionType,
      startDate: start_date ? new Date(start_date as string) : undefined,
      endDate: end_date ? new Date(end_date as string) : undefined
    });

    let summary;
    if (include_summary === 'true') {
      summary = await pointsTransactionService.getTransactionSummary(userId);
    }

    res.json({
      ...history,
      summary
    });
  } catch (error) {
    console.error('Error fetching points history:', error);
    res.status(500).json({ error: 'Failed to fetch transaction history' });
  }
}
```

### Transaction Details Endpoint
```typescript
// GET /api/users/points/transactions/[id]
export async function getTransactionDetails(req: Request, res: Response) {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const transaction = await pointsTransactionService.getTransactionById(id, userId);
    
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // Add related data based on reference_type
    const enrichedTransaction = await pointsTransactionService.enrichTransaction(transaction);

    res.json({ transaction: enrichedTransaction });
  } catch (error) {
    console.error('Error fetching transaction details:', error);
    res.status(500).json({ error: 'Failed to fetch transaction details' });
  }
}
```

## Transaction Enrichment

### Add Context to Transactions
```typescript
async enrichTransaction(transaction: PointsTransaction): Promise<EnrichedTransaction> {
  const enriched = { ...transaction };

  switch (transaction.reference_type) {
    case 'vote':
      if (transaction.reference_id) {
        const vote = await this.getVoteDetails(transaction.reference_id);
        enriched.context = {
          decision_title: vote.decision.title,
          option_text: vote.option.text,
          vote_date: vote.created_at
        };
      }
      break;

    case 'decision':
      if (transaction.reference_id) {
        const decision = await this.getDecisionDetails(transaction.reference_id);
        enriched.context = {
          decision_title: decision.title,
          total_votes: decision.total_votes,
          created_at: decision.created_at
        };
      }
      break;

    case 'thanks':
      if (transaction.reference_id) {
        const thanks = await this.getThanksDetails(transaction.reference_id);
        enriched.context = {
          decision_title: thanks.decision.title,
          from_user: thanks.from_user.username,
          thanked_at: thanks.created_at
        };
      }
      break;
  }

  return enriched;
}
```

## Admin Audit Features

### Admin Transaction Overview
```typescript
// GET /api/admin/points/transactions
export async function getAdminTransactionOverview(req: Request, res: Response) {
  // Verify admin permissions
  if (!req.user.is_admin) {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const {
    period = 'day',
    suspicious_only = false,
    large_amounts_only = false
  } = req.query;

  try {
    const overview = await pointsTransactionService.getAdminOverview({
      period,
      suspiciousOnly: suspicious_only === 'true',
      largeAmountsOnly: large_amounts_only === 'true'
    });

    res.json(overview);
  } catch (error) {
    console.error('Error fetching admin transaction overview:', error);
    res.status(500).json({ error: 'Failed to fetch overview' });
  }
}
```

### Transaction Reversal
```typescript
// POST /api/admin/points/transactions/[id]/reverse
export async function reverseTransaction(req: Request, res: Response) {
  if (!req.user.is_admin) {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const { id } = req.params;
  const { reason } = req.body;

  try {
    const reversal = await pointsTransactionService.reverseTransaction(
      id,
      req.user.id,
      reason
    );

    res.json({ success: true, reversal });
  } catch (error) {
    console.error('Error reversing transaction:', error);
    res.status(500).json({ error: 'Failed to reverse transaction' });
  }
}
```

## Data Retention Strategy

### Archival System
```sql
-- Archive old transactions (older than 2 years)
CREATE TABLE points_transactions_archive (
  LIKE points_transactions INCLUDING ALL
);

-- Monthly archival job
CREATE OR REPLACE FUNCTION archive_old_transactions()
RETURNS INTEGER AS $$
DECLARE
  archived_count INTEGER;
BEGIN
  WITH archived AS (
    DELETE FROM points_transactions 
    WHERE created_at < NOW() - INTERVAL '2 years'
    RETURNING *
  )
  INSERT INTO points_transactions_archive 
  SELECT * FROM archived;
  
  GET DIAGNOSTICS archived_count = ROW_COUNT;
  RETURN archived_count;
END;
$$ LANGUAGE plpgsql;
```

## Files to Create/Modify
- `apps/backend/lib/services/PointsTransactionService.ts` - Enhanced transaction service
- `apps/backend/api/users/points/history.ts` - Enhanced history endpoint
- `apps/backend/api/users/points/transactions/[id].ts` - Transaction details endpoint
- `apps/backend/api/admin/points/transactions.ts` - Admin overview endpoint
- `supabase/migrations/20240907_enhance_points_transactions.sql` - Table enhancements
- `packages/shared/types/points.ts` - Enhanced type definitions

## Performance Optimizations
- Partition large transaction tables by date
- Use materialized views for summary queries
- Implement read replicas for heavy reporting
- Cache frequently accessed summaries

## Testing Considerations
- Test transaction logging under high load
- Test filtering and pagination performance
- Test admin audit functions
- Test data retention and archival
- Test transaction enrichment accuracy

## Estimated Effort
**2-3 days**

## Definition of Done
- Complete transaction history tracking implemented
- User-friendly history API with filtering
- Admin audit capabilities functional
- Performance optimized for large datasets
- Data retention strategy in place
- All endpoints tested and documented