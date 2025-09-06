# Technical Implementation Plan: Dcide MVP

## Executive Summary
This document outlines the technical implementation strategy for Dcide, a mobile application that helps indecisive people make decisions through crowdsourced voting. The plan prioritizes rapid MVP development with iOS focus, using a modern tech stack optimized for quick deployment and future scalability.

## Technology Stack

### Frontend (Mobile)
- **Framework**: React Native with Expo
  - Rationale: Fastest path to iOS deployment, hot reload for rapid iteration
  - Version: Expo SDK 50+
  - TypeScript for type safety

### Backend
- **Runtime**: Node.js (v20 LTS)
- **Framework**: Express.js
- **API Style**: RESTful with JSON
- **Hosting**: Vercel (serverless functions)
  - Rationale: Zero-config deployment, automatic scaling, great DX

### Database & Auth
- **Platform**: Supabase
  - **Database**: PostgreSQL
  - **Authentication**: Supabase Auth (includes Google & Apple SSO)
  - **Real-time**: Supabase Realtime (for future use)
  - Rationale: Managed service with auth, database, and real-time in one

### Additional Services
- **Push Notifications**: Expo Push Notifications
- **Content Moderation**: OpenAI Moderation API
- **File Storage**: Supabase Storage (for future image features)
- **Error Tracking**: Sentry (post-MVP)

## Project Structure (Monorepo)

```
dcide/
├── apps/
│   ├── mobile/                 # Expo React Native app
│   │   ├── app/               # Expo Router pages
│   │   ├── components/        # Reusable UI components
│   │   ├── hooks/            # Custom React hooks
│   │   ├── services/         # API & external services
│   │   ├── store/            # Zustand state management
│   │   ├── utils/            # Helper functions
│   │   └── app.json          # Expo configuration
│   │
│   └── backend/               # Node.js API
│       ├── api/              # Vercel serverless functions
│       ├── lib/              # Shared backend logic
│       ├── middleware/       # Express middleware
│       └── vercel.json       # Vercel configuration
│
├── packages/
│   └── shared/               # Shared code
│       ├── types/           # TypeScript types
│       ├── constants/       # Shared constants
│       └── utils/          # Shared utilities
│
├── supabase/
│   ├── migrations/          # Database migrations
│   └── seed.sql            # Seed data
│
├── docs/                    # Documentation
├── package.json            # Root package.json
├── turbo.json             # Turborepo config
└── README.md
```

## Database Schema

### Core Tables

```sql
-- Users table (extends Supabase auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  username TEXT UNIQUE NOT NULL,
  points INTEGER DEFAULT 0,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_vote_date DATE,
  is_premium BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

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
  closed_at TIMESTAMP
);

-- Options table
CREATE TABLE options (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (char_length(text) <= 50),
  vote_count INTEGER DEFAULT 0,
  display_order INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Votes table
CREATE TABLE votes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) NOT NULL,
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  option_id UUID REFERENCES options(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, decision_id)
);

-- Thank you notifications
CREATE TABLE thanks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id UUID REFERENCES decisions(id) ON DELETE CASCADE,
  from_user_id UUID REFERENCES profiles(id),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Push tokens for notifications
CREATE TABLE push_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, token)
);
```

### Indexes for Performance
```sql
CREATE INDEX idx_decisions_active ON decisions(is_active, expires_at);
CREATE INDEX idx_decisions_user ON decisions(user_id);
CREATE INDEX idx_votes_user ON votes(user_id);
CREATE INDEX idx_votes_decision ON votes(decision_id);
```

## API Design

### Authentication Endpoints
```
POST   /api/auth/register     - Create account with email/password
POST   /api/auth/login        - Login with email/password
POST   /api/auth/social       - OAuth login (Google/Apple)
POST   /api/auth/logout       - Logout user
POST   /api/auth/refresh      - Refresh JWT token
```

