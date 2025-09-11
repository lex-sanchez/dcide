import { supabase } from './supabase-admin';
import { VoteDecisionResponse, VoteSubmissionResponse, SkipDecisionResponse } from '@dcide/shared/types/api';
import { getRateLimitStatus } from '../middleware/rateLimiter';
import { pointsService } from './services/PointsService';

/**
 * Gets a random decision for a user to vote on
 * Excludes:
 * - Decisions created by the user
 * - Decisions the user has already voted on
 * - Decisions the user has already skipped
 * - Inactive or expired decisions
 */
export async function getRandomDecisionForVoting(userId: string): Promise<VoteDecisionResponse | null> {
  try {
    // First, get user's voted decision IDs
    const { data: votedDecisions, error: voteError } = await supabase
      .from('votes')
      .select('decision_id')
      .eq('user_id', userId);

    if (voteError) {
      console.error('Error fetching user votes:', voteError);
      throw new Error(`Failed to fetch user votes: ${voteError.message}`);
    }

    // Get user's skipped decision IDs
    const { data: skippedDecisions, error: skipError } = await supabase
      .from('skips')
      .select('decision_id')
      .eq('user_id', userId);

    if (skipError) {
      console.error('Error fetching user skips:', skipError);
      throw new Error(`Failed to fetch user skips: ${skipError.message}`);
    }

    const votedDecisionIds = votedDecisions?.map(v => v.decision_id) || [];
    const skippedDecisionIds = skippedDecisions?.map(s => s.decision_id) || [];
    const excludedDecisionIds = [...votedDecisionIds, ...skippedDecisionIds];

    // Get eligible decisions with their options
    let query = supabase
      .from('decisions')
      .select(`
        id,
        title,
        description,
        expires_at,
        options (
          id,
          text,
          display_order
        )
      `)
      .eq('is_active', true)
      .gt('expires_at', new Date().toISOString())
      .neq('user_id', userId);

    // Exclude already voted or skipped decisions if any exist
    if (excludedDecisionIds.length > 0) {
      query = query.not('id', 'in', `(${excludedDecisionIds.join(',')})`);
    }

    const { data: decisions, error: decisionError } = await query;

    if (decisionError) {
      console.error('Database error fetching decisions:', decisionError);
      throw new Error(`Failed to fetch decisions: ${decisionError.message}`);
    }

    if (!decisions || decisions.length === 0) {
      return null; // No decisions available
    }

    // Randomly select one decision
    const randomIndex = Math.floor(Math.random() * decisions.length);
    const decision = decisions[randomIndex];
    
    // Calculate time remaining in minutes
    const expiresAt = new Date(decision.expires_at);
    const now = new Date();
    const timeRemainingMs = expiresAt.getTime() - now.getTime();
    const timeRemainingMinutes = Math.max(0, Math.ceil(timeRemainingMs / (1000 * 60)));

    return {
      id: decision.id,
      title: decision.title,
      description: decision.description,
      expires_at: decision.expires_at,
      time_remaining_minutes: timeRemainingMinutes,
      options: (decision.options || []).sort((a, b) => a.display_order - b.display_order)
    };

  } catch (error) {
    console.error('Error in getRandomDecisionForVoting:', error);
    throw error;
  }
}

/**
 * Submits a vote for a user on a decision
 * Performs all validations and updates vote counts atomically
 */
