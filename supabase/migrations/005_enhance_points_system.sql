-- Migration: Enhance points system with transaction history and milestones
-- This extends the points system with comprehensive tracking, audit, and archival capabilities

-- Add transaction type enum for different transaction types
CREATE TYPE transaction_type AS ENUM (
  'award',
  'deduct',
  'adjustment',
  'reversal'
);

-- Add transaction category enum
CREATE TYPE transaction_category AS ENUM (
  'voting',
  'creating',
  'social',
  'streak',
  'milestone',
  'admin',
  'system'
);

-- Enhance points_transactions table with additional metadata
ALTER TABLE points_transactions 
  ADD COLUMN IF NOT EXISTS transaction_type transaction_type DEFAULT 'award',
  ADD COLUMN IF NOT EXISTS category transaction_category DEFAULT 'voting',
  ADD COLUMN IF NOT EXISTS metadata JSONB,
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS ip_address INET,
  ADD COLUMN IF NOT EXISTS reversed_by UUID REFERENCES points_transactions(id),
  ADD COLUMN IF NOT EXISTS is_reversed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS batch_id UUID,
  ADD COLUMN IF NOT EXISTS admin_user_id UUID REFERENCES profiles(id),
  ADD COLUMN IF NOT EXISTS admin_note TEXT;

-- Modify points constraint to allow negative for deductions
ALTER TABLE points_transactions DROP CONSTRAINT IF EXISTS points_transactions_points_check;
ALTER TABLE points_transactions ADD CONSTRAINT points_transactions_points_check 
  CHECK ((transaction_type IN ('deduct', 'reversal') AND points < 0) OR 
         (transaction_type IN ('award', 'adjustment') AND points != 0));

-- Add indexes for enhanced performance
CREATE INDEX IF NOT EXISTS idx_points_transactions_category ON points_transactions(category);
CREATE INDEX IF NOT EXISTS idx_points_transactions_type ON points_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_points_transactions_batch ON points_transactions(batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_points_transactions_reversed ON points_transactions(is_reversed) WHERE is_reversed = TRUE;
CREATE INDEX IF NOT EXISTS idx_points_transactions_metadata ON points_transactions USING gin(metadata);
CREATE INDEX IF NOT EXISTS idx_points_transactions_date_range ON points_transactions(user_id, created_at) WHERE is_reversed = FALSE;

-- Create decision milestones tracking table
CREATE TABLE IF NOT EXISTS decision_milestones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE NOT NULL,
  milestone_type decision_event_type NOT NULL,
  awarded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  points_awarded INTEGER NOT NULL,
  transaction_id UUID REFERENCES points_transactions(id),
  UNIQUE(decision_id, milestone_type)
);

CREATE INDEX idx_decision_milestones_decision ON decision_milestones(decision_id);
CREATE INDEX idx_decision_milestones_type ON decision_milestones(milestone_type);

-- Create points transactions archive table for old records
CREATE TABLE IF NOT EXISTS points_transactions_archive (
  LIKE points_transactions INCLUDING ALL
);

-- Add archive timestamp
ALTER TABLE points_transactions_archive 
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Create user points summary materialized view for performance
CREATE MATERIALIZED VIEW IF NOT EXISTS user_points_summary AS
SELECT 
  user_id,
  COUNT(*) as total_transactions,
  SUM(CASE WHEN transaction_type = 'award' THEN points ELSE 0 END) as total_awarded,
  SUM(CASE WHEN transaction_type = 'deduct' THEN ABS(points) ELSE 0 END) as total_deducted,
  SUM(CASE WHEN category = 'voting' THEN points ELSE 0 END) as voting_points,
  SUM(CASE WHEN category = 'creating' THEN points ELSE 0 END) as creating_points,
  SUM(CASE WHEN category = 'social' THEN points ELSE 0 END) as social_points,
  SUM(CASE WHEN category = 'streak' THEN points ELSE 0 END) as streak_points,
  SUM(CASE WHEN category = 'milestone' THEN points ELSE 0 END) as milestone_points,
  MAX(created_at) as last_transaction_date,
  MIN(created_at) as first_transaction_date
FROM points_transactions
WHERE is_reversed = FALSE
GROUP BY user_id;

CREATE UNIQUE INDEX idx_user_points_summary_user ON user_points_summary(user_id);

-- Create function to refresh the materialized view
CREATE OR REPLACE FUNCTION refresh_user_points_summary()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY user_points_summary;
END;
$$ LANGUAGE plpgsql;

-- Create streak tracking table
CREATE TABLE IF NOT EXISTS user_streaks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_activity_date DATE,
  streak_broken_date DATE,
  total_streak_days INTEGER DEFAULT 0,
  weekly_bonuses_earned INTEGER DEFAULT 0,
  monthly_bonuses_earned INTEGER DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_user_streaks_user ON user_streaks(user_id);
CREATE INDEX idx_user_streaks_activity ON user_streaks(last_activity_date);

-- Create thanks tracking table
CREATE TABLE IF NOT EXISTS thanks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(from_user_id, decision_id)
);

CREATE INDEX idx_thanks_from_user ON thanks(from_user_id);
CREATE INDEX idx_thanks_decision ON thanks(decision_id);

-- Create function to archive old transactions
CREATE OR REPLACE FUNCTION archive_old_transactions()
RETURNS INTEGER AS $$
DECLARE
  archived_count INTEGER;
