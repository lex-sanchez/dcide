import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { supabase } from '../../lib/supabase-admin';
import { pointsTransactionService } from '../../lib/services/PointsTransactionService';

const userLeaderboardSchema = z.object({
  user_id: z.string().uuid(),
  period: z.enum(['daily', 'weekly', 'monthly', 'all_time']).optional().default('all_time'),
  include_nearby: z.string().transform(val => val === 'true').optional().default(true)
});

export interface UserLeaderboardResponse {
  user_rank: number;
  user_points: number;
  total_users: number;
  percentile: number;
  nearby_users?: {
    rank: number;
    user_id: string;
    username: string;
    points: number;
    is_current_user: boolean;
  }[];
  rank_change?: number; // Change from previous period
  next_rank_points?: number; // Points needed for next rank
  badges?: {
    type: string;
    name: string;
    icon: string;
  }[];
}

/**
 * GET /api/users/leaderboard
 * Get user's leaderboard position and nearby users
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const validationResult = userLeaderboardSchema.safeParse(req.query);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        details: validationResult.error.errors
      });
    }

    const { user_id, period, include_nearby } = validationResult.data;

    // Get user's current position
    const position = await pointsTransactionService.getUserLeaderboardPosition(user_id, period);
    
    if (!position) {
      return res.status(404).json({ error: 'User not found in leaderboard' });
    }

    // Get nearby users if requested
    let nearbyUsers;
    if (include_nearby && position.user_rank) {
      // Get 2 users above and 2 below
      const startRank = Math.max(1, position.user_rank - 2);
      const endRank = position.user_rank + 2;

      // Get all users ranked near the current user
      const { data: allUsers } = await supabase
        .from('profiles')
        .select('id, username, points')
        .gt('points', 0)
        .order('points', { ascending: false })
        .limit(endRank);

      if (allUsers) {
        // Add rank to each user
        const rankedUsers = allUsers.map((user, index) => ({
          rank: index + 1,
          user_id: user.id,
          username: user.username,
          points: user.points,
          is_current_user: user.id === user_id
        }));

        // Filter to nearby users
        nearbyUsers = rankedUsers.filter(u => 
          u.rank >= startRank && u.rank <= endRank
        );
      }
    }

    // Calculate points needed for next rank
    let nextRankPoints;
    if (position.user_rank > 1) {
      const { data: nextUser } = await supabase
        .from('profiles')
        .select('points')
        .gt('points', position.user_points)
        .order('points', { ascending: true })
        .limit(1)
        .single();

      if (nextUser) {
        nextRankPoints = nextUser.points - position.user_points + 1;
      }
    }

    // Determine badges based on rank
    const badges = [];
    if (position.user_rank === 1) {
      badges.push({
        type: 'rank',
        name: 'Top Player',
        icon: '👑'
      });
    } else if (position.user_rank <= 3) {
      badges.push({
        type: 'rank',
        name: 'Podium',
        icon: '🥇'
      });
    } else if (position.user_rank <= 10) {
      badges.push({
        type: 'rank',
        name: 'Top 10',
        icon: '⭐'
      });
    } else if (position.percentile >= 90) {
      badges.push({
        type: 'percentile',
        name: 'Top 10%',
        icon: '🌟'
      });
    } else if (position.percentile >= 75) {
      badges.push({
        type: 'percentile',
        name: 'Top 25%',
        icon: '✨'
      });
    }

    // Get rank change from previous period (simplified - would need historical data)
    let rankChange;
    if (period !== 'all_time') {
      // This would require storing historical rank data
      // For now, we'll leave it undefined
      rankChange = undefined;
    }

    const response: UserLeaderboardResponse = {
      user_rank: position.user_rank,
      user_points: position.user_points,
      total_users: position.total_users,
      percentile: position.percentile,
      nearby_users: nearbyUsers,
      rank_change: rankChange,
      next_rank_points: nextRankPoints,
      badges: badges.length > 0 ? badges : undefined
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching user leaderboard position:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}