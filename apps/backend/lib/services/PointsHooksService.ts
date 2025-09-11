import { pointsService } from './PointsService';
import { pointsTransactionService, TransactionCategory } from './PointsTransactionService';
import { supabase } from '../supabase-admin';
import { DecisionEventType } from '@dcide/shared/types/points';

export class PointsHooksService {
  /**
   * Hook to be called when a vote is created
   */
  async onVoteCreated(voteData: {
    id: string;
    user_id: string;
    decision_id: string;
    option_id: string;
  }): Promise<void> {
    try {
      console.log(`[PointsHooks] Processing vote creation for user ${voteData.user_id}`);
      
      // Award points for voting
      const voteResult = await pointsService.awardVotePoints(
        voteData.user_id,
        voteData.id,
        voteData.decision_id
      );
      
      if (voteResult.success) {
        console.log(`[PointsHooks] Awarded ${voteResult.points_awarded} points for voting`);
      }
      
      // Check for decision milestones
      await this.checkDecisionMilestones(voteData.decision_id);
      
      // Update user streak (will be handled by streak middleware)
      await this.updateUserStreak(voteData.user_id);
    } catch (error) {
      console.error('[PointsHooks] Error processing vote creation:', error);
      // Don't throw - we don't want to break the vote creation
    }
  }

  /**
   * Hook to be called when a decision is created
   */
  async onDecisionCreated(decisionData: {
    id: string;
    user_id: string;
    title: string;
  }): Promise<void> {
    try {
      console.log(`[PointsHooks] Processing decision creation for user ${decisionData.user_id}`);
      
      const result = await pointsService.awardDecisionPoints(
        decisionData.user_id,
        decisionData.id,
        'created' as DecisionEventType
      );
      
      if (result.success) {
        console.log(`[PointsHooks] Awarded ${result.points_awarded} points for creating decision`);
      }
    } catch (error) {
      console.error('[PointsHooks] Error processing decision creation:', error);
    }
  }

  /**
   * Hook to be called when thanks is given
   */
  async onThanksGiven(thanksData: {
    from_user_id: string;
    decision_id: string;
    voter_user_ids: string[];
  }): Promise<void> {
    try {
      console.log(`[PointsHooks] Processing thanks from user ${thanksData.from_user_id}`);
      
      // Award points to each voter who received thanks
      for (const voterId of thanksData.voter_user_ids) {
        try {
          const result = await pointsService.awardThanksPoints(
            voterId,
            thanksData.decision_id,
            thanksData.from_user_id
          );
          
          if (result.success) {
            console.log(`[PointsHooks] Awarded ${result.points_awarded} points to voter ${voterId} for receiving thanks`);
          }
        } catch (error) {
          console.error(`[PointsHooks] Error awarding thanks points to ${voterId}:`, error);
        }
      }
    } catch (error) {
      console.error('[PointsHooks] Error processing thanks:', error);
    }
  }

  /**
   * Check if a decision has reached any milestones
   */
  private async checkDecisionMilestones(decisionId: string): Promise<void> {
    try {
      // Get decision details including owner
      const { data: decision, error } = await supabase
        .from('decisions')
        .select('id, user_id, total_votes')
        .eq('id', decisionId)
        .single();

      if (error || !decision) {
        console.error('[PointsHooks] Error fetching decision for milestone check:', error);
        return;
      }

      // Check which milestone was reached
      const milestone = await pointsService.checkDecisionMilestone(decisionId);
      
      if (milestone) {
        // Award milestone points to decision creator
        const result = await pointsService.awardDecisionPoints(
          decision.user_id,
          decisionId,
          milestone
        );
        
        if (result.success) {
          console.log(`[PointsHooks] Awarded ${result.points_awarded} points for ${milestone} milestone`);
          
          // Track milestone in decision_milestones table
          await this.trackDecisionMilestone(decisionId, milestone, result.points_awarded, result.transaction_id);
        }
      }
    } catch (error) {
      console.error('[PointsHooks] Error checking decision milestones:', error);
    }
  }