BEGIN
  WITH archived AS (
    DELETE FROM points_transactions 
    WHERE created_at < NOW() - INTERVAL '2 years'
    RETURNING *
  )
  INSERT INTO points_transactions_archive 
  SELECT *, NOW() as archived_at FROM archived;
  
  GET DIAGNOSTICS archived_count = ROW_COUNT;
  RETURN archived_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to calculate daily point statistics
CREATE OR REPLACE FUNCTION get_daily_points_stats(p_user_id UUID, p_date DATE DEFAULT CURRENT_DATE)
RETURNS TABLE (
  total_earned INTEGER,
  voting_points INTEGER,
  creating_points INTEGER,
  social_points INTEGER,
  streak_points INTEGER,
  transaction_count INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(SUM(points), 0)::INTEGER as total_earned,
    COALESCE(SUM(CASE WHEN category = 'voting' THEN points ELSE 0 END), 0)::INTEGER as voting_points,
    COALESCE(SUM(CASE WHEN category = 'creating' THEN points ELSE 0 END), 0)::INTEGER as creating_points,
    COALESCE(SUM(CASE WHEN category = 'social' THEN points ELSE 0 END), 0)::INTEGER as social_points,
    COALESCE(SUM(CASE WHEN category = 'streak' THEN points ELSE 0 END), 0)::INTEGER as streak_points,
    COUNT(*)::INTEGER as transaction_count
  FROM points_transactions
  WHERE user_id = p_user_id
    AND DATE(created_at) = p_date
    AND is_reversed = FALSE
    AND transaction_type = 'award';
END;
$$ LANGUAGE plpgsql;

-- Create function to get user leaderboard position
CREATE OR REPLACE FUNCTION get_user_leaderboard_position(p_user_id UUID, p_period TEXT DEFAULT 'all_time')
RETURNS TABLE (
  user_rank INTEGER,
  total_users INTEGER,
  user_points INTEGER,
  percentile NUMERIC
) AS $$
DECLARE
  date_filter TIMESTAMP WITH TIME ZONE;
BEGIN
  -- Set date filter based on period
  CASE p_period
    WHEN 'daily' THEN date_filter := NOW() - INTERVAL '1 day';
    WHEN 'weekly' THEN date_filter := NOW() - INTERVAL '7 days';
    WHEN 'monthly' THEN date_filter := NOW() - INTERVAL '30 days';
    ELSE date_filter := '1970-01-01'::TIMESTAMP WITH TIME ZONE;
  END CASE;

  RETURN QUERY
  WITH user_points AS (
    SELECT 
      p.id,
      p.points,
      RANK() OVER (ORDER BY p.points DESC) as rank
    FROM profiles p
    WHERE p.points > 0
  ),
  user_data AS (
    SELECT * FROM user_points WHERE id = p_user_id
  )
  SELECT 
    ud.rank::INTEGER as user_rank,
    COUNT(*)::INTEGER as total_users,
    ud.points::INTEGER as user_points,
    ROUND((1 - (ud.rank::NUMERIC / COUNT(*)::NUMERIC)) * 100, 2) as percentile
  FROM user_points up, user_data ud
  GROUP BY ud.rank, ud.points;
END;
$$ LANGUAGE plpgsql;

-- Grant permissions for new tables
GRANT SELECT ON decision_milestones TO authenticated;
GRANT INSERT, UPDATE ON decision_milestones TO service_role;

GRANT SELECT ON user_streaks TO authenticated;
GRANT INSERT, UPDATE ON user_streaks TO service_role;

GRANT SELECT ON thanks TO authenticated;
GRANT INSERT ON thanks TO authenticated;

GRANT SELECT ON user_points_summary TO authenticated;

-- Add RLS policies for new tables
ALTER TABLE decision_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE thanks ENABLE ROW LEVEL SECURITY;

-- Decision milestones policies
CREATE POLICY "Users can view all decision milestones"
  ON decision_milestones FOR SELECT
  TO authenticated
  USING (true);

-- User streaks policies
CREATE POLICY "Users can view their own streak"
  ON user_streaks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Thanks policies
CREATE POLICY "Users can view thanks"
  ON thanks FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can create thanks for their decisions"
  ON thanks FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = from_user_id AND
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE id = decision_id AND user_id = auth.uid()
    )
  );

-- Create function to get user streak rank
CREATE OR REPLACE FUNCTION get_user_streak_rank(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
  user_streak INTEGER;
  user_rank INTEGER;
BEGIN
  -- Get user's current streak
  SELECT current_streak INTO user_streak
  FROM user_streaks
  WHERE user_id = p_user_id;
  
  IF user_streak IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Calculate rank
  SELECT COUNT(*) + 1 INTO user_rank
  FROM user_streaks
  WHERE current_streak > user_streak;
  
  RETURN user_rank;
END;
$$ LANGUAGE plpgsql;

-- Add comments for documentation
COMMENT ON TABLE decision_milestones IS 'Tracks which milestones have been achieved for each decision';
COMMENT ON TABLE user_streaks IS 'Tracks user voting streaks and related statistics';
COMMENT ON TABLE thanks IS 'Records when decision creators thank voters';
COMMENT ON TABLE points_transactions_archive IS 'Archive of old points transactions for long-term storage';
COMMENT ON MATERIALIZED VIEW user_points_summary IS 'Aggregated points statistics per user for performance';