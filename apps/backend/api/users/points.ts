import { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '../../lib/supabase-admin';
import { 
  UserPointsResponse, 
  TransactionCategory 
} from '@dcide/shared/types/points';
import { pointsTransactionService } from '../../lib/services/PointsTransactionService';

interface AuthenticatedRequest extends NextApiRequest {
  user: {
    id: string;
    email: string;
  };
}

/**
 * GET /api/users/points
 * Get current user's point balance and recent transactions
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // TODO: Add authentication middleware
    // For now, expect user_id in query params for testing
    const userId = req.query.user_id as string;
    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    // Get current user points
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('points')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get recent transactions (last 5)
    const recentTransactions = await pointsTransactionService.getUserTransactionHistory(
      userId,
      { limit: 5, offset: 0 }
    );

    // Get points earned today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTransactions = await pointsTransactionService.getUserTransactionHistory(
      userId,
      {
        startDate: today,
        endDate: new Date()
      }
    );

    const totalEarnedToday = todayTransactions.transactions
      .filter(t => t.transaction_type === 'award')
      .reduce((sum, t) => sum + t.points, 0);

    // Get points earned this week
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const weekTransactions = await pointsTransactionService.getUserTransactionHistory(
      userId,
      {
        startDate: weekAgo,
        endDate: new Date()
      }
    );

    const totalEarnedThisWeek = weekTransactions.transactions
      .filter(t => t.transaction_type === 'award')
      .reduce((sum, t) => sum + t.points, 0);

    const response: UserPointsResponse = {
      current_points: profile.points,
      recent_transactions: recentTransactions.transactions,
      total_earned_today: totalEarnedToday,
      total_earned_this_week: totalEarnedThisWeek
    };

    res.json(response);
  } catch (error) {
    console.error('Error getting user points:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}