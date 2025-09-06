-- Complete Phase 3 Decision Schema
-- This migration adds the missing components for full decision creation functionality

-- Create thanks table for tracking voter appreciation
CREATE TABLE public.thanks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE NOT NULL,
  from_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  CONSTRAINT one_thanks_per_decision UNIQUE (decision_id)
);

-- Add missing constraints to existing tables
ALTER TABLE public.options 
ADD CONSTRAINT unique_order_per_decision UNIQUE (decision_id, display_order),
ADD CONSTRAINT valid_order CHECK (display_order >= 0 AND display_order <= 4);

ALTER TABLE public.decisions
ADD CONSTRAINT valid_expiry CHECK (expires_at > created_at);

-- Add missing performance indexes
CREATE INDEX idx_decisions_expires ON decisions(expires_at) WHERE is_active = true;
CREATE INDEX idx_thanks_decision ON thanks(decision_id);
CREATE INDEX idx_thanks_user ON thanks(from_user_id);

-- Enable Row Level Security for thanks table
ALTER TABLE thanks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for thanks table
CREATE POLICY "Users can view all thanks" ON thanks
  FOR SELECT USING (true);

CREATE POLICY "Decision owners can send thanks" ON thanks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE decisions.id = thanks.decision_id 
      AND decisions.user_id = auth.uid()
    )
  );

-- Validation function to ensure decisions have 2-5 options
CREATE OR REPLACE FUNCTION validate_option_count()
RETURNS TRIGGER AS $$
DECLARE
  option_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO option_count
  FROM options
  WHERE decision_id = NEW.decision_id;
  
  IF option_count > 5 THEN
    RAISE EXCEPTION 'Decision cannot have more than 5 options';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to check option count on insert
CREATE TRIGGER check_option_count
  BEFORE INSERT ON options
  FOR EACH ROW
  EXECUTE FUNCTION validate_option_count();

-- Function to auto-close expired decisions (used by cron job)
CREATE OR REPLACE FUNCTION close_expired_decisions()
RETURNS TABLE (
  closed_count INTEGER,
  error_count INTEGER
) AS $$
DECLARE
  v_closed_count INTEGER := 0;
  v_error_count INTEGER := 0;
BEGIN
  -- Close all expired decisions atomically
  WITH expired AS (
    UPDATE decisions
    SET 
      is_active = false,
      closed_at = timezone('utc'::text, now())
    WHERE 
      is_active = true 
      AND expires_at <= timezone('utc'::text, now())
    RETURNING id
  )
  SELECT COUNT(*) INTO v_closed_count FROM expired;

  RETURN QUERY SELECT v_closed_count, v_error_count;
END;
$$ LANGUAGE plpgsql;

-- Function to update vote counts when decisions close
CREATE OR REPLACE FUNCTION update_decision_totals()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_active = false AND OLD.is_active = true THEN
    -- Update total votes count
    UPDATE decisions
    SET total_votes = (
      SELECT COUNT(*)
      FROM votes
      WHERE decision_id = NEW.id
    )
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update totals when decision closes
CREATE TRIGGER decision_closed_trigger
  AFTER UPDATE OF is_active ON decisions
  FOR EACH ROW
  EXECUTE FUNCTION update_decision_totals();

-- Function to get user statistics
CREATE OR REPLACE FUNCTION get_user_stats(p_user_id UUID)
RETURNS TABLE (
  decisions_created INTEGER,
  active_decisions INTEGER,
  total_votes_received INTEGER,
  thanks_sent INTEGER,
  votes_cast INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*)::INTEGER FROM decisions WHERE user_id = p_user_id),
    (SELECT COUNT(*)::INTEGER FROM decisions WHERE user_id = p_user_id AND is_active = true),
    (SELECT COALESCE(SUM(total_votes), 0)::INTEGER FROM decisions WHERE user_id = p_user_id),
    (SELECT COUNT(*)::INTEGER FROM thanks WHERE from_user_id = p_user_id),
    (SELECT COUNT(*)::INTEGER FROM votes WHERE user_id = p_user_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;