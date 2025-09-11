import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { pointsService } from '../../../lib/services/PointsService';
import { PointReferenceType, DecisionEventType } from '@dcide/shared/types/points';

const updatePointsSchema = z.object({
  user_id: z.string().uuid(),
  action: z.enum(['vote', 'decision_created', 'decision_milestone', 'thanks_received']),
  reference_id: z.string().uuid(),
  metadata: z.object({
    decision_id: z.string().uuid().optional(),
    vote_id: z.string().uuid().optional(),
    from_user_id: z.string().uuid().optional(),
    milestone_type: z.enum(['first_vote', 'votes_10', 'votes_50']).optional()
  }).optional()
});

/**
 * POST /api/users/points/update
 * Update user points based on actions
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // TODO: Add authentication
    const validationResult = updatePointsSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { user_id, action, reference_id, metadata } = validationResult.data;
    let result;

    switch (action) {
      case 'vote':
        if (!metadata?.vote_id || !metadata?.decision_id) {
          return res.status(400).json({ error: 'vote_id and decision_id required for vote action' });
        }
        result = await pointsService.awardVotePoints(
          user_id,
          metadata.vote_id,
          metadata.decision_id
        );
        break;

      case 'decision_created':
        result = await pointsService.awardDecisionPoints(
          user_id,
          reference_id,
          'created' as DecisionEventType
        );
        break;

      case 'decision_milestone':
        if (!metadata?.milestone_type) {
          return res.status(400).json({ error: 'milestone_type required for milestone action' });
        }
        result = await pointsService.awardDecisionPoints(
          user_id,
          reference_id,
          metadata.milestone_type as DecisionEventType
        );
        break;

      case 'thanks_received':
        if (!metadata?.from_user_id || !metadata?.decision_id) {
          return res.status(400).json({ error: 'from_user_id and decision_id required for thanks action' });
        }
        result = await pointsService.awardThanksPoints(
          user_id,
          metadata.decision_id,
          metadata.from_user_id
        );
        break;

      default:
        return res.status(400).json({ error: 'Invalid action type' });
    }

    if (!result.success) {
      return res.status(400).json({
        error: result.message || 'Failed to award points',
        duplicate: result.message?.includes('already awarded')
      });
    }

    res.json({
      success: true,
      points_awarded: result.points_awarded,
      new_total_points: result.new_total_points,
      transaction_id: result.transaction_id
    });
  } catch (error) {
    console.error('Error updating user points:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}