export const pointsQueries = {
  // Update user points atomically
  updateUserPoints: `
    UPDATE profiles 
    SET points = points + $2, updated_at = NOW()
    WHERE id = $1
    RETURNING points
  `,

  // Get current user points
  getUserPoints: `
    SELECT points FROM profiles WHERE id = $1
  `,

  // Check if user already received points for this action
  checkPointsAwarded: `
    SELECT id FROM points_transactions 
    WHERE user_id = $1 
      AND reference_id = $2 
      AND reference_type = $3
      AND ($4::decision_event_type IS NULL OR event_type = $4)
  `,

  // Insert point transaction
  insertPointTransaction: `
    INSERT INTO points_transactions (
      user_id, 
      points, 
      reason, 
      reference_id, 
      reference_type,
      event_type
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, created_at
  `,

  // Get user points history
  getPointsHistory: `
    SELECT 
      id,
      user_id,
      points,
      reason,
      reference_id,
      reference_type,
      event_type,
      created_at
    FROM points_transactions
    WHERE user_id = $1
    ORDER BY created_at DESC
    LIMIT $2
  `,

  // Get total points earned by user
  getTotalPointsEarned: `
    SELECT COALESCE(SUM(points), 0) as total_earned
    FROM points_transactions
    WHERE user_id = $1
  `,

  // Get user streak information
  getUserStreakInfo: `
    SELECT 
      current_streak,
      longest_streak,
      last_vote_date,
      points
    FROM profiles
    WHERE id = $1
  `,

  // Update user streak
  updateUserStreak: `
    UPDATE profiles
    SET 
      current_streak = $2,
      longest_streak = GREATEST(longest_streak, $2),
      last_vote_date = $3,
      updated_at = NOW()
    WHERE id = $1
    RETURNING current_streak, longest_streak
  `,

  // Get decision vote count
  getDecisionVoteCount: `
    SELECT total_votes
    FROM decisions
    WHERE id = $1
  `,

  // Check if user was first voter on decision
  checkFirstVoter: `
    SELECT COUNT(*) = 1 as is_first
    FROM votes
    WHERE decision_id = $1
  `,

  // Get decision creator
  getDecisionCreator: `
    SELECT user_id
    FROM decisions
    WHERE id = $1
  `,

  // Batch check for milestone achievements
  checkDecisionMilestones: `
    SELECT 
      d.id,
      d.total_votes,
      d.user_id,
      CASE 
        WHEN d.total_votes >= 50 AND NOT EXISTS (
          SELECT 1 FROM points_transactions 
          WHERE reference_id = d.id 
            AND reference_type = 'milestone' 
            AND event_type = 'votes_50'
        ) THEN 'votes_50'
        WHEN d.total_votes >= 10 AND NOT EXISTS (
          SELECT 1 FROM points_transactions 
          WHERE reference_id = d.id 
            AND reference_type = 'milestone' 
            AND event_type = 'votes_10'
        ) THEN 'votes_10'
        WHEN d.total_votes >= 1 AND NOT EXISTS (
          SELECT 1 FROM points_transactions 
          WHERE reference_id = d.id 
            AND reference_type = 'milestone' 
            AND event_type = 'first_vote'
        ) THEN 'first_vote'
        ELSE NULL
      END as milestone_reached
    FROM decisions d
    WHERE d.id = $1
      AND d.total_votes > 0
  `,

  // Get points transactions for a specific reference
  getTransactionsByReference: `
    SELECT *
    FROM points_transactions
    WHERE reference_id = $1
      AND reference_type = $2
    ORDER BY created_at DESC
  `,

  // Delete point transaction (for rollback)
  deletePointTransaction: `
    DELETE FROM points_transactions
    WHERE id = $1
  `,

  // Revert user points (for rollback)
  revertUserPoints: `
    UPDATE profiles
    SET points = GREATEST(0, points - $2), updated_at = NOW()
    WHERE id = $1
    RETURNING points
  `
};