-- Migration: Add points transactions table for gamification
-- This table tracks all point awards and transactions for audit and duplicate prevention

-- Create enum for reference types
CREATE TYPE point_reference_type AS ENUM (
  'vote',
  'decision',
  'streak',
  'thanks',
  'milestone'
);

-- Create enum for decision event types
CREATE TYPE decision_event_type AS ENUM (
  'created',
  'first_vote',
  'votes_10',
  'votes_50'
);

-- Create points_transactions table
CREATE TABLE points_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  points INTEGER NOT NULL CHECK (points > 0),
  reason TEXT NOT NULL,
  reference_id UUID, -- Links to vote_id, decision_id, etc.
  reference_type point_reference_type,
  event_type decision_event_type,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for efficient querying
CREATE INDEX idx_points_transactions_user ON points_transactions(user_id);
CREATE INDEX idx_points_transactions_reference ON points_transactions(reference_id, reference_type);
CREATE INDEX idx_points_transactions_created_at ON points_transactions(created_at DESC);
CREATE INDEX idx_points_transactions_user_created ON points_transactions(user_id, created_at DESC);

-- Create unique constraint to prevent duplicate point awards
-- For vote and decision references, ensure only one transaction per user-reference combination
CREATE UNIQUE INDEX idx_points_transactions_unique_award 
  ON points_transactions(user_id, reference_id, reference_type, event_type) 
  WHERE reference_id IS NOT NULL;

-- Add comment for documentation
COMMENT ON TABLE points_transactions IS 'Tracks all point awards and transactions for the gamification system';
COMMENT ON COLUMN points_transactions.user_id IS 'User who received the points';
COMMENT ON COLUMN points_transactions.points IS 'Number of points awarded (always positive)';
COMMENT ON COLUMN points_transactions.reason IS 'Human-readable reason for the point award';
COMMENT ON COLUMN points_transactions.reference_id IS 'ID of the related entity (vote, decision, etc.)';
COMMENT ON COLUMN points_transactions.reference_type IS 'Type of the related entity';
COMMENT ON COLUMN points_transactions.event_type IS 'Specific event type for decision-related points';

-- Grant necessary permissions
GRANT SELECT ON points_transactions TO authenticated;
GRANT INSERT ON points_transactions TO service_role;

-- Add RLS policies
ALTER TABLE points_transactions ENABLE ROW LEVEL SECURITY;

-- Users can only read their own point transactions
CREATE POLICY "Users can view their own point transactions"
  ON points_transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Only service role can insert point transactions (backend only)
CREATE POLICY "Service role can insert point transactions"
  ON points_transactions
  FOR INSERT
  TO service_role
  WITH CHECK (true);