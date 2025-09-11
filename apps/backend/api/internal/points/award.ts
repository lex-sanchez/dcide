import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { 
  AwardPointsRequest, 
  AwardPointsResponse,
  PointReferenceType
} from '@dcide/shared/types/points';
import { pointsService } from '../../../lib/services/PointsService';

const awardPointsSchema = z.object({
  user_id: z.string().uuid(),
  points: z.number().int().min(1).max(100),
  reason: z.string().min(1).max(200),
  reference_id: z.string().uuid().optional(),
  reference_type: z.enum(['vote', 'decision', 'streak', 'thanks', 'milestone']).optional()
});

/**
 * POST /api/internal/points/award
 * Internal endpoint for awarding points (used by backend services)
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // TODO: Add internal authentication (API key or service token)
    const internalToken = req.headers.authorization;
    if (!internalToken || !internalToken.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Internal authentication required' });
    }

    // For now, just check for a simple token
    const token = internalToken.replace('Bearer ', '');
    if (token !== process.env.INTERNAL_API_SECRET) {
      return res.status(401).json({ error: 'Invalid internal token' });
    }

    // Validate request body
    const validationResult = awardPointsSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { user_id, points, reason, reference_id, reference_type } = validationResult.data;

    // Award points using the existing service
    const result = await pointsService.awardPoints(
      user_id,
      points,
      reason,
      reference_id,
      reference_type as PointReferenceType
    );

    if (!result.success) {
      return res.status(400).json({
        error: result.message || 'Failed to award points'
      });
    }

    const response: AwardPointsResponse = {
      success: true,
      new_balance: result.new_total_points,
      transaction_id: result.transaction_id
    };

    res.json(response);
  } catch (error) {
    console.error('Error awarding points:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}