import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { supabase } from '../../lib/supabase-admin';

const achievementsSchema = z.object({
  user_id: z.string().uuid()
});

export interface Achievement {
  id: string;
  type: string;
  name: string;
  description: string;
  icon: string;
  earned_at?: string;
  progress?: number;
  target?: number;
  points_awarded?: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface AchievementsResponse {
  earned: Achievement[];
  in_progress: Achievement[];
  locked: Achievement[];
  total_earned: number;
  total_points_from_achievements: number;
}

// Define all possible achievements
const ACHIEVEMENTS_DEFINITIONS: Achievement[] = [
  {
    id: 'first_vote',
    type: 'voting',
    name: 'First Vote',
    description: 'Cast your first vote',
    icon: '🗳️',
    rarity: 'common'
  },
  {
    id: 'votes_10',
    type: 'voting',
    name: 'Active Voter',
    description: 'Cast 10 votes',
    icon: '✅',
    rarity: 'common'
  },
  {
    id: 'votes_50',
    type: 'voting',
    name: 'Decision Maker',
    description: 'Cast 50 votes',
    icon: '🎯',
    rarity: 'rare'
  },
  {
    id: 'votes_100',
    type: 'voting',
    name: 'Voice of Reason',
    description: 'Cast 100 votes',
    icon: '🎙️',
    rarity: 'epic'
  },
  {
    id: 'streak_7',
    type: 'streak',
    name: 'Week Warrior',
    description: 'Maintain a 7-day voting streak',
    icon: '🔥',
    rarity: 'common'
  },
  {
    id: 'streak_30',
    type: 'streak',
    name: 'Monthly Master',
    description: 'Maintain a 30-day voting streak',
    icon: '🌟',
    rarity: 'rare'
  },
  {
    id: 'streak_100',
    type: 'streak',
    name: 'Century Streak',
    description: 'Maintain a 100-day voting streak',
    icon: '💯',
    rarity: 'legendary'
  },
  {
    id: 'first_decision',
    type: 'creating',
    name: 'Decision Creator',
    description: 'Create your first decision',
    icon: '💡',
    rarity: 'common'
  },
  {
    id: 'popular_decision',
    type: 'creating',
    name: 'Popular Choice',
    description: 'Have a decision reach 10 votes',
    icon: '📈',
    rarity: 'rare'
  },
  {
    id: 'viral_decision',
    type: 'creating',
    name: 'Going Viral',
    description: 'Have a decision reach 50 votes',
    icon: '🚀',
    rarity: 'epic'
  },
  {
    id: 'thanks_received_5',
    type: 'social',
    name: 'Appreciated',
    description: 'Receive thanks from 5 decision creators',
    icon: '🙏',
    rarity: 'common'
  },
  {
    id: 'points_100',
    type: 'points',
    name: 'Point Collector',
    description: 'Earn 100 total points',
    icon: '🏆',
    rarity: 'common'
  },
  {
    id: 'points_1000',
    type: 'points',
    name: 'Point Master',
    description: 'Earn 1,000 total points',
    icon: '👑',
    rarity: 'rare'
  },
  {
    id: 'points_10000',
    type: 'points',
    name: 'Point Legend',
    description: 'Earn 10,000 total points',
    icon: '🌟',
    rarity: 'legendary'
  }
];

/**
 * GET /api/users/achievements
 * Get user achievements and progress
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const validationResult = achievementsSchema.safeParse(req.query);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        details: validationResult.error.errors
      });
    }

    const { user_id } = validationResult.data;

    // Get user stats
    const { data: profile } = await supabase
      .from('profiles')
      .select('points, current_streak, longest_streak')
      .eq('id', user_id)
      .single();

    if (!profile) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get voting stats
    const { count: votesCount } = await supabase
      .from('votes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user_id);

    // Get decision stats
    const { count: decisionsCount } = await supabase
      .from('decisions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user_id);

    // Get popular decisions
    const { data: popularDecisions } = await supabase
      .from('decisions')
      .select('id, total_votes')
      .eq('user_id', user_id)
      .gte('total_votes', 10);

    const viralDecisions = popularDecisions?.filter(d => d.total_votes >= 50) || [];

    // Get thanks received
    const { count: thanksCount } = await supabase
      .from('thanks')
      .select('*', { count: 'exact', head: true })
      .in('decision_id', 
        supabase.from('decisions').select('id').eq('user_id', user_id)
      );

    // Get achievement transactions for points awarded
    const { data: achievementTransactions } = await supabase
      .from('points_transactions')
      .select('points, reference_type, event_type, created_at')
      .eq('user_id', user_id)
      .eq('reference_type', 'milestone');

    const totalAchievementPoints = achievementTransactions?.reduce((sum, t) => sum + t.points, 0) || 0;

    // Build achievement status
    const earned: Achievement[] = [];
    const inProgress: Achievement[] = [];
    const locked: Achievement[] = [];

    ACHIEVEMENTS_DEFINITIONS.forEach(achievement => {
      let isEarned = false;
      let progress = 0;
      let target = 0;
      let earnedAt: string | undefined;

      switch (achievement.id) {
        case 'first_vote':
          isEarned = (votesCount || 0) >= 1;
          progress = Math.min(votesCount || 0, 1);
          target = 1;
          break;
        case 'votes_10':
          isEarned = (votesCount || 0) >= 10;
          progress = Math.min(votesCount || 0, 10);
          target = 10;
          break;
        case 'votes_50':
          isEarned = (votesCount || 0) >= 50;
          progress = Math.min(votesCount || 0, 50);
          target = 50;
          break;
        case 'votes_100':
          isEarned = (votesCount || 0) >= 100;
          progress = Math.min(votesCount || 0, 100);
          target = 100;
          break;
        case 'streak_7':
          isEarned = profile.longest_streak >= 7;
          progress = Math.min(profile.current_streak, 7);
          target = 7;
          break;
        case 'streak_30':
          isEarned = profile.longest_streak >= 30;
          progress = Math.min(profile.current_streak, 30);
          target = 30;
          break;
        case 'streak_100':
          isEarned = profile.longest_streak >= 100;
          progress = Math.min(profile.current_streak, 100);
          target = 100;
          break;
        case 'first_decision':
          isEarned = (decisionsCount || 0) >= 1;
          progress = Math.min(decisionsCount || 0, 1);
          target = 1;
          break;
        case 'popular_decision':
          isEarned = (popularDecisions?.length || 0) >= 1;
          progress = popularDecisions?.length || 0;
          target = 1;
          break;
        case 'viral_decision':
          isEarned = viralDecisions.length >= 1;
          progress = viralDecisions.length;
          target = 1;
          break;
        case 'thanks_received_5':
          isEarned = (thanksCount || 0) >= 5;
          progress = Math.min(thanksCount || 0, 5);
          target = 5;
          break;
        case 'points_100':
          isEarned = profile.points >= 100;
          progress = Math.min(profile.points, 100);
          target = 100;
          break;
        case 'points_1000':
          isEarned = profile.points >= 1000;
          progress = Math.min(profile.points, 1000);
          target = 1000;
          break;
        case 'points_10000':
          isEarned = profile.points >= 10000;
          progress = Math.min(profile.points, 10000);
          target = 10000;
          break;
      }

      const achievementData = {
        ...achievement,
        progress,
        target,
        earned_at: earnedAt
      };

      if (isEarned) {
        earned.push(achievementData);
      } else if (progress > 0) {
        inProgress.push(achievementData);
      } else {
        locked.push(achievementData);
      }
    });

    const response: AchievementsResponse = {
      earned,
      in_progress: inProgress,
      locked,
      total_earned: earned.length,
      total_points_from_achievements: totalAchievementPoints
    };

    res.json(response);
  } catch (error) {
    console.error('Error fetching achievements:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}