### Decision Endpoints
```
GET    /api/decisions/vote    - Get next decision to vote on
POST   /api/decisions         - Create new decision
GET    /api/decisions/:id     - Get decision details
PUT    /api/decisions/:id     - Update decision (close early)
GET    /api/decisions/mine    - Get user's created decisions
DELETE /api/decisions/:id     - Delete decision (soft delete)
```

### Voting Endpoints
```
POST   /api/votes             - Submit vote
POST   /api/votes/skip        - Skip decision
GET    /api/votes/history     - Get user's voting history
```

### User Endpoints
```
GET    /api/users/profile     - Get user profile
PUT    /api/users/profile     - Update profile
GET    /api/users/stats       - Get user statistics
POST   /api/users/thanks/:id  - Thank voters for decision
```

### Notification Endpoints
```
POST   /api/notifications/token - Register push token
DELETE /api/notifications/token - Remove push token
GET    /api/notifications/prefs - Get notification preferences
PUT    /api/notifications/prefs - Update preferences
```

## Implementation Phases

### Phase 1: Foundation (Week 1-2)
- [ ] Setup monorepo with Turborepo
- [ ] Initialize Expo app with TypeScript
- [ ] Setup Supabase project and auth
- [ ] Configure Vercel deployment
- [ ] Basic navigation structure (Expo Router)
- [ ] Auth screens (login, register, forgot password)
- [ ] Supabase Auth integration
- [ ] Profile creation flow

### Phase 2: Core Voting Loop (Week 2-3)
- [ ] Voting interface UI (swipe cards)
- [ ] Fetch random decisions API
- [ ] Vote submission logic
- [ ] Skip functionality
- [ ] Anti-spam cooldown system
- [ ] Optimistic UI updates
- [ ] Vote history tracking

### Phase 3: Decision Creation (Week 3-4)
- [ ] Create decision screen
- [ ] Option management (2-5 options)
- [ ] Time limit selection
- [ ] Content moderation integration
- [ ] My decisions list
- [ ] Decision results view
- [ ] Close decision early feature
- [ ] Thank voters functionality

### Phase 4: Gamification (Week 4-5)
- [ ] Points calculation system
- [ ] Streak tracking
- [ ] Profile stats display
- [ ] Daily streak notifications
- [ ] Points award notifications

### Phase 5: Notifications (Week 5)
- [ ] Expo push notification setup
- [ ] Token registration
- [ ] Notification triggers:
  - First vote received
  - Decision closed
  - Thank you received
  - Points earned
  - Streak reminder
- [ ] Notification preferences

### Phase 6: Polish & Testing (Week 6)
- [ ] UI/UX refinements
- [ ] Performance optimization
- [ ] Error handling improvements
- [ ] App Store assets preparation
- [ ] Beta testing setup
- [ ] Bug fixes
- [ ] Documentation

## Key Technical Decisions

### 1. Polling vs Real-time
- **Decision**: Use polling (10-second intervals) for vote counts
- **Rationale**: Simpler implementation, reduces complexity for MVP
- **Future**: Can switch to Supabase Realtime post-launch

### 2. Vote Randomization
- **Strategy**: Server-side randomization with session-based exclusions
- **Algorithm**: 
  ```sql
  SELECT * FROM decisions 
  WHERE is_active = true 
    AND expires_at > NOW()
    AND user_id != $currentUserId
    AND id NOT IN (SELECT decision_id FROM votes WHERE user_id = $currentUserId)
  ORDER BY RANDOM()
  LIMIT 1
  ```

### 3. Anti-Abuse Measures
- **Rate Limiting**: 
  - 10 votes per minute before cooldown
  - 100 votes per hour hard limit
  - 10 decision creations per day
- **Content Moderation**:
  - OpenAI Moderation API for text screening
  - Flag system for user reports
  - Shadow ban capability for repeat offenders

### 4. Premium Framework
- **Implementation**: 
  - `is_premium` flag on user profile
  - Manual granting initially
  - Feature flags in app for premium features
- **Future Premium Features**:
  - Priority decision display
  - Extended decision options (6-10)
  - Detailed analytics
  - No ads (when implemented)

### 5. State Management
- **Client State**: Zustand for React Native
- **Server State**: TanStack Query for caching
- **Persistence**: MMKV for local storage

