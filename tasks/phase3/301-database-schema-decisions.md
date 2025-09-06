# Ticket: Database Schema for Decisions

**ID:** 301  
**Phase:** 3 - Decision Creation (Backend)  
**Priority:** Critical  
**Dependencies:** Phase 1 completion (Supabase setup)  
**Estimated Effort:** 2-3 hours  

## Description
Create the database schema for decisions, options, thanks, and related tables in Supabase. This provides the data foundation for all decision creation and voting features.

## Acceptance Criteria
- [ ] Decisions table created with all required fields and constraints
- [ ] Options table created with foreign key relationships
- [ ] Thanks table created for tracking voter appreciation
- [ ] Proper indexes added for query performance
- [ ] Character length constraints enforced at database level
- [ ] Cascade delete configured for related records
- [ ] Migration files created and versioned
- [ ] Schema tested with sample data

## Technical Implementation

### Database Schema:

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Decisions table
CREATE TABLE decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) <= 100),
  description TEXT CHECK (char_length(description) <= 500),
  expires_at TIMESTAMP NOT NULL,
  is_active BOOLEAN DEFAULT true,
  total_votes INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  closed_at TIMESTAMP,
  CONSTRAINT valid_expiry CHECK (expires_at > created_at)
);

-- Options table
CREATE TABLE options (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (char_length(text) <= 50),
  vote_count INTEGER DEFAULT 0,
  display_order INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_order_per_decision UNIQUE (decision_id, display_order),
  CONSTRAINT valid_order CHECK (display_order >= 0 AND display_order <= 4)
);

-- Thanks table
CREATE TABLE thanks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  from_user_id UUID REFERENCES profiles(id),
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT one_thanks_per_decision UNIQUE (decision_id)
);

-- Add indexes for performance
CREATE INDEX idx_decisions_active ON decisions(is_active, expires_at);
CREATE INDEX idx_decisions_user ON decisions(user_id);
CREATE INDEX idx_decisions_expires ON decisions(expires_at) WHERE is_active = true;
CREATE INDEX idx_options_decision ON options(decision_id);
CREATE INDEX idx_thanks_decision ON thanks(decision_id);

-- Row Level Security (RLS) Policies
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE options ENABLE ROW LEVEL SECURITY;
ALTER TABLE thanks ENABLE ROW LEVEL SECURITY;

-- Decisions policies
CREATE POLICY "Users can view active decisions" ON decisions
  FOR SELECT USING (is_active = true OR user_id = auth.uid());

CREATE POLICY "Users can create their own decisions" ON decisions
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own decisions" ON decisions
  FOR UPDATE USING (user_id = auth.uid());

-- Options policies  
CREATE POLICY "Users can view options for active decisions" ON options
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE decisions.id = options.decision_id 
      AND (decisions.is_active = true OR decisions.user_id = auth.uid())
    )
  );

CREATE POLICY "Users can create options for their decisions" ON options
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE decisions.id = options.decision_id 
      AND decisions.user_id = auth.uid()
    )
  );

-- Thanks policies
CREATE POLICY "Users can view thanks" ON thanks
  FOR SELECT USING (true);

CREATE POLICY "Decision owners can send thanks" ON thanks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE decisions.id = thanks.decision_id 
      AND decisions.user_id = auth.uid()
    )
  );
```

### Migration File Structure:
```
supabase/migrations/
  001_decisions_schema.sql
```

### Validation Functions:

```sql
-- Function to validate decision has 2-5 options
CREATE OR REPLACE FUNCTION validate_option_count()
RETURNS TRIGGER AS $$
BEGIN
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
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_option_count
  BEFORE INSERT ON options
  FOR EACH ROW
  EXECUTE FUNCTION validate_option_count();

-- Function to auto-close expired decisions
CREATE OR REPLACE FUNCTION close_expired_decisions()
RETURNS void AS $$
BEGIN
  UPDATE decisions
  SET is_active = false,
      closed_at = NOW()
  WHERE is_active = true
    AND expires_at <= NOW();
END;
$$ LANGUAGE plpgsql;
```

## Testing Checklist
- [ ] Insert decision with valid data succeeds
- [ ] Insert decision with title > 100 chars fails
- [ ] Insert decision with description > 500 chars fails
- [ ] Insert option with text > 50 chars fails
- [ ] Cannot insert more than 5 options per decision
- [ ] Cascade delete removes options when decision deleted
- [ ] RLS policies prevent unauthorized access
- [ ] Indexes improve query performance
- [ ] Thanks constraint allows only one per decision

## Sample Test Data:

```sql
-- Insert test decision
INSERT INTO decisions (user_id, title, description, expires_at)
VALUES (
  'test-user-uuid',
  'What should I have for lunch?',
  'Can''t decide between these options',
  NOW() + INTERVAL '1 hour'
);

-- Insert test options
INSERT INTO options (decision_id, text, display_order)
VALUES 
  ('decision-uuid', 'Pizza', 0),
  ('decision-uuid', 'Sushi', 1),
  ('decision-uuid', 'Burger', 2);
```

## Notes
- Using UUID for all primary keys for better security and distribution
- Check constraints enforce character limits at database level
- RLS policies ensure data security and proper access control
- Indexes optimized for common query patterns identified in technical plan
- Consider partitioning decisions table by created_at if data grows large