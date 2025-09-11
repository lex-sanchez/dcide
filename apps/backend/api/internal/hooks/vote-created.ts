import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { pointsHooksService } from '../../../lib/services/PointsHooksService';

const voteCreatedSchema = z.object({
  vote_id: z.string().uuid(),
  user_id: z.string().uuid(),
  decision_id: z.string().uuid(),
  option_id: z.string().uuid()
});

/**
 * POST /api/internal/hooks/vote-created
 * Internal endpoint to be called when a vote is created
 * This should be called from the vote creation API
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // TODO: Add internal API key validation
    // const apiKey = req.headers['x-internal-api-key'];
    // if (apiKey !== process.env.INTERNAL_API_KEY) {
    //   return res.status(401).json({ error: 'Unauthorized' });
    // }

    const validationResult = voteCreatedSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { vote_id, user_id, decision_id, option_id } = validationResult.data;

    // Process the hook asynchronously
    await pointsHooksService.onVoteCreated({
      id: vote_id,
      user_id,
      decision_id,
      option_id
    });

    res.json({ 
      success: true,
      message: 'Vote hook processed successfully'
    });
  } catch (error) {
    console.error('Error processing vote created hook:', error);
    // Return success even if points fail - we don't want to break voting
    res.json({ 
      success: true,
      message: 'Vote hook processed with warnings',
      warning: 'Points processing may have failed'
    });
  }
}