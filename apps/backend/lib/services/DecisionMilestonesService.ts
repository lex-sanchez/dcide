import { supabase } from '../supabase-admin';
import { pointsService } from './PointsService';
import { DecisionEventType } from '@dcide/shared/types/points';

export interface MilestoneCheckResult {
  milestonesReached: DecisionEventType[];
  pointsAwarded: number;
}

export class DecisionMilestonesService {
  /**
   * Check and award milestone points for a decision
   */
  async checkMilestones(decisionId: string): Promise<MilestoneCheckResult> {
    try {
      const decision = await this.getDecisionWithVoteCount(decisionId);
      if (!decision) {
        throw new Error('Decision not found');
      }

      const existingMilestones = await this.getAwardedMilestones(decisionId);
      const milestonesReached: DecisionEventType[] = [];
      let totalPointsAwarded = 0;

      // Check each milestone in order
      const milestoneChecks = [
        { type: 'first_vote' as DecisionEventType, threshold: 1 },
        { type: 'votes_10' as DecisionEventType, threshold: 10 },
        { type: 'votes_50' as DecisionEventType, threshold: 50 }
      ];

      for (const milestone of milestoneChecks) {
        if (
          decision.total_votes >= milestone.threshold &&
          !existingMilestones.includes(milestone.type)
        ) {
          try {
            // Award points to decision creator
            const pointsResult = await pointsService.awardDecisionPoints(
              decision.user_id,
              decisionId,
              milestone.type
            );

            // Record milestone achievement
            await this.recordMilestone(decisionId, milestone.type, pointsResult.transaction_id);
            
            milestonesReached.push(milestone.type);
            totalPointsAwarded += pointsResult.points_awarded;

            console.log(`[Milestone] Decision ${decisionId} reached ${milestone.type} milestone`);
          } catch (error) {
            console.error(`Error awarding ${milestone.type} milestone:`, error);
          }
        }
      }

      return {
        milestonesReached,
        pointsAwarded: totalPointsAwarded
      };
    } catch (error) {
      console.error('Error checking decision milestones:', error);
      throw error;
    }
  }

  /**
   * Get decision with current vote count
   */
  private async getDecisionWithVoteCount(decisionId: string): Promise<any> {
    const { data, error } = await supabase
      .from('decisions')
      .select('id, user_id, total_votes, title')
      .eq('id', decisionId)
      .single();

    if (error) {
      throw new Error(`Failed to fetch decision: ${error.message}`);
    }

    return data;
  }

  /**
   * Get list of milestones already awarded for this decision
   */
  private async getAwardedMilestones(decisionId: string): Promise<DecisionEventType[]> {
    const { data, error } = await supabase
      .from('decision_milestones')
      .select('milestone_type')
      .eq('decision_id', decisionId);

    if (error) {
      console.error('Error fetching awarded milestones:', error);
      return [];
    }

    return data?.map(m => m.milestone_type) || [];
  }

  /**
   * Record a milestone achievement
   */
  private async recordMilestone(
    decisionId: string,
    milestoneType: DecisionEventType,
    transactionId?: string
  ): Promise<void> {
    // Get points awarded for this milestone type
    const pointsAwarded = this.getPointsForMilestone(milestoneType);

    const { error } = await supabase
      .from('decision_milestones')
      .insert({
        decision_id: decisionId,
        milestone_type: milestoneType,
        points_awarded: pointsAwarded,
        transaction_id: transactionId
      });

    if (error) {
      throw new Error(`Failed to record milestone: ${error.message}`);
    }
  }

  /**
   * Get points value for milestone type
   */
  private getPointsForMilestone(milestoneType: DecisionEventType): number {
    switch (milestoneType) {
      case 'first_vote':
        return 3;
      case 'votes_10':
        return 5;
      case 'votes_50':
        return 10;
      case 'created':
        return 2;
      default:
        return 0;
    }
  }

  /**
   * Get milestone statistics for a decision
   */
  async getMilestoneStats(decisionId: string): Promise<any> {
    const { data, error } = await supabase
      .from('decision_milestones')
      .select(`
        milestone_type,
        awarded_at,
        points_awarded
      `)
      .eq('decision_id', decisionId)
      .order('awarded_at');

    if (error) {
      throw new Error(`Failed to fetch milestone stats: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Get user's milestone achievements
   */
  async getUserMilestoneAchievements(userId: string): Promise<any> {
    const { data, error } = await supabase
      .from('decision_milestones')
      .select(`
        milestone_type,
        awarded_at,
        points_awarded,
        decisions (title, id)
      `)
      .eq('decisions.user_id', userId)
      .order('awarded_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch user milestone achievements: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Get overall milestone statistics
   */
  async getOverallMilestoneStats(): Promise<any> {
    const { data, error } = await supabase
      .from('decision_milestones')
      .select('milestone_type')
      .order('awarded_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch overall milestone stats: ${error.message}`);
    }

    // Count milestones by type
    const stats = {
      first_vote: 0,
      votes_10: 0,
      votes_50: 0,
      total: data?.length || 0
    };

    data?.forEach(milestone => {
      if (stats.hasOwnProperty(milestone.milestone_type)) {
        stats[milestone.milestone_type as keyof typeof stats]++;
      }
    });

    return stats;
  }
}

// Export singleton instance
export const decisionMilestonesService = new DecisionMilestonesService();