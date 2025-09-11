import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { supabase } from '../../lib/supabase-admin';
import { LeaderboardResponse } from '@dcide/shared/types/points';
import { pointsTransactionService } from '../../lib/services/PointsTransactionService';

const router = Router();

const leaderboardSchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly', 'all_time']).optional().default('all_time'),
  limit: z.string().transform(Number).pipe(z.number().int().min(1).max(50)).optional().default(10),
  user_id: z.string().uuid().optional()
});

/**
 * GET /api/leaderboard/points
 * Get top users by points for leaderboard
 */
router.get('/points', async (req: Request, res: Response) => {

  try {
    // Validate query parameters
    const validationResult = leaderboardSchema.safeParse(req.query);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        details: validationResult.error.errors
      });
    }

    const { period, limit, user_id } = validationResult.data;

    let query = supabase
      .from('profiles')
      .select('id, username, points, created_at')
      .gt('points', 0)
      .order('points', { ascending: false })
      .limit(limit);

    // For time-based leaderboards, we'll use a simpler approach for now
    // In a production system, you might want to use materialized views or cached results
    if (period !== 'all_time') {
      // This is a simplified implementation - for accurate time-based leaderboards,
      // you'd want to calculate points earned in the specific period
      console.warn(`Time-based leaderboard for period ${period} using simplified approach`);
    }

    const { data: leaderboardData, error } = await query;

    if (error) {
      throw new Error(`Failed to fetch leaderboard: ${error.message}`);
    }

    // Format leaderboard entries
    const leaderboard = (leaderboardData || []).map((user, index) => ({
      user_id: user.id,
      username: user.username,
      points: user.points,
      rank: index + 1
    }));

    // Get current user's position if user_id provided
    let userRank: number | undefined;
    let userPoints: number | undefined;

    if (user_id) {
      try {
        const position = await pointsTransactionService.getUserLeaderboardPosition(user_id, period);
        userRank = position?.user_rank || undefined;
        userPoints = position?.user_points || undefined;
      } catch (error) {
        console.error('Error getting user leaderboard position:', error);
      }
    }

    const response: LeaderboardResponse = {
      leaderboard,
      user_rank: userRank,
      user_points: userPoints
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching points leaderboard:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

export default router;