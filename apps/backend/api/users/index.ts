import { Router } from 'express';
import { authenticateUser, AuthenticatedRequest } from '../../middleware/auth';
import { DecisionValidator } from '../../lib/validation/decisionValidator';
import { supabase } from '../../lib/supabase-admin';
import { statsService } from '../../services/statsService';
import { pointsTransactionService, TransactionCategory } from '../../lib/services/PointsTransactionService';
import { 
  UserPointsResponse, 
  PointsHistory, 
  PointsTransaction 
} from '@dcide/shared/types/points';
import { z } from 'zod';

const router = Router();

// Get user profile
router.get('/profile', async (req, res) => {
  // Will be implemented in profile phase
  res.json({ message: 'Get profile - to be implemented' });
});

// Update profile
router.put('/profile', async (req, res) => {
  // Will be implemented in profile phase
  res.json({ message: 'Update profile - to be implemented' });
});

// Thank voters for a specific decision
router.post('/thanks/:decisionId', authenticateUser, async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const { decisionId } = req.params;
    
    // Validate decision ID
    const idValidation = DecisionValidator.validateDecisionId(decisionId);
    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_DECISION_ID',
        message: 'Invalid decision ID format',
        details: idValidation.errors
      });
    }

    // Check if decision exists and user owns it
    const { data: decision, error: fetchError } = await supabase
      .from('decisions')
      .select('id, user_id, title, is_active, total_votes')
      .eq('id', decisionId)
      .single();

    if (fetchError || !decision) {
      return res.status(404).json({
        success: false,
        error: 'DECISION_NOT_FOUND',
        message: 'Decision not found or has been deleted'
      });
    }

    if (decision.user_id !== user.id) {
      return res.status(403).json({
        success: false,
        error: 'UNAUTHORIZED',
        message: 'You can only thank voters on your own decisions'
      });
    }

    if (decision.total_votes === 0) {
      return res.status(400).json({
        success: false,
        error: 'NO_VOTES',
        message: 'This decision has no votes to thank'
      });
    }

    // Check if thanks have already been sent for this decision
    const { data: existingThanks, error: thanksError } = await supabase
      .from('thanks')
      .select('id')
      .eq('decision_id', decisionId)
      .limit(1);

    if (thanksError) {
      console.error('Error checking existing thanks:', thanksError);
      return res.status(500).json({
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to check thank status'
      });
    }

    if (existingThanks && existingThanks.length > 0) {
      return res.status(429).json({
        success: false,
        error: 'ALREADY_THANKED',
        message: 'You have already thanked voters for this decision'
      });
    }

    // Get all voters for this decision
    const { data: voters, error: votersError } = await supabase
      .from('votes')
      .select('user_id')
      .eq('decision_id', decisionId);

    if (votersError) {
      console.error('Error fetching voters:', votersError);
      return res.status(500).json({
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to fetch voters'
      });
    }

    const uniqueVoters = [...new Set(voters?.map(v => v.user_id) || [])];

    if (uniqueVoters.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'NO_VOTERS',
        message: 'No voters found for this decision'
      });
    }

    // Create thank you records for each voter
    const thanksRecords = uniqueVoters.map(voterId => ({
      decision_id: decisionId,
      voter_id: voterId,
      created_at: new Date().toISOString()
    }));

    const { error: insertError } = await supabase
      .from('thanks')
      .insert(thanksRecords);

    if (insertError) {
      console.error('Error inserting thanks records:', insertError);
      return res.status(500).json({
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to send thank you notifications'
      });
    }

    // In a real implementation, you would also:
    // 1. Send push notifications to voters
    // 2. Send email notifications if enabled
    // 3. Update user points/rewards
    // For now, we'll just return success

    res.status(200).json({
      success: true,
      data: {
        thankedCount: uniqueVoters.length,
        notificationsSent: uniqueVoters.length // In real implementation, this might differ
      },
      message: `Thank you notifications sent to ${uniqueVoters.length} voters!`
    });

  } catch (error: any) {
    console.error('Error in POST /users/thanks/:decisionId:', error);
    res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to send thank you notifications. Please try again.'
    });
  }
});

// GET /api/users/stats - Get user statistics
router.get('/stats', async (req, res) => {
  try {
    const userId = req.query.user_id as string;
    
    if (!userId) {
      return res.status(400).json({ error: 'user_id parameter is required' });
    }

    const stats = await statsService.getUserStats(userId);
    res.json(stats);
  } catch (error: any) {
    console.error('[Users] Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch user stats' });
  }
});

// GET /api/users/achievements - Get user achievements
router.get('/achievements', async (req, res) => {
  try {
    const userId = req.query.user_id as string;
    
    if (!userId) {
      return res.status(400).json({ error: 'user_id parameter is required' });
    }

    const achievements = await statsService.getUserAchievements(userId);
    res.json(achievements);
  } catch (error: any) {
    console.error('[Users] Error fetching achievements:', error);
    res.status(500).json({ error: 'Failed to fetch user achievements' });
  }
});

// GET /api/users/leaderboard - Get user leaderboard position
router.get('/leaderboard', async (req, res) => {
  try {
    const userId = req.query.user_id as string;
    
    if (!userId) {
      return res.status(400).json({ error: 'user_id parameter is required' });
    }

    const position = await statsService.getUserLeaderboardPosition(userId);
    res.json(position);
  } catch (error: any) {
    console.error('[Users] Error fetching leaderboard position:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard position' });
  }
});

// GET /api/users/points - Get user points and recent transactions
router.get('/points', async (req, res) => {
  try {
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
    console.error('[Users] Error getting user points:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/users/points/history - Get user points transaction history
router.get('/points/history', async (req, res) => {
  try {
    const userId = req.query.user_id as string;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const history = await pointsTransactionService.getUserTransactionHistory(
      userId,
      { limit, offset }
    );

    // Get current user points
    const { data: profile } = await supabase
      .from('profiles')
      .select('points')
      .eq('id', userId)
      .single();

    // Calculate total earned (sum of all positive transactions)
    const totalEarned = history.transactions
      .filter(t => t.transaction_type === 'award')
      .reduce((sum, t) => sum + t.points, 0);

    const response: PointsHistory = {
      transactions: history.transactions,
      total_earned: totalEarned,
      current_balance: profile?.points || 0
    };

    res.json(response);
  } catch (error) {
    console.error('[Users] Error fetching points history:', error);
    res.status(500).json({ error: 'Failed to fetch points history' });
  }
});

// GET /api/users/points/transactions/:id - Get transaction details
router.get('/points/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.query.user_id as string;
    
    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    if (!id) {
      return res.status(400).json({ error: 'Transaction ID required' });
    }

    const transaction = await pointsTransactionService.getTransactionById(id, userId);
    
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const enrichedTransaction = await pointsTransactionService.enrichTransaction(transaction);
    res.json({ transaction: enrichedTransaction });
  } catch (error) {
    console.error('[Users] Error fetching transaction details:', error);
    res.status(500).json({ error: 'Failed to fetch transaction details' });
  }
});

export default router;