## Security Considerations

### Authentication
- JWT tokens with 1-hour expiry
- Refresh tokens with 7-day expiry
- Secure token storage using Expo SecureStore

### API Security
- Rate limiting on all endpoints
- Input validation with Zod
- SQL injection prevention via parameterized queries
- CORS configuration for web (future)

### Content Security
- OpenAI Moderation API integration
- Profanity filter as backup
- User reporting system
- Admin moderation panel (post-MVP)

## Performance Targets

### Mobile App
- Cold start: < 3 seconds
- Screen transitions: < 300ms
- Vote submission: < 500ms perceived (optimistic updates)
- Memory usage: < 150MB

### Backend
- API response time: < 200ms (p50)
- Database queries: < 50ms
- Concurrent users: 1,000+ (Vercel auto-scales)

## Development Workflow

### Local Development
```bash
# Install dependencies
npm install

# Start Supabase locally
npx supabase start

# Run development servers
npm run dev
# This starts:
# - Expo dev server (port 8081)
# - Vercel dev server (port 3000)
```

### Deployment
```bash
# Deploy backend to Vercel
npm run deploy:backend

# Build iOS app
npm run build:ios

# Submit to TestFlight
npm run submit:ios
```

## Testing Strategy

### MVP Testing Approach
- Manual testing for core flows
- Expo Go for rapid iteration
- TestFlight for beta testing
- Basic unit tests for critical functions

### Post-MVP Testing
- Jest for unit tests
- Detox for E2E testing
- API integration tests
- Load testing with k6

## Monitoring & Analytics (Post-MVP)

### Error Tracking
- Sentry integration for crash reporting
- Custom error boundaries
- API error logging

### Analytics
- Mixpanel for user behavior
- Custom event tracking
- Funnel analysis for conversion

## Launch Checklist

### Pre-Launch
- [ ] App Store developer account setup
- [ ] App Store listing preparation
- [ ] Privacy policy & terms of service
- [ ] Support email setup
- [ ] Beta tester recruitment (100 users)

### Launch Week
- [ ] Deploy production backend
- [ ] Submit to App Store
- [ ] Monitor error rates
- [ ] Gather initial feedback
- [ ] Quick iteration on critical issues

## Cost Estimates (Monthly)

### MVP Phase (0-1000 users)
- Supabase Free Tier: $0
- Vercel Free Tier: $0
- OpenAI API: ~$10
- **Total**: ~$10/month

### Growth Phase (1000-10000 users)  
- Supabase Pro: $25
- Vercel Pro: $20
- OpenAI API: ~$50
- Push Notifications: Free (Expo)
- **Total**: ~$95/month

## Success Metrics

### Technical Metrics
- Crash-free rate > 99%
- API uptime > 99.5%
- Average response time < 200ms

### Product Metrics
- D7 retention > 30%
- Decisions with 10+ votes > 60%
- Average session length > 5 minutes
- Vote skip rate < 40%

## Future Considerations

### Technical Debt to Address
1. Add comprehensive testing
2. Implement CI/CD pipeline
3. Database query optimization
4. Caching strategy
5. Internationalization

### Feature Roadmap
1. Android support
2. Web version
3. Categories/tags system
4. Media support for decisions
5. Social features
6. AI-powered insights

## Appendix

### Useful Commands
```bash
# Database migrations
npx supabase migration new <name>
npx supabase db push

# Type generation
npm run generate:types

# Linting and formatting
npm run lint
npm run format
```

### Environment Variables
```env
# .env.local (mobile)
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_API_URL=

# .env.local (backend)
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
OPENAI_API_KEY=
JWT_SECRET=
```

### Resources
- [Expo Documentation](https://docs.expo.dev)
- [Supabase Documentation](https://supabase.com/docs)
- [Vercel Documentation](https://vercel.com/docs)
- [React Native Documentation](https://reactnative.dev/docs/getting-started)

---

*Document Version: 1.0*  
*Created: [Current Date]*  
*Status: Ready for Implementation*