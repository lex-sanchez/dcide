import { supabase } from '../supabase-admin';
import { 
  IPointsService, 
  PointsCalculation, 
  PointsAwardResult, 
  PointsHistory, 
  StreakInfo,
  DecisionEventType,
  PointReferenceType,
  POINTS_CONFIG,
  MILESTONE_THRESHOLDS,
  PointsTransaction
} from '@dcide/shared/types/points';

export class PointsService implements IPointsService {
  /**
   * Calculate points for a vote action
   */
  async calculateVotePoints(userId: string, isStreakBonus: boolean = false): Promise<PointsCalculation> {
    let basePoints = POINTS_CONFIG.VOTE_CAST;
    let bonusPoints = 0;
    const reasons: string[] = ['Voted on decision'];

    // Add streak bonus if applicable
    if (isStreakBonus) {
      const streakInfo = await this.getStreakInfo(userId);
      const streakBonus = this.calculateStreakBonus(streakInfo.current_streak);
      if (streakBonus > 0) {
        bonusPoints += streakBonus;
        reasons.push(`Daily streak bonus (Day ${streakInfo.current_streak})`);
      }
    }

    return {
      base_points: basePoints,
      bonus_points: bonusPoints,
      total_points: basePoints + bonusPoints,
      reason: reasons.join(' + ')
    };
  }

  /**
   * Calculate points for decision-related events
   */
  async calculateDecisionPoints(decisionId: string, eventType: DecisionEventType): Promise<PointsCalculation> {
    let basePoints = 0;
    let reason = '';

    switch (eventType) {
      case 'created':
        basePoints = POINTS_CONFIG.CREATE_DECISION;
        reason = 'Created a decision';
        break;
      case 'first_vote':
        basePoints = POINTS_CONFIG.DECISION_FIRST_VOTE;
        reason = 'Decision received first vote';
        break;
      case 'votes_10':
        basePoints = POINTS_CONFIG.DECISION_VOTES_10;
        reason = 'Decision reached 10 votes';
        break;
      case 'votes_50':
        basePoints = POINTS_CONFIG.DECISION_VOTES_50;
        reason = 'Decision reached 50 votes';
        break;
      default:
        throw new Error(`Unknown decision event type: ${eventType}`);
    }

    return {
      base_points: basePoints,
      bonus_points: 0,
      total_points: basePoints,
      reason
    };
  }

  /**
   * Calculate streak bonus points
   */
  calculateStreakBonus(currentStreak: number): number {
    if (currentStreak === 0) return 0;
    
    let bonus = 0;
    
    // Daily streak bonus (capped at 7)
    const dailyBonus = Math.min(currentStreak, POINTS_CONFIG.VOTE_STREAK_DAILY_MAX);
    bonus += dailyBonus;
    
    // Weekly streak bonus
    if (currentStreak === 7) {
      bonus += POINTS_CONFIG.WEEKLY_STREAK_BONUS;
    }
    
    // Monthly streak bonus
    if (currentStreak === 30) {
      bonus += POINTS_CONFIG.MONTHLY_STREAK_BONUS;
    }
    
    return bonus;
  }

