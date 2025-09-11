import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { supabase } from '../../lib/supabase-admin';
import { streakMiddleware } from '../../lib/middleware/streakMiddleware';
import { pointsTransactionService } from '../../lib/services/PointsTransactionService';

const statsQuerySchema = z.object({
  user_id: z.string().uuid(),
  include_rank: z.string().transform(val => val === 'true').optional().default(true)
});

export interface UserStatsResponse {
  user_id: string;
  current_points: number;
  points_this_week: number;
  points_this_month: number;
  current_streak: number;
  longest_streak: number;
  total_votes_cast: number;
  total_decisions_created: number;
  total_votes_received: number;
  decisions_with_10plus_votes: number;
  thanks_received: number;
  member_since: string;
  last_active: string;
  achievements_count: number;
  current_rank?: number;
}

/**
 * GET /api/users/stats
 * Get comprehensive user statistics
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const validationResult = statsQuerySchema.safeParse(req.query);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        details: validationResult.error.errors
      });
    }

    const { user_id, include_rank } = validationResult.data;

    // Get user profile data
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user_id)
      .single();

    if (profileError || !profile) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get points earned this week
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const { data: weekTransactions } = await supabase
      .from('points_transactions')
      .select('points')
      .eq('user_id', user_id)
      .eq('transaction_type', 'award')
      .gte('created_at', weekAgo.toISOString());

    const pointsThisWeek = weekTransactions?.reduce((sum, t) => sum + t.points, 0) || 0;

    // Get points earned this month
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const { data: monthTransactions } = await supabase
      .from('points_transactions')
      .select('points')
      .eq('user_id', user_id)
      .eq('transaction_type', 'award')
      .gte('created_at', monthAgo.toISOString());

    const pointsThisMonth = monthTransactions?.reduce((sum, t) => sum + t.points, 0) || 0;

    // Get voting statistics
    const { count: votesCount } = await supabase
      .from('votes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user_id);

    // Get decision statistics
    const { data: decisions } = await supabase
      .from('decisions')
      .select('id, total_votes')
      .eq('user_id', user_id);

    const totalDecisions = decisions?.length || 0;
    const totalVotesReceived = decisions?.reduce((sum, d) => sum + (d.total_votes || 0), 0) || 0;
    const decisionsWith10Plus = decisions?.filter(d => (d.total_votes || 0) >= 10).length || 0;

    // Get thanks received
    const { count: thanksCount } = await supabase
      .from('thanks')
      .select('*', { count: 'exact', head: true })
      .eq('decision_id', supabase.from('decisions').select('id').eq('user_id', user_id));

    // Get achievements count (milestone achievements)
    const { count: achievementsCount } = await supabase
      .from('points_transactions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user_id)
      .eq('reference_type', 'milestone');

    // Get last activity
    const { data: lastActivity } = await supabase
      .from('votes')
      .select('created_at')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    // Get user rank if requested
    let currentRank: number | undefined;
    if (include_rank) {
      const position = await pointsTransactionService.getUserLeaderboardPosition(user_id, 'all_time');
      currentRank = position?.user_rank;
    }

    // Get streak info
    const streakInfo = await streakMiddleware.getUserStreakInfo(user_id);

    const response: UserStatsResponse = {
      user_id,
      current_points: profile.points || 0,
      points_this_week: pointsThisWeek,
      points_this_month: pointsThisMonth,
      current_streak: streakInfo.currentStreak,
      longest_streak: streakInfo.longestStreak,
      total_votes_cast: votesCount || 0,
      total_decisions_created: totalDecisions,
      total_votes_received: totalVotesReceived,
      decisions_with_10plus_votes: decisionsWith10Plus,
      thanks_received: thanksCount || 0,
      member_since: profile.created_at,
      last_active: lastActivity?.created_at || profile.updated_at,
      achievements_count: achievementsCount || 0,
      current_rank: currentRank
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}