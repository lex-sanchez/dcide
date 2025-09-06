-- Create skips table for tracking decision skips
CREATE TABLE public.skips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE(user_id, decision_id)
);

-- Create indexes for performance
CREATE INDEX idx_skips_user ON skips(user_id);
CREATE INDEX idx_skips_decision ON skips(decision_id);
CREATE INDEX idx_skips_created_at ON skips(created_at);

-- Enable Row Level Security
ALTER TABLE skips ENABLE ROW LEVEL SECURITY;

-- RLS Policies for skips
CREATE POLICY "Users can view own skips" ON skips
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create skips" ON skips
  FOR INSERT WITH CHECK (auth.uid() = user_id);