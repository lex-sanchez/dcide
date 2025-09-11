import { NextApiRequest, NextApiResponse } from 'next';
import { pointsTransactionService } from '../../../lib/services/PointsTransactionService';
import { supabase } from '../../../lib/supabase-admin';

/**
 * GET /api/admin/points/transactions
 * Admin endpoint for transaction overview and monitoring
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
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

    const {
      period = 'day',
      suspicious_only = 'false',
      large_amounts_only = 'false'
    } = req.query;

    const overview = await pointsTransactionService.getAdminOverview({
      period: period as string,
      suspiciousOnly: suspicious_only === 'true',
      largeAmountsOnly: large_amounts_only === 'true'
    });

    res.json(overview);
  } catch (error) {
    console.error('Error fetching admin transaction overview:', error);
    res.status(500).json({ error: 'Failed to fetch overview' });
  }
}