  /**
   * Award points to a user with transaction logging
   */
  async awardPoints(
    userId: string, 
    points: number, 
    reason: string, 
    referenceId?: string, 
    referenceType?: PointReferenceType,
    eventType?: DecisionEventType
  ): Promise<PointsAwardResult> {
    try {
      // Validate points
      if (!await this.validatePointsAward(userId, points)) {
        throw new Error('Invalid points award');
      }

      // Check for duplicate award if reference provided
      if (referenceId && referenceType) {
        const isDuplicate = await this.checkDuplicateAward(userId, referenceId, referenceType, eventType);
        if (isDuplicate) {
          return {
            success: false,
            points_awarded: 0,
            new_total_points: await this.getUserCurrentPoints(userId),
            transaction_id: '',
            message: 'Points already awarded for this action'
          };
        }
      }

      // Start transaction-like operations
      // 1. First get current points
      const { data: currentProfile, error: fetchError } = await supabase
        .from('profiles')
        .select('points')
        .eq('id', userId)
        .single();

      if (fetchError || !currentProfile) {
        throw new Error(`Failed to fetch user profile: ${fetchError?.message}`);
      }

      // 2. Update user points
      const newPoints = currentProfile.points + points;
      const { data: updateResult, error: updateError } = await supabase
        .from('profiles')
        .update({ 
          points: newPoints,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select('points')
        .single();

      if (updateError || !updateResult) {
        throw new Error(`Failed to update user points: ${updateError?.message}`);
      }

      // 3. Log transaction
      const { data: transaction, error: transactionError } = await supabase
        .from('points_transactions')
        .insert({
          user_id: userId,
          points,
          reason,
          reference_id: referenceId || null,
          reference_type: referenceType || null,
          event_type: eventType || null
        })
        .select('id')
        .single();

      if (transactionError || !transaction) {
        // Rollback points update
        await supabase
          .from('profiles')
          .update({ 
            points: currentProfile.points,
            updated_at: new Date().toISOString()
          })
          .eq('id', userId);
        
        throw new Error(`Failed to log points transaction: ${transactionError?.message}`);
      }

      console.log(`[PointsService] Awarded ${points} points to user ${userId} for: ${reason}`);

      return {
        success: true,
        points_awarded: points,
        new_total_points: updateResult.points,
        transaction_id: transaction.id
      };
    } catch (error) {
      console.error('[PointsService] Error awarding points:', error);
      throw error;
    }
  }

  /**
   * Award points for voting
   */
  async awardVotePoints(userId: string, voteId: string, decisionId: string): Promise<PointsAwardResult> {
    try {
      // Calculate points including potential streak bonus
      const calculation = await this.calculateVotePoints(userId, true);
      
      // Check if user is first voter for bonus
      const { data: voteCount } = await supabase
        .from('votes')
        .select('id', { count: 'exact' })
        .eq('decision_id', decisionId);
      
      let totalPoints = calculation.total_points;
      let reason = calculation.reason;
      
      if (voteCount && voteCount.length === 1) {
        totalPoints += POINTS_CONFIG.FIRST_VOTER_BONUS;
        reason += ' + First voter bonus';
      }
      
      // Award the points
      return await this.awardPoints(
        userId, 
        totalPoints, 
        reason, 
        voteId, 
        'vote'
      );
    } catch (error) {
      console.error('[PointsService] Error awarding vote points:', error);
      throw error;
    }
  }

  /**
   * Award points for decision events
   */
  async awardDecisionPoints(userId: string, decisionId: string, eventType: DecisionEventType): Promise<PointsAwardResult> {
    try {
      const calculation = await this.calculateDecisionPoints(decisionId, eventType);
      
      return await this.awardPoints(
        userId,
        calculation.total_points,
        calculation.reason,
        decisionId,
        eventType === 'created' ? 'decision' : 'milestone',
        eventType
      );
    } catch (error) {
      console.error('[PointsService] Error awarding decision points:', error);
      throw error;
    }
  }

  /**
   * Award points for receiving thanks
   */
  async awardThanksPoints(userId: string, decisionId: string, fromUserId: string): Promise<PointsAwardResult> {
    try {
      const reason = 'Received thanks from decision creator';
      
      return await this.awardPoints(
        userId,
        POINTS_CONFIG.RECEIVE_THANKS,
        reason,
        `${decisionId}_${fromUserId}`,
        'thanks'
      );
    } catch (error) {
      console.error('[PointsService] Error awarding thanks points:', error);
      throw error;
    }
  }

  /**
   * Validate that points can be awarded
   */
  async validatePointsAward(userId: string, points: number): Promise<boolean> {
    // Check points are positive
    if (points <= 0) {
      console.error('[PointsService] Invalid points amount:', points);
      return false;
    }

    // Check user exists
    const { data: user, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();

    if (error || !user) {
      console.error('[PointsService] User not found:', userId);
      return false;
    }

    return true;
  }

  /**
   * Check if points have already been awarded for this action
   */
  async checkDuplicateAward(
    userId: string, 
    referenceId: string, 
    referenceType: PointReferenceType,
    eventType?: DecisionEventType
  ): Promise<boolean> {
    const query = supabase
      .from('points_transactions')
      .select('id')
      .eq('user_id', userId)
      .eq('reference_id', referenceId)
      .eq('reference_type', referenceType);

    if (eventType) {
      query.eq('event_type', eventType);
    }

    const { data, error } = await query.single();

    // If we found a record, it's a duplicate
    return !error && !!data;
  }

  /**
   * Get user's current points balance
   */
  async getUserCurrentPoints(userId: string): Promise<number> {
    const { data, error } = await supabase
      .from('profiles')
      .select('points')
      .eq('id', userId)
      .single();

    if (error || !data) {
      console.error('[PointsService] Error getting user points:', error);
      return 0;
    }

    return data.points;
  }

  /**
   * Get user's points transaction history
   */
  async getPointsHistory(userId: string, limit: number = 50): Promise<PointsHistory> {
    const { data: transactions, error: transactionsError } = await supabase
      .from('points_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (transactionsError) {
      console.error('[PointsService] Error getting points history:', transactionsError);
      throw transactionsError;
    }

    const currentBalance = await this.getUserCurrentPoints(userId);
    
    // Calculate total earned
    const totalEarned = transactions?.reduce((sum, t) => sum + t.points, 0) || 0;

    return {
      transactions: (transactions || []) as PointsTransaction[],
      total_earned: totalEarned,
      current_balance: currentBalance
    };
  }

  /**
   * Get user's streak information
   */
  async getStreakInfo(userId: string): Promise<StreakInfo> {
    const { data, error } = await supabase
      .from('profiles')
      .select('current_streak, longest_streak, last_vote_date')
      .eq('id', userId)
      .single();

    if (error || !data) {
      console.error('[PointsService] Error getting streak info:', error);
      return {
        current_streak: 0,
        longest_streak: 0,
        last_vote_date: null,
        streak_bonus_earned: false
      };
    }

    // Check if streak bonus already earned today
    const today = new Date().toISOString().split('T')[0];
    const streakBonusEarned = data.last_vote_date === today;

    return {
      current_streak: data.current_streak,
      longest_streak: data.longest_streak,
      last_vote_date: data.last_vote_date,
      streak_bonus_earned: streakBonusEarned
    };
  }

  /**
   * Check if a decision has reached a milestone
   */
  async checkDecisionMilestone(decisionId: string): Promise<DecisionEventType | null> {
    const { data: decision, error } = await supabase
      .from('decisions')
      .select('total_votes')
      .eq('id', decisionId)
      .single();

    if (error || !decision) {
      console.error('[PointsService] Error checking decision milestone:', error);
      return null;
    }

    const voteCount = decision.total_votes;

    // Check milestones in descending order
    if (voteCount >= MILESTONE_THRESHOLDS.VOTES_50) {
      // Check if already awarded
      const hasAward = await this.checkDuplicateAward('', decisionId, 'milestone', 'votes_50');
      if (!hasAward) return 'votes_50';
    }

    if (voteCount >= MILESTONE_THRESHOLDS.VOTES_10) {
      const hasAward = await this.checkDuplicateAward('', decisionId, 'milestone', 'votes_10');
      if (!hasAward) return 'votes_10';
    }

    if (voteCount >= MILESTONE_THRESHOLDS.FIRST_VOTE) {
      const hasAward = await this.checkDuplicateAward('', decisionId, 'milestone', 'first_vote');
      if (!hasAward) return 'first_vote';
    }

    return null;
  }
}

// Export singleton instance
export const pointsService = new PointsService();