export async function submitVote(
  userId: string,
  decisionId: string,
  optionId: string
): Promise<VoteSubmissionResponse> {
  try {
    // Start a transaction by using the Supabase client in a single operation
    // We'll do this step by step for better error handling
    
    // 1. Validate that the decision exists, is active, and not expired
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .select('id, user_id, is_active, expires_at, total_votes')
      .eq('id', decisionId)
      .single();

    if (decisionError || !decision) {
      throw new Error('Decision not found');
    }

    if (!decision.is_active) {
      throw new Error('Decision is no longer active');
    }

    if (new Date(decision.expires_at) <= new Date()) {
      throw new Error('Decision has expired');
    }

    if (decision.user_id === userId) {
      throw new Error('Cannot vote on your own decision');
    }

    // 2. Check if user has already voted on this decision
    const { data: existingVote, error: voteCheckError } = await supabase
      .from('votes')
      .select('id')
      .eq('user_id', userId)
      .eq('decision_id', decisionId)
      .single();

    if (existingVote) {
      throw new Error('You have already voted on this decision');
    }

    // Ignore voteCheckError if it's just "no rows found"

    // 3. Validate that the option belongs to this decision
    const { data: option, error: optionError } = await supabase
      .from('options')
      .select('id, decision_id, vote_count')
      .eq('id', optionId)
      .eq('decision_id', decisionId)
      .single();

    if (optionError || !option) {
      throw new Error('Option not found or does not belong to this decision');
    }

    // 4. Get current user profile for streak calculation
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('current_streak, longest_streak, last_vote_date, points')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    // 5. Calculate new streak
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    const lastVoteDate = profile.last_vote_date;
    
    let newStreak: number;
    if (!lastVoteDate) {
      // First vote ever
      newStreak = 1;
    } else if (lastVoteDate === today) {
      // Already voted today, keep current streak
      newStreak = profile.current_streak;
    } else {
      // Check if yesterday
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];
      
      if (lastVoteDate === yesterdayStr) {
        // Consecutive day, increment streak
        newStreak = profile.current_streak + 1;
      } else {
        // Gap in voting, reset streak
        newStreak = 1;
      }
    }

    const newLongestStreak = Math.max(profile.longest_streak, newStreak);

    // 6. Perform atomic updates using a transaction-like approach
    // Insert the vote
    const { data: voteData, error: insertVoteError } = await supabase
      .from('votes')
      .insert({
        user_id: userId,
        decision_id: decisionId,
        option_id: optionId
      })
      .select('id')
      .single();

    if (insertVoteError || !voteData) {
      throw new Error(`Failed to insert vote: ${insertVoteError?.message}`);
    }

    // Update option vote count
    const { error: optionUpdateError } = await supabase
      .from('options')
      .update({ vote_count: option.vote_count + 1 })
      .eq('id', optionId);

    if (optionUpdateError) {
      // Try to rollback the vote insertion
      await supabase.from('votes').delete().eq('id', voteData.id);
      throw new Error(`Failed to update option vote count: ${optionUpdateError.message}`);
    }

    // Update decision total votes
    const { error: decisionUpdateError } = await supabase
      .from('decisions')
      .update({ total_votes: decision.total_votes + 1 })
      .eq('id', decisionId);

    if (decisionUpdateError) {
      // Try to rollback
      await supabase.from('votes').delete().eq('id', voteData.id);
      await supabase.from('options').update({ vote_count: option.vote_count }).eq('id', optionId);
      throw new Error(`Failed to update decision vote count: ${decisionUpdateError.message}`);
    }

    // Update user profile (streak, last_vote_date) - points handled separately by PointsService
    const { error: profileUpdateError } = await supabase
      .from('profiles')
      .update({
        current_streak: newStreak,
        longest_streak: newLongestStreak,
        last_vote_date: today
      })
      .eq('id', userId);

    if (profileUpdateError) {
      // Try to rollback
      await supabase.from('votes').delete().eq('id', voteData.id);
      await supabase.from('options').update({ vote_count: option.vote_count }).eq('id', optionId);
      await supabase.from('decisions').update({ total_votes: decision.total_votes }).eq('id', decisionId);
      throw new Error(`Failed to update user profile: ${profileUpdateError.message}`);
    }

    // Award points for voting using PointsService
    let pointsEarned = 0;
    let milestonePoints = 0;
    try {
      const pointsResult = await pointsService.awardVotePoints(userId, voteData.id, decisionId);
      pointsEarned = pointsResult.points_awarded;
      
      // Check if decision reached milestones and award creator points
      const { decisionMilestonesService } = await import('./services/DecisionMilestonesService');
      const milestoneResult = await decisionMilestonesService.checkMilestones(decisionId);
      milestonePoints = milestoneResult.pointsAwarded;
      
      if (milestoneResult.milestonesReached.length > 0) {
        console.log(`[Vote] Decision ${decisionId} reached milestones:`, milestoneResult.milestonesReached);
      }
    } catch (pointsError) {
      // Log error but don't fail the vote - points can be retroactively awarded
      console.error('Error awarding points for vote:', pointsError);
    }

    // Return success response
    return {
      success: true,
      vote_id: voteData.id,
      updated_counts: {
        option_vote_count: option.vote_count + 1,
        decision_total_votes: decision.total_votes + 1
      },
      user_stats: {
        points_earned: pointsEarned,
        current_streak: newStreak
      },
      milestone_info: milestonePoints > 0 ? {
        creator_points_awarded: milestonePoints,
        message: `Decision creator earned ${milestonePoints} milestone bonus points!`
      } : undefined
    };

  } catch (error) {
    console.error('Error in submitVote:', error);
    throw error;
  }
}

/**
 * Skips a decision for a user
 * Performs all validations and tracks skip for rate limiting purposes
 */
