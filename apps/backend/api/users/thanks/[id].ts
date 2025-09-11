import { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '../../../lib/supabase-admin';
import { 
  pointsTransactionService, 
  TransactionCategory, 
  TransactionType 
} from '../../../lib/services/PointsTransactionService';

/**
 * POST /api/users/thanks/[id]
 * Thank all voters on a decision (decision creator only)
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id: decisionId } = req.query;
    
    // TODO: Add authentication middleware
    const userId = req.query.user_id as string;
    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    if (!decisionId || typeof decisionId !== 'string') {
      return res.status(400).json({ error: 'Decision ID required' });
    }

    // Verify user owns this decision
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .select('id, user_id, title, total_votes')
      .eq('id', decisionId)
      .single();

    if (decisionError || !decision) {
      return res.status(404).json({ error: 'Decision not found' });
    }

    if (decision.user_id !== userId) {
      return res.status(403).json({ error: 'Only decision creators can thank voters' });
    }

    if (decision.total_votes === 0) {
      return res.status(400).json({ error: 'No votes to thank yet' });
    }

    // Check if already thanked voters for this decision
    const { data: existingThanks, error: thanksError } = await supabase
      .from('thanks')
      .select('id')
      .eq('from_user_id', userId)
      .eq('decision_id', decisionId)
      .single();

    if (existingThanks) {
      return res.status(409).json({ error: 'You have already thanked voters for this decision' });
    }

    // Get all unique voters for this decision
    const { data: voters, error: votersError } = await supabase
      .from('votes')
      .select('user_id, profiles!votes_user_id_fkey(username)')
      .eq('decision_id', decisionId);

    if (votersError) {
      throw new Error(`Failed to fetch voters: ${votersError.message}`);
    }

    if (!voters || voters.length === 0) {
      return res.status(400).json({ error: 'No voters found for this decision' });
    }

    // Remove duplicates (in case of multiple votes per user)
    const uniqueVoters = voters.reduce((acc, vote) => {
      if (!acc.some(v => v.user_id === vote.user_id)) {
        acc.push(vote);
      }
      return acc;
    }, [] as typeof voters);

    // Create thanks record
    const { data: thanksRecord, error: insertThanksError } = await supabase
      .from('thanks')
      .insert({
        from_user_id: userId,
        decision_id: decisionId
      })
      .select('id')
      .single();

    if (insertThanksError || !thanksRecord) {
      throw new Error(`Failed to create thanks record: ${insertThanksError?.message}`);
    }

    // Award points to all voters
    let pointsAwarded = 0;
    let votersRewarded = 0;
    const errors: string[] = [];

    for (const voter of uniqueVoters) {
      try {
        // Award 5 points for receiving thanks
        const transaction = await pointsTransactionService.logTransaction({
          userId: voter.user_id,
          points: 5,
          reason: `Received thanks from decision creator`,
          referenceId: thanksRecord.id,
          referenceType: 'thanks',
          category: TransactionCategory.SOCIAL,
          transactionType: TransactionType.AWARD,
          metadata: {
            decision_id: decisionId,
            decision_title: decision.title,
            from_user_id: userId,
            thanks_type: 'voter_appreciation'
          }
        });

        // Update voter's total points
        await supabase
          .from('profiles')
          .update({ points: supabase.raw('points + 5') })
          .eq('id', voter.user_id);

        pointsAwarded += 5;
        votersRewarded++;

        console.log(`[Thanks] Awarded 5 points to voter ${voter.user_id} for decision ${decisionId}`);
      } catch (error) {
        const errorMsg = `Failed to award points to voter ${voter.user_id}: ${error instanceof Error ? error.message : 'Unknown error'}`;
        errors.push(errorMsg);
        console.error('[Thanks]', errorMsg);
      }
    }

    console.log(`[Thanks] User ${userId} thanked ${votersRewarded}/${uniqueVoters.length} voters for decision ${decisionId}`);

    res.status(200).json({
      success: true,
      message: `Successfully thanked ${votersRewarded} voters`,
      data: {
        thanks_id: thanksRecord.id,
        decision_id: decisionId,
        voters_thanked: votersRewarded,
        total_voters: uniqueVoters.length,
        points_awarded: pointsAwarded,
        errors: errors.length > 0 ? errors : undefined
      }
    });

  } catch (error) {
    console.error('Error thanking voters:', error);
    res.status(500).json({ 
      error: 'Failed to thank voters',
      message: error instanceof Error ? error.message : 'Internal server error'
    });
  }
}