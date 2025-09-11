import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { supabase } from '../../../lib/supabase-admin';
import { pointsTransactionService } from '../../../lib/services/PointsTransactionService';

const detailedStatsSchema = z.object({
  user_id: z.string().uuid(),
  period: z.enum(['week', 'month', 'quarter', 'year', 'all_time']).optional().default('month'),
  include_trends: z.string().transform(val => val === 'true').optional().default(true),
  include_history: z.string().transform(val => val === 'true').optional().default(false)
});

interface TimeSeriesData {
  date: string;
  value: number;
}

interface CategoryBreakdown {
  category: string;
  points: number;
  percentage: number;
  transactions: number;
}

export interface DetailedStatsResponse {
  overview: {
    total_points: number;
    period_points: number;
    average_daily_points: number;
    best_day_points: number;
    best_day_date: string;
  };
  trends?: {
    points_trend: TimeSeriesData[];
    streak_trend: TimeSeriesData[];
    activity_trend: TimeSeriesData[];
  };
  breakdown: {
    by_category: CategoryBreakdown[];
    by_action: {
      voting: number;
      creating_decisions: number;
      receiving_thanks: number;
      streak_bonuses: number;
      milestones: number;
    };
  };
  milestones: {
    type: string;
    achieved_at: string;
    points_awarded: number;
  }[];
  history?: any[];
}

/**
 * GET /api/users/stats/detailed
 * Get detailed user statistics with time-series data
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const validationResult = detailedStatsSchema.safeParse(req.query);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        details: validationResult.error.errors
      });
    }

    const { user_id, period, include_trends, include_history } = validationResult.data;

    // Calculate date range based on period
    const endDate = new Date();
    const startDate = new Date();
    let daysInPeriod = 30;
    
    switch (period) {
      case 'week':
        startDate.setDate(endDate.getDate() - 7);
        daysInPeriod = 7;
        break;
      case 'month':
        startDate.setDate(endDate.getDate() - 30);
        daysInPeriod = 30;
        break;
      case 'quarter':
        startDate.setDate(endDate.getDate() - 90);
        daysInPeriod = 90;
        break;
      case 'year':
        startDate.setDate(endDate.getDate() - 365);
        daysInPeriod = 365;
        break;
      case 'all_time':
        startDate.setFullYear(2020); // Set to app launch date
        daysInPeriod = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
        break;
    }

    // Get transactions for the period
    const { data: transactions } = await supabase
      .from('points_transactions')
      .select('*')
      .eq('user_id', user_id)
      .gte('created_at', startDate.toISOString())
      .lte('created_at', endDate.toISOString())
      .order('created_at', { ascending: false });

    // Calculate overview stats
    const periodPoints = transactions?.reduce((sum, t) => 
      t.transaction_type === 'award' ? sum + t.points : sum, 0) || 0;
    
    const averageDailyPoints = Math.round(periodPoints / daysInPeriod);

    // Find best day
    const dailyPoints: Record<string, number> = {};
    transactions?.forEach(t => {
      if (t.transaction_type === 'award') {
        const date = t.created_at.split('T')[0];
        dailyPoints[date] = (dailyPoints[date] || 0) + t.points;
      }
    });

    const bestDay = Object.entries(dailyPoints).reduce((best, [date, points]) => 
      points > best.points ? { date, points } : best,
      { date: '', points: 0 }
    );

    // Get total points
    const { data: profile } = await supabase
      .from('profiles')
      .select('points')
      .eq('id', user_id)
      .single();

    // Calculate category breakdown
    const categoryBreakdown: Record<string, { points: number; transactions: number }> = {};
    transactions?.forEach(t => {
      if (t.transaction_type === 'award' && t.category) {
        if (!categoryBreakdown[t.category]) {
          categoryBreakdown[t.category] = { points: 0, transactions: 0 };
        }
        categoryBreakdown[t.category].points += t.points;
        categoryBreakdown[t.category].transactions += 1;
      }
    });

    const categoryBreakdownArray: CategoryBreakdown[] = Object.entries(categoryBreakdown).map(([category, data]) => ({
      category,
      points: data.points,
      percentage: Math.round((data.points / periodPoints) * 100),
      transactions: data.transactions
    }));

    // Get milestones
    const { data: milestones } = await supabase
      .from('decision_milestones')
      .select(`
        milestone_type,
        awarded_at,
        points_awarded,
        decisions!inner(user_id)
      `)
      .eq('decisions.user_id', user_id)
      .order('awarded_at', { ascending: false });

    // Build trends if requested
    let trends;
    if (include_trends) {
      // Generate daily points trend
      const pointsTrend: TimeSeriesData[] = [];
      const currentDate = new Date(startDate);
      
      while (currentDate <= endDate) {
        const dateStr = currentDate.toISOString().split('T')[0];
        pointsTrend.push({
          date: dateStr,
          value: dailyPoints[dateStr] || 0
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }

      // Get streak trend
      const { data: streakHistory } = await supabase
        .from('user_streaks')
        .select('current_streak, updated_at')
        .eq('user_id', user_id)
        .single();

      trends = {
        points_trend: pointsTrend,
        streak_trend: [], // Would need historical streak data
        activity_trend: [] // Would need activity tracking
      };
    }

    // Get transaction history if requested
    let history;
    if (include_history) {
      const historyData = await pointsTransactionService.getUserTransactionHistory(user_id, {
        limit: 50,
        startDate,
        endDate
      });
      history = historyData.transactions;
    }

    const response: DetailedStatsResponse = {
      overview: {
        total_points: profile?.points || 0,
        period_points: periodPoints,
        average_daily_points: averageDailyPoints,
        best_day_points: bestDay.points,
        best_day_date: bestDay.date
      },
      trends,
      breakdown: {
        by_category: categoryBreakdownArray,
        by_action: {
          voting: categoryBreakdown['voting']?.points || 0,
          creating_decisions: categoryBreakdown['creating']?.points || 0,
          receiving_thanks: categoryBreakdown['social']?.points || 0,
          streak_bonuses: categoryBreakdown['streak']?.points || 0,
          milestones: categoryBreakdown['milestone']?.points || 0
        }
      },
      milestones: milestones?.map(m => ({
        type: m.milestone_type,
        achieved_at: m.awarded_at,
        points_awarded: m.points_awarded
      })) || [],
      history
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching detailed stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}