  /**
   * Track a decision milestone achievement
   */
  private async trackDecisionMilestone(
    decisionId: string,
    milestoneType: DecisionEventType,
    pointsAwarded: number,
    transactionId: string
  ): Promise<void> {
    try {
      await supabase
        .from('decision_milestones')
        .insert({
          decision_id: decisionId,
          milestone_type: milestoneType,
          points_awarded: pointsAwarded,
          transaction_id: transactionId
        });
    } catch (error) {
      console.error('[PointsHooks] Error tracking decision milestone:', error);
    }
  }

  /**
   * Update user streak information
   */
  private async updateUserStreak(userId: string): Promise<void> {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Get current user streak info
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('current_streak, longest_streak, last_vote_date')
        .eq('id', userId)
        .single();

      if (error || !profile) {
        console.error('[PointsHooks] Error fetching user profile for streak update:', error);
        return;
      }

      // If already voted today, no update needed
      if (profile.last_vote_date === today) {
        return;
      }

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      let newStreak = 1;
      
      // Check if this continues a streak
      if (profile.last_vote_date === yesterdayStr) {
        newStreak = profile.current_streak + 1;
      }

      const newLongestStreak = Math.max(profile.longest_streak || 0, newStreak);

      // Update profile with new streak info
      await supabase
        .from('profiles')
        .update({
          current_streak: newStreak,
          longest_streak: newLongestStreak,
          last_vote_date: today
        })
        .eq('id', userId);

      console.log(`[PointsHooks] Updated streak for user ${userId}: ${newStreak} days`);

      // Update user_streaks table if it exists
      await this.updateUserStreaksTable(userId, newStreak, newLongestStreak, today);
    } catch (error) {
      console.error('[PointsHooks] Error updating user streak:', error);
    }
  }

  /**
   * Update the user_streaks table
   */
  private async updateUserStreaksTable(
    userId: string,
    currentStreak: number,
    longestStreak: number,
    activityDate: string
  ): Promise<void> {
    try {
      // Try to update existing record
      const { error: updateError } = await supabase
        .from('user_streaks')
        .update({
          current_streak: currentStreak,
          longest_streak: longestStreak,
          last_activity_date: activityDate,
          total_streak_days: supabase.raw('total_streak_days + 1'),
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId);

      // If no record exists, create one
      if (updateError) {
        await supabase
          .from('user_streaks')
          .insert({
            user_id: userId,
            current_streak: currentStreak,
            longest_streak: longestStreak,
            last_activity_date: activityDate,
            total_streak_days: 1
          });
      }
    } catch (error) {
      console.error('[PointsHooks] Error updating user_streaks table:', error);
    }
  }

  /**
   * Hook to be called periodically to check for broken streaks
   */
  async checkBrokenStreaks(): Promise<void> {
    try {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      // Find users who had a streak but didn't vote yesterday
      const { data: users, error } = await supabase
        .from('profiles')
        .select('id, current_streak')
        .gt('current_streak', 0)
        .lt('last_vote_date', yesterdayStr);

      if (error) {
        console.error('[PointsHooks] Error finding broken streaks:', error);
        return;
      }

      // Reset streaks for users who broke them
      for (const user of users || []) {
        await supabase
          .from('profiles')
          .update({ current_streak: 0 })
          .eq('id', user.id);

        await supabase
          .from('user_streaks')
          .update({ 
            current_streak: 0,
            streak_broken_date: new Date().toISOString().split('T')[0]
          })
          .eq('user_id', user.id);

        console.log(`[PointsHooks] Reset streak for user ${user.id}`);
      }
    } catch (error) {
      console.error('[PointsHooks] Error checking broken streaks:', error);
    }
  }
}

// Export singleton instance
export const pointsHooksService = new PointsHooksService();