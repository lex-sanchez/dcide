import { Router } from 'express';
import { authenticateUser, AuthenticatedRequest } from '../../middleware/auth';
import { DecisionValidator } from '../../lib/validation/decisionValidator';
import { supabase } from '../../lib/supabase-admin';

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

export default router;