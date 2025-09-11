import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { pointsTransactionService } from '../../../../../lib/services/PointsTransactionService';
import { supabase } from '../../../../../lib/supabase-admin';

const reverseTransactionSchema = z.object({
  reason: z.string().min(1).max(200)
});

/**
 * POST /api/admin/points/transactions/[id]/reverse
 * Admin endpoint to reverse a points transaction
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id } = req.query;
    
    // TODO: Add admin authentication middleware
    const adminUserId = req.query.admin_user_id as string;
    if (!adminUserId) {
      return res.status(401).json({ error: 'Admin authentication required' });
    }

    if (!id || typeof id !== 'string') {
      return res.status(400).json({ error: 'Transaction ID required' });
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
    const validationResult = reverseTransactionSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { reason } = validationResult.data;

    const reversal = await pointsTransactionService.reverseTransaction(
      id,
      adminUserId,
      reason
    );

    console.log(`[Admin] ${adminUserId} reversed transaction ${id}: ${reason}`);

    res.json({ success: true, reversal });
  } catch (error) {
    console.error('Error reversing transaction:', error);
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to reverse transaction' 
    });
  }
}