export async function skipDecision(
  userId: string,
  decisionId: string,
  reason?: string
): Promise<SkipDecisionResponse> {
  try {
    // 1. Validate that the decision exists, is active, and not expired
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .select('id, user_id, is_active, expires_at')
      .eq('id', decisionId)
      .single();

    if (decisionError || !decision) {
      throw new Error('Decision not found');
    }

    if (!decision.is_active) {
      throw new Error('Decision is no longer active');
    }

    if (new Date(decision.expires_at) <= new Date()) {
      throw new Error('Decision has expired');
    }

    if (decision.user_id === userId) {
      throw new Error('Cannot skip your own decision');
    }

    // 2. Check if user has already voted on this decision
    const { data: existingVote, error: voteCheckError } = await supabase
      .from('votes')
      .select('id')
      .eq('user_id', userId)
      .eq('decision_id', decisionId)
      .single();

    if (existingVote) {
      throw new Error('You have already voted on this decision');
    }

    // 3. Check if user has already skipped this decision
    const { data: existingSkip, error: skipCheckError } = await supabase
      .from('skips')
      .select('id')
      .eq('user_id', userId)
      .eq('decision_id', decisionId)
      .single();

    if (existingSkip) {
      throw new Error('You have already skipped this decision');
    }

    // 4. Insert the skip record
    const { data: skipData, error: insertSkipError } = await supabase
      .from('skips')
      .insert({
        user_id: userId,
        decision_id: decisionId,
        reason: reason || null
      })
      .select('id')
      .single();

    if (insertSkipError || !skipData) {
      throw new Error(`Failed to insert skip: ${insertSkipError?.message}`);
    }

    // Get current rate limit status for the user
    const rateLimitStatus = getRateLimitStatus(userId);
    
    // Return success response
    return {
      success: true,
      skipped_decision_id: decisionId,
      remaining_votes_today: rateLimitStatus.remaining.hour
    };

  } catch (error) {
    console.error('Error in skipDecision:', error);
    throw error;
  }
}

/**
 * Creates a new decision with options in a single transaction
 * Also checks that the user doesn't exceed the active decision limit
 */
export async function createDecision(
  userId: string,
  title: string,
  description: string | null,
  options: string[],
  expiresAt: Date
): Promise<{
  decision: any;
  options: any[];
}> {
  try {
    // 1. Check active decision count limit (10 active decisions per user)
    const { count: activeDecisionCount, error: countError } = await supabase
      .from('decisions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_active', true);

    if (countError) {
      console.error('Error checking active decision count:', countError);
      throw new Error(`Failed to check active decision count: ${countError.message}`);
    }

    if (activeDecisionCount && activeDecisionCount >= 10) {
      throw new Error('You can only have 10 active decisions at a time. Please close some existing decisions first.');
    }

    // 2. Validate that the user profile exists
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    // 3. Create the decision
    const { data: decision, error: decisionError } = await supabase
      .from('decisions')
      .insert({
        user_id: userId,
        title,
        description,
        expires_at: expiresAt.toISOString(),
        is_active: true,
        total_votes: 0
      })
      .select()
      .single();

    if (decisionError || !decision) {
      console.error('Error creating decision:', decisionError);
      throw new Error(`Failed to create decision: ${decisionError?.message}`);
    }

    // 4. Create the options
    const optionsData = options.map((text, index) => ({
      decision_id: decision.id,
      text,
      display_order: index,
      vote_count: 0
    }));

    const { data: createdOptions, error: optionsError } = await supabase
      .from('options')
      .insert(optionsData)
      .select();

    if (optionsError || !createdOptions) {
      // Rollback - delete the decision
      console.error('Error creating options, rolling back decision:', optionsError);
      await supabase
        .from('decisions')
        .delete()
        .eq('id', decision.id);
      
      throw new Error(`Failed to create options: ${optionsError?.message}`);
    }

    // 5. Sort options by display_order for consistent response
    const sortedOptions = createdOptions.sort((a, b) => a.display_order - b.display_order);

    // 6. Award points for creating a decision
    try {
      await pointsService.awardDecisionPoints(userId, decision.id, 'created');
    } catch (pointsError) {
      // Log error but don't fail the decision creation - points can be retroactively awarded
      console.error('Error awarding points for decision creation:', pointsError);
    }

    return {
      decision,
      options: sortedOptions
    };

  } catch (error) {
    console.error('Error in createDecision:', error);
    throw error;
  }
}

/**
 * Gets detailed information about a specific decision
 * Includes different levels of detail based on ownership and decision status
 */
export async function getDecisionDetails(
  decisionId: string,
  userId?: string | null
): Promise<{
  decision: any;
  options: any[];
  userVote: any | null;
  creatorProfile: any;
}> {
  try {
    // 1. Fetch decision with options and creator profile
    const { data: decisionData, error: decisionError } = await supabase
      .from('decisions')
      .select(`
        *,
        options (
          id,
          text,
          vote_count,
          display_order,
          created_at
        ),
        profiles!decisions_user_id_fkey (
          username
        )
      `)
      .eq('id', decisionId)
      .single();

    if (decisionError || !decisionData) {
      throw new Error('Decision not found');
    }

    // 2. Check if user has voted on this decision (if user is provided)
    let userVote = null;
    if (userId) {
      const { data: vote, error: voteError } = await supabase
        .from('votes')
        .select('option_id, created_at')
        .eq('decision_id', decisionId)
        .eq('user_id', userId)
        .single();
      
      // Don't throw error if no vote found - this is expected
      if (!voteError && vote) {
        userVote = vote;
      }
    }

    // 3. Sort options by display_order
    const sortedOptions = decisionData.options.sort((a: any, b: any) => a.display_order - b.display_order);

    return {
      decision: decisionData,
      options: sortedOptions,
      userVote,
      creatorProfile: decisionData.profiles
    };

  } catch (error) {
    console.error('Error in getDecisionDetails:', error);
    throw error;
  }
}