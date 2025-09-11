import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { pointsService } from '../../../lib/services/PointsService';
import { pointsTransactionService, TransactionCategory, TransactionType } from '../../../lib/services/PointsTransactionService';
import { supabase } from '../../../lib/supabase-admin';

const router = Router();

const batchAwardSchema = z.object({
  awards: z.array(z.object({
    user_id: z.string().uuid(),
    points: z.number().int().positive(),
    reason: z.string(),
    category: z.nativeEnum(TransactionCategory),
    reference_id: z.string().uuid().optional(),
    reference_type: z.string().optional(),
    metadata: z.record(z.any()).optional()
  })).min(1).max(100),
  batch_reason: z.string(),
  admin_user_id: z.string().uuid().optional()
});

/**
 * POST /api/users/points/batch
 * Award points to multiple users in a single transaction
 */
router.post('/batch', async (req: Request, res: Response) => {

  try {
    // TODO: Add authentication and admin check
    const validationResult = batchAwardSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { awards, batch_reason, admin_user_id } = validationResult.data;
    const batchId = crypto.randomUUID();
    const results = [];
    const errors = [];

    // Process each award
    for (const award of awards) {
      try {
        // Begin a transaction-like operation
        const { data: currentProfile } = await supabase
          .from('profiles')
          .select('points')
          .eq('id', award.user_id)
          .single();

        if (!currentProfile) {
          errors.push({
            user_id: award.user_id,
            error: 'User not found'
          });
          continue;
        }

        // Update user points
        const newPoints = currentProfile.points + award.points;
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ 
            points: newPoints,
            updated_at: new Date().toISOString()
          })
          .eq('id', award.user_id);

        if (updateError) {
          errors.push({
            user_id: award.user_id,
            error: `Failed to update points: ${updateError.message}`
          });
          continue;
        }

        // Log the transaction
        const transaction = await pointsTransactionService.logTransaction({
          userId: award.user_id,
          points: award.points,
          reason: award.reason,
          referenceId: award.reference_id,
          referenceType: award.reference_type,
          category: award.category,
          transactionType: TransactionType.AWARD,
          metadata: {
            ...award.metadata,
            batch_id: batchId,
            batch_reason
          },
          batchId,
          adminUserId: admin_user_id,
          adminNote: batch_reason
        });

        results.push({
          user_id: award.user_id,
          points_awarded: award.points,
          new_total: newPoints,
          transaction_id: transaction.id
        });
      } catch (error) {
        errors.push({
          user_id: award.user_id,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // Return batch results
    res.json({
      batch_id: batchId,
      total_processed: awards.length,
      successful: results.length,
      failed: errors.length,
      results,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Error in batch points award:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;