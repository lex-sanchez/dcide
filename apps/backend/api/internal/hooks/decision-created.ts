import { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { pointsHooksService } from '../../../lib/services/PointsHooksService';

const decisionCreatedSchema = z.object({
  decision_id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string()
});

/**
 * POST /api/internal/hooks/decision-created
 * Internal endpoint to be called when a decision is created
 * This should be called from the decision creation API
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

    const validationResult = decisionCreatedSchema.safeParse(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: validationResult.error.errors
      });
    }

    const { decision_id, user_id, title } = validationResult.data;

    // Process the hook asynchronously
    await pointsHooksService.onDecisionCreated({
      id: decision_id,
      user_id,
      title
    });

    res.json({ 
      success: true,
      message: 'Decision hook processed successfully'
    });
  } catch (error) {
    console.error('Error processing decision created hook:', error);
    // Return success even if points fail - we don't want to break decision creation
    res.json({ 
      success: true,
      message: 'Decision hook processed with warnings',
      warning: 'Points processing may have failed'
    });
  }
}