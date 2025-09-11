import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { 
  AdminAdjustPointsRequest, 
  AwardPointsResponse,
  TransactionCategory,
  TransactionType
} from '@dcide/shared/types/points';
import { pointsTransactionService } from '../../../lib/services/PointsTransactionService';
import { supabase } from '../../../lib/supabase-admin';

const adjustPointsSchema = z.object({
  user_id: z.string().uuid(),
  points: z.number().int().min(-1000).max(1000),
  reason: z.string().min(1).max(200),
  admin_note: z.string().max(500).optional()
});

/**
 * POST /api/admin/points/adjust
 * Admin endpoint for manual point adjustments
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // TODO: Add admin authentication middleware
    const adminUserId = req.query.admin_user_id as string;
    if (!adminUserId) {
      return res.status(401).json({ error: 'Admin authentication required' });
    }

    // Verify admin permissions
    const { data: adminProfile, error: adminError } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', adminUserId)
      .single();

    if (adminError || !adminProfile?.is_admin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Validate request body
    const validationResult = adjustPointsSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { user_id, points, reason, admin_note } = validationResult.data;

    // Verify target user exists
    const { data: targetUser, error: userError } = await supabase
      .from('profiles')
      .select('id, points')
      .eq('id', user_id)
      .single();

    if (userError || !targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Create the adjustment transaction
    const transaction = await pointsTransactionService.logTransaction({
      userId: user_id,
      points,
      reason: `Admin adjustment: ${reason}`,
      category: TransactionCategory.ADMIN,
      transactionType: points >= 0 ? TransactionType.AWARD : TransactionType.DEDUCT,
      adminUserId,
      adminNote,
      metadata: {
        admin_adjustment: true,
        original_balance: targetUser.points
      }
    });

    // Update user points
    const newBalance = targetUser.points + points;
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        points: newBalance,
        updated_at: new Date().toISOString()
      })
      .eq('id', user_id);

    if (updateError) {
      throw new Error(`Failed to update user points: ${updateError.message}`);
    }

    console.log(`[Admin] ${adminUserId} adjusted ${points} points for user ${user_id}: ${reason}`);

    const response: AwardPointsResponse = {
      success: true,
      new_balance: newBalance,
      transaction_id: transaction.id
    };

    res.json(response);
  } catch (error) {
    console.error('Error adjusting points:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}