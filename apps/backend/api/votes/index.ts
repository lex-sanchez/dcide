import { Router } from 'express';
import { authenticateUser, AuthenticatedRequest } from '../../middleware/auth';
import { validateVoteSubmission, validateSkipSubmission } from '../../middleware/validation';
import { rateLimitVoting } from '../../middleware/rateLimiter';
import { submitVote, skipDecision } from '../../lib/database';

const router = Router();

// Submit vote
router.post('/', authenticateUser, rateLimitVoting('vote'), async (req, res) => {
  try {
    console.log('[VOTE ROUTE] Request body:', req.body);
    console.log('[VOTE ROUTE] Headers:', req.headers);
    
    const { user } = req as AuthenticatedRequest;
    const { decision_id, option_id } = req.body;
    
    console.log('[VOTE ROUTE] Extracted IDs:', { decision_id, option_id });

    const result = await submitVote(user.id, decision_id, option_id);
    
    res.status(200).json(result);
    
  } catch (error: any) {
    console.error('Error in POST /votes:', error);
    
    // Handle specific known error cases
    const errorMessage = error.message || 'Unknown error occurred';
    
    if (errorMessage.includes('Decision not found')) {
      return res.status(404).json({
        error: 'DECISION_NOT_FOUND',
        message: 'The specified decision does not exist'
      });
    }
    
    if (errorMessage.includes('Decision is no longer active')) {
      return res.status(400).json({
        error: 'DECISION_INACTIVE',
        message: 'This decision is no longer accepting votes'
      });
    }
    
    if (errorMessage.includes('Decision has expired')) {
      return res.status(400).json({
        error: 'DECISION_EXPIRED',
        message: 'This decision has expired and is no longer accepting votes'
      });
    }
    
    if (errorMessage.includes('Cannot vote on your own decision')) {
      return res.status(403).json({
        error: 'CANNOT_VOTE_OWN_DECISION',
        message: 'You cannot vote on your own decision'
      });
    }
    
    if (errorMessage.includes('already voted')) {
      return res.status(409).json({
        error: 'ALREADY_VOTED',
        message: 'You have already voted on this decision'
      });
    }
    
    if (errorMessage.includes('Option not found') || errorMessage.includes('does not belong')) {
      return res.status(400).json({
        error: 'INVALID_OPTION',
        message: 'The specified option does not exist or does not belong to this decision'
      });
    }
    
    if (errorMessage.includes('User profile not found')) {
      return res.status(400).json({
        error: 'PROFILE_NOT_FOUND',
        message: 'User profile not found. Please complete your profile setup.'
      });
    }
    
    // Generic server error
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to submit vote. Please try again.'
    });
  }
});

// Skip decision
router.post('/skip', authenticateUser, rateLimitVoting('skip'), validateSkipSubmission, async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const { decision_id, reason } = req.body;

    const result = await skipDecision(user.id, decision_id, reason);
    
    res.status(200).json(result);
    
  } catch (error: any) {
    console.error('Error in POST /votes/skip:', error);
    
    // Handle specific known error cases
    const errorMessage = error.message || 'Unknown error occurred';
    
    if (errorMessage.includes('Decision not found')) {
      return res.status(404).json({
        error: 'DECISION_NOT_FOUND',
        message: 'The specified decision does not exist'
      });
    }
    
    if (errorMessage.includes('Decision is no longer active')) {
      return res.status(400).json({
        error: 'DECISION_INACTIVE',
        message: 'This decision is no longer accepting actions'
      });
    }
    
    if (errorMessage.includes('Decision has expired')) {
      return res.status(400).json({
        error: 'DECISION_EXPIRED',
        message: 'This decision has expired and is no longer accepting actions'
      });
    }
    
    if (errorMessage.includes('Cannot skip your own decision')) {
      return res.status(403).json({
        error: 'CANNOT_SKIP_OWN_DECISION',
        message: 'You cannot skip your own decision'
      });
    }
    
    if (errorMessage.includes('already voted')) {
      return res.status(409).json({
        error: 'ALREADY_VOTED',
        message: 'You have already voted on this decision'
      });
    }
    
    if (errorMessage.includes('already skipped')) {
      return res.status(409).json({
        error: 'ALREADY_SKIPPED',
        message: 'You have already skipped this decision'
      });
    }
    
    // Generic server error
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to skip decision. Please try again.'
    });
  }
});

export default router;