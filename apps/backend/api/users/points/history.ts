import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { 
  TransactionHistoryResponse,
  TransactionCategory,
  TransactionType 
} from '@dcide/shared/types/points';
import { pointsTransactionService } from '../../../lib/services/PointsTransactionService';

const pointsHistorySchema = z.object({
  limit: z.string().transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
  offset: z.string().transform(Number).pipe(z.number().int().min(0)).optional(),
  category: z.enum(['voting', 'creating', 'social', 'streak', 'milestone', 'admin', 'system']).optional(),
  type: z.enum(['award', 'deduct', 'adjustment', 'reversal']).optional(),
  start_date: z.string().transform(str => str ? new Date(str) : undefined).optional(),
  end_date: z.string().transform(str => str ? new Date(str) : undefined).optional(),
  include_summary: z.enum(['true', 'false']).optional(),
  user_id: z.string().uuid()
});

/**
 * GET /api/users/points/history
 * Get detailed points transaction history with pagination
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Validate query parameters
    const validationResult = pointsHistorySchema.safeParse(req.query);
    if (!validationResult.success) {
      return res.status(400).json({ 
        error: 'Invalid parameters',
        details: validationResult.error.errors
      });
    }

    const {
      user_id: userId,
      limit = 20,
      offset = 0,
      category,
      type,
      start_date,
      end_date,
      include_summary
    } = validationResult.data;

    // TODO: Add authentication middleware to verify user owns these transactions
    // For now, using user_id from query params

    // Get transaction history
    const history = await pointsTransactionService.getUserTransactionHistory(userId, {
      limit,
      offset,
      category: category as TransactionCategory,
      transactionType: type as TransactionType,
      startDate: start_date,
      endDate: end_date
    });

    // Enrich transactions with context
    const enrichedTransactions = await Promise.all(
      history.transactions.map(transaction => 
        pointsTransactionService.enrichTransaction(transaction)
      )
    );

    let summary;
    if (include_summary === 'true') {
      summary = await pointsTransactionService.getTransactionSummary(userId);
    }

    const response: TransactionHistoryResponse = {
      transactions: enrichedTransactions,
      total_count: history.total,
      has_more: history.hasMore,
      summary
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching points history:', error);
    res.status(500).json({ error: 'Failed to fetch transaction history' });
  }
}