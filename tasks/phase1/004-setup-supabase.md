# Ticket: Setup Supabase Project and Configure Auth

**ID:** 004  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 001-init-monorepo, 002-project-structure, 003-init-expo  
**Estimated Effort:** 1-2 hours  

## Description
Create a Supabase project and configure it for the Dcide app. Set up authentication with email/password and social providers (Google, Apple). Create the initial database schema for user profiles and configure Row Level Security (RLS) policies.

## Acceptance Criteria
- [ ] Supabase project is created and accessible
- [ ] Email/password authentication is enabled
- [ ] Google OAuth is configured
- [ ] Apple OAuth is configured  
- [ ] Database tables are created (profiles, etc.)
- [ ] RLS policies are configured for security
- [ ] Supabase client is installed in mobile app
- [ ] Environment variables are documented
- [ ] Local Supabase development is configured

## Technical Implementation

### Steps:
1. Create Supabase project at supabase.com
2. Configure authentication providers
3. Create database schema via migrations
4. Set up Row Level Security policies
5. Install Supabase client libraries
6. Configure local development with Supabase CLI

### Manual Setup Required:
1. Go to https://supabase.com and create new project
2. Note down:
   - Project URL
   - Anon public key
   - Service role key (keep secret!)
3. Enable authentication providers in Supabase dashboard:
   - Email/Password
   - Google (requires Google Cloud Console setup)
   - Apple (requires Apple Developer account)

### Commands:
```bash
# Install Supabase CLI globally
npm install -g supabase

# Initialize Supabase in project
supabase init

# Install Supabase client in mobile app
cd apps/mobile
npm install @supabase/supabase-js

# Install Supabase auth helpers
npm install @react-native-async-storage/async-storage
npx expo install expo-secure-store expo-web-browser
```

### File: supabase/migrations/001_initial_schema.sql
```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  points INTEGER DEFAULT 0,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_vote_date DATE,
  is_premium BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create decisions table
CREATE TABLE public.decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) <= 100),
  description TEXT CHECK (char_length(description) <= 500),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  is_active BOOLEAN DEFAULT true,
  total_votes INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  closed_at TIMESTAMP WITH TIME ZONE
);

-- Create options table
CREATE TABLE public.options (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (char_length(text) <= 50),
  vote_count INTEGER DEFAULT 0,
  display_order INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create votes table
CREATE TABLE public.votes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  option_id UUID REFERENCES options(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE(user_id, decision_id)
);

-- Create indexes
CREATE INDEX idx_decisions_active ON decisions(is_active, expires_at);
CREATE INDEX idx_decisions_user ON decisions(user_id);
CREATE INDEX idx_votes_user ON votes(user_id);
CREATE INDEX idx_votes_decision ON votes(decision_id);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE options ENABLE ROW LEVEL SECURITY;
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view all profiles" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- RLS Policies for decisions
CREATE POLICY "Users can view active decisions" ON decisions
  FOR SELECT USING (is_active = true OR user_id = auth.uid());

CREATE POLICY "Users can create decisions" ON decisions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own decisions" ON decisions
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS Policies for options
CREATE POLICY "Users can view options of viewable decisions" ON options
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE decisions.id = options.decision_id 
      AND (decisions.is_active = true OR decisions.user_id = auth.uid())
    )
  );

CREATE POLICY "Users can create options for own decisions" ON options
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM decisions 
      WHERE decisions.id = options.decision_id 
      AND decisions.user_id = auth.uid()
    )
  );

-- RLS Policies for votes
CREATE POLICY "Users can view own votes" ON votes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create votes" ON votes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8))
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### File: supabase/config.toml
```toml
# Supabase local development configuration
[api]
enabled = true
port = 54321
schemas = ["public"]

[db]
port = 54322
shadow_port = 54320
major_version = 15

[studio]
enabled = true
port = 54323

[auth]
site_url = "http://localhost:8081"
additional_redirect_urls = ["dcide://"]

[auth.email]
enable_signup = true
enable_confirmations = false # Set to true in production

[auth.sms]
enable_signup = false
enable_confirmations = false
```

### File: apps/mobile/services/supabase.ts
```typescript
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// Custom storage adapter for secure token storage
const ExpoSecureStoreAdapter = {
  getItem: (key: string) => {
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string) => {
    SecureStore.setItemAsync(key, value);
  },
  removeItem: (key: string) => {
    SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

## Testing
- Run `supabase start` to start local Supabase
- Access local Supabase Studio at http://localhost:54323
- Test authentication flow with test user
- Verify tables are created correctly
- Check RLS policies are working

## Environment Variables Required
```env
# .env.local (mobile app)
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_anon_key

# .env (backend - keep secure)
SUPABASE_SERVICE_KEY=your_service_key
```

## Notes
- Service key should NEVER be exposed to client
- RLS policies ensure data security at database level
- Local development uses Docker containers via Supabase CLI
- Social auth requires additional setup in respective provider consoles
- Profile creation is automatic via database trigger