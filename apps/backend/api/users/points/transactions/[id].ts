import { Router, Request, Response } from 'express';
import { pointsTransactionService } from '../../../../lib/services/PointsTransactionService';

const router = Router();

/**
 * GET /api/users/points/transactions/:id
 * Get detailed transaction information
 */
router.get('/transactions/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // TODO: Add authentication middleware
    const userId = req.query.user_id as string;
    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    if (!id) {
      return res.status(400).json({ error: 'Transaction ID required' });
    }

    const transaction = await pointsTransactionService.getTransactionById(id, userId);
    
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // Enrich with contextual information
    const enrichedTransaction = await pointsTransactionService.enrichTransaction(transaction);

    res.json({ transaction: enrichedTransaction });
  } catch (error) {
    console.error('Error fetching transaction details:', error);
    res.status(500).json({ error: 'Failed to fetch transaction details' });
  }
});

export default router;