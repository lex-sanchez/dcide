import { Router } from 'express';
import { authenticateUser, AuthenticatedRequest, optionallyAuthenticateUser, OptionallyAuthenticatedRequest } from '../../middleware/auth';
import { rateLimitDecisionCreation } from '../../middleware/rateLimiter';
import { getRandomDecisionForVoting, createDecision, getDecisionDetails } from '../../lib/database';
import { DecisionValidator } from '../../lib/validation/decisionValidator';
import { supabase } from '../../lib/supabase-admin';

const router = Router();

// Get random decision to vote on
router.get('/vote', authenticateUser, async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    
    const decision = await getRandomDecisionForVoting(user.id);
    
    if (!decision) {
      return res.status(404).json({
        error: 'NO_DECISIONS_AVAILABLE',
        message: 'No decisions available to vote on right now. Check back later!'
      });
    }
    
    res.json(decision);
    
  } catch (error) {
    console.error('Error in /vote endpoint:', error);
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to fetch decision for voting'
    });
  }
});

// Get user's decisions
router.get('/mine', authenticateUser, async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const { status, limit = '20', offset = '0' } = req.query;
    
    const pageLimit = Math.min(parseInt(limit as string) || 20, 50);
    const pageOffset = parseInt(offset as string) || 0;
    
    // Build query with optional status filter
    let query = supabase
      .from('decisions')
      .select(`
        id,
        title,
        description,
        expires_at,
        is_active,
        total_votes,
        created_at,
        closed_at,
        options (
          id,
          text,
          vote_count,
          display_order
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(pageOffset, pageOffset + pageLimit - 1);
    
    // Apply status filter if provided
    if (status === 'active') {
      query = query.eq('is_active', true);
    } else if (status === 'closed') {
      query = query.eq('is_active', false);
    }
    
    const { data: decisions, error, count } = await query;
    
    if (error) {
      console.error('Error fetching user decisions:', error);
      return res.status(500).json({
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to fetch your decisions'
      });
    }
    
    // Process decisions to add computed fields
    const processedDecisions = decisions?.map(decision => {
      const now = new Date();
      const expiresAt = new Date(decision.expires_at);
      const isExpired = expiresAt <= now;
      const isActive = decision.is_active && !isExpired;
      
      // Sort options by display order
      const sortedOptions = decision.options.sort((a: any, b: any) => a.display_order - b.display_order);
      
      // Find winning option for closed decisions
      let winningOptionId = null;
      if (!isActive && decision.total_votes > 0) {
        const maxVotes = Math.max(...sortedOptions.map((o: any) => o.vote_count));
        const winner = sortedOptions.find((o: any) => o.vote_count === maxVotes);
        winningOptionId = winner?.id || null;
      }
      
      return {
        id: decision.id,
        title: decision.title,
        description: decision.description,
        expires_at: decision.expires_at,
        is_active: isActive,
        total_votes: decision.total_votes,
        created_at: decision.created_at,
        closed_at: decision.closed_at,
        options: sortedOptions.map((option: any) => ({
          id: option.id,
          text: option.text,
          vote_count: option.vote_count,
          percentage: decision.total_votes > 0 
            ? Math.round((option.vote_count / decision.total_votes) * 100) 
            : 0,
          display_order: option.display_order
        })),
        winning_option_id: winningOptionId,
        time_remaining: isActive 
          ? Math.max(0, expiresAt.getTime() - now.getTime()) 
          : 0
      };
    }) || [];
    
    res.status(200).json({
      success: true,
      data: {
        decisions: processedDecisions,
        pagination: {
          total: count || 0,
          limit: pageLimit,
          offset: pageOffset,
          hasMore: (count || 0) > pageOffset + pageLimit
        }
      }
    });
    
  } catch (error: any) {
    console.error('Error in GET /decisions/mine:', error);
    res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to fetch your decisions. Please try again.'
    });
  }
});

// Get decision details by ID
router.get('/:id', optionallyAuthenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const { user } = req as OptionallyAuthenticatedRequest;
    
    // Validate decision ID format
    const idValidation = DecisionValidator.validateDecisionId(id);
    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_DECISION_ID',
        message: 'Invalid decision ID format',
        details: idValidation.errors
      });
    }

    // Fetch decision details
    const { decision, options, userVote, creatorProfile } = await getDecisionDetails(
      id,
      user?.id || null
    );
    
    // Determine visibility rules
    const isOwner = user && decision.user_id === user.id;
    const isExpired = new Date(decision.expires_at) <= new Date();
    const isClosed = !decision.is_active || isExpired;
    const showResults = isClosed; // Only show detailed results when decision is actually closed
    
    // Process options based on visibility rules
    let processedOptions = options;
    let winningOptionId = null;
    
    if (showResults && decision.total_votes > 0) {
      // Show full results with vote counts and percentages
      processedOptions = options.map(option => ({
        id: option.id,
        text: option.text,
        vote_count: option.vote_count,
        percentage: Math.round((option.vote_count / decision.total_votes) * 100),
        display_order: option.display_order,
        created_at: option.created_at
      }));
      
      // Find winning option
      const maxVotes = Math.max(...options.map((o: any) => o.vote_count));
      const winner = options.find((o: any) => o.vote_count === maxVotes);
      winningOptionId = winner?.id || null;
    } else if (!showResults) {
      // Hide vote counts for non-owners on active decisions
      processedOptions = options.map(option => ({
        id: option.id,
        text: option.text,
        display_order: option.display_order,
        created_at: option.created_at
        // Note: vote_count and percentage are omitted
      }));
    }
    
    // Calculate time remaining
    const timeRemaining = decision.is_active && !isExpired
      ? Math.max(0, new Date(decision.expires_at).getTime() - Date.now())
      : 0;
    
    // Build response
    const response = {
      id: decision.id,
      title: decision.title,
      description: decision.description,
      created_by: creatorProfile.username,
      expires_at: decision.expires_at,
      created_at: decision.created_at,
      closed_at: decision.closed_at,
      is_active: decision.is_active && !isExpired,
      is_owner: isOwner || false,
      total_votes: showResults ? decision.total_votes : null,
      options: processedOptions,
      winning_option_id: winningOptionId,
      user_vote: userVote ? {
        option_id: userVote.option_id,
        voted_at: userVote.created_at
      } : null,
      can_view_results: showResults,
      time_remaining: timeRemaining
    };
    
    res.status(200).json({
      success: true,
      data: response
    });
    
  } catch (error: any) {
    console.error('Error in GET /decisions/:id:', error);
    
    const errorMessage = error.message || 'Unknown error occurred';
    
    // Handle specific known error cases
    if (errorMessage.includes('Decision not found')) {
      return res.status(404).json({
        success: false,
        error: 'DECISION_NOT_FOUND',
        message: 'The requested decision does not exist'
      });
    }
    
    // Generic server error
    res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to fetch decision details. Please try again.'
    });
  }
});

// Update/Close decision
router.put('/:id', authenticateUser, async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const { id } = req.params;
    const { action, title, description } = req.body;
    
    // Validate decision ID
    const idValidation = DecisionValidator.validateDecisionId(id);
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
      .select('id, user_id, is_active, total_votes')
      .eq('id', id)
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
        message: 'You can only modify your own decisions'
      });
    }

    if (action === 'close') {
      // Close decision early
      if (!decision.is_active) {
        return res.status(400).json({
          success: false,
          error: 'DECISION_ALREADY_CLOSED',
          message: 'This decision is already closed'
        });
      }

      const { error: updateError } = await supabase
        .from('decisions')
        .update({
          is_active: false,
          closed_at: new Date().toISOString()
        })
        .eq('id', id);

      if (updateError) {
        console.error('Error closing decision:', updateError);
        return res.status(500).json({
          success: false,
          error: 'DATABASE_ERROR',
          message: 'Failed to close decision'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Decision closed successfully'
      });

    } else {
      // Update decision details (title/description)
      if (decision.total_votes > 0) {
        return res.status(400).json({
          success: false,
          error: 'DECISION_HAS_VOTES',
          message: 'Cannot modify a decision that already has votes'
        });
      }

      const updates: any = {};
      if (title !== undefined) {
        // Validate title
        if (!title || title.length < 5 || title.length > 100) {
          return res.status(400).json({
            success: false,
            error: 'VALIDATION_ERROR',
            message: 'Title must be between 5 and 100 characters'
          });
        }
        updates.title = title.trim();
      }

      if (description !== undefined) {
        if (description && description.length > 500) {
          return res.status(400).json({
            success: false,
            error: 'VALIDATION_ERROR',
            message: 'Description must not exceed 500 characters'
          });
        }
        updates.description = description?.trim() || null;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'No valid updates provided'
        });
      }

      const { error: updateError } = await supabase
        .from('decisions')
        .update(updates)
        .eq('id', id);

      if (updateError) {
        console.error('Error updating decision:', updateError);
        return res.status(500).json({
          success: false,
          error: 'DATABASE_ERROR',
          message: 'Failed to update decision'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Decision updated successfully'
      });
    }

  } catch (error: any) {
    console.error('Error in PUT /decisions/:id:', error);
    res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to update decision. Please try again.'
    });
  }
});

// Delete decision
router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const { id } = req.params;
    
    // Validate decision ID
    const idValidation = DecisionValidator.validateDecisionId(id);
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
      .select('id, user_id, total_votes')
      .eq('id', id)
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
        message: 'You can only delete your own decisions'
      });
    }

    if (decision.total_votes > 0) {
      return res.status(400).json({
        success: false,
        error: 'DECISION_HAS_VOTES',
        message: 'Cannot delete a decision that already has votes'
      });
    }

    // Delete the decision (cascade will handle options and votes)
    const { error: deleteError } = await supabase
      .from('decisions')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Error deleting decision:', deleteError);
      return res.status(500).json({
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to delete decision'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Decision deleted successfully'
    });

  } catch (error: any) {
    console.error('Error in DELETE /decisions/:id:', error);
    res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to delete decision. Please try again.'
    });
  }
});

// Create decision
router.post('/', authenticateUser, rateLimitDecisionCreation(), async (req, res) => {
  try {
    const { user } = req as AuthenticatedRequest;
    
    // Validate the request data
    const validationResult = DecisionValidator.validateCreate(req.body);
    
    if (!validationResult.success) {
      return res.status(400).json({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: validationResult.errors
      });
    }

    const { title, description, options, timeLimit } = validationResult.data!;
    
    // Calculate expiry date from time limit
    const expiresAt = DecisionValidator.calculateExpiryDate(timeLimit);
    
    // Create the decision and options
    const result = await createDecision(
      user.id,
      title,
      description,
      options,
      expiresAt
    );
    
    // Return success response
    res.status(201).json({
      success: true,
      data: {
        decision: result.decision,
        options: result.options
      }
    });
    
  } catch (error: any) {
    console.error('Error in POST /decisions:', error);
    
    const errorMessage = error.message || 'Unknown error occurred';
    
    // Handle specific known error cases
    if (errorMessage.includes('10 active decisions')) {
      return res.status(429).json({
        success: false,
        error: 'ACTIVE_DECISION_LIMIT_EXCEEDED',
        message: 'You can only have 10 active decisions at a time. Please close some existing decisions first.'
      });
    }
    
    if (errorMessage.includes('User profile not found')) {
      return res.status(400).json({
        success: false,
        error: 'PROFILE_NOT_FOUND',
        message: 'User profile not found. Please complete your profile setup.'
      });
    }
    
    if (errorMessage.includes('Failed to create decision') || errorMessage.includes('Failed to create options')) {
      return res.status(500).json({
        success: false,
        error: 'DATABASE_ERROR',
        message: 'Failed to create decision. Please try again.'
      });
    }
    
    // Generic server error
    res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to create decision. Please try again.'
    });
  }
});

export default router;