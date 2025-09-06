---

*Document Version: 1.1*  
*Last Updated: [Current Date]*  
*Status: Ready for Development*## Launch Strategy
- Beta test with 100 users (mix of free and manually-granted premium)
- Test premium visibility boost effectiveness
- Soft launch in single market
- Gather feedback on core loop and premium value proposition
- Iterate before wider release# Product Requirements Document: Decision App MVP

## Product Overview
A mobile application that helps indecisive people make decisions by crowdsourcing opinions from other users through a swipe-based voting interface.

## Vision Statement
Create a platform where decision paralysis meets collective wisdom through an engaging, gamified experience.

## User Personas

### Decision Maker
- Someone facing decision fatigue
- Wants anonymous, unbiased input
- Values quick turnaround on decisions
- Ranges from trivial daily choices to important life decisions

### Voter
- Enjoys giving opinions and helping others
- Seeks quick, entertaining micro-interactions
- Motivated by gamification and recognition
- Likes feeling helpful without commitment

## Core Features

### 1. User Authentication
**Requirements:**
- Email + password registration
- Social Sign-On (SSO) options (Google, Apple)
- Anonymous usernames (no real names required)
- Secure password reset flow
- Session management

**Success Criteria:**
- Account creation under 30 seconds
- SSO integration functional
- Secure authentication tokens

### 2. Decision Creation
**Requirements:**
- Create decision with 2-5 options
- Title field (required, 100 character limit)
- Description field (optional, 500 character limit)
- Option text (50 character limit per option)
- Time limit selection:
  - 10 minutes
  - 30 minutes
  - 1 hour
  - 3 hours
  - 6 hours
  - 12 hours
  - 24 hours
- Manual close option before timer expires
- Real-time vote counter (number only, no results)

**Success Criteria:**
- Decision creation under 60 seconds
- Clear UI for time limit selection
- Automatic expiration functioning correctly

### 3. Voting Experience
**Requirements:**
- Single decision displayed at a time
- Swipe right/left or tap to vote for options
- Swipe up to skip (unlimited skips)
- No back navigation to previous decisions
- Skipped decisions can reappear in future sessions
- Random decision ordering
- No results shown to voters

**Success Criteria:**
- Smooth swipe gestures
- Vote registration under 500ms
- No duplicate votes from same user

### 4. Results & History
**Requirements:**
- Decision makers see full results after closing:
  - Vote count per option
  - Percentage breakdown
  - Winning option highlighted
- "Thank all voters" button on results screen
- Persistent history of:
  - User's created decisions with results
  - Decisions user voted on (showing their vote)
- Cannot see results of others' decisions

**Success Criteria:**
- Results calculate correctly
- History loads quickly
- Data persists indefinitely

### 5. Gamification
**Requirements:**
- Daily streak counter for voting (1+ vote per day)
- Points system:
  - 1 point for voting with majority
  - Points revealed when decision closes
- Thank you notifications
- Streak and total points visible in user profile

**Success Criteria:**
- Streaks reset correctly at midnight user timezone
- Points calculate accurately
- Notifications deliver reliably

### 6. Notifications
**Requirements:**
- Push notification when:
  - Your decision receives first vote
  - Your decision closes (timer or manual)
  - You receive thanks from decision maker
  - You earned points from majority vote
  - Streak reminder (optional)

**Success Criteria:**
- Notifications arrive within 1 minute
- User can configure notification preferences
- Deep linking to relevant screens

## Technical Requirements

### Platform
- Cross-platform mobile app (iOS & Android)
- React Native recommended for MVP
- Minimum OS support:
  - iOS 13+
  - Android 8+

### Backend Requirements
- User authentication service
- Real-time vote counting
- Timer management for decision expiration
- Push notification service
- Database for persistent storage

### Performance Requirements
- App launch: <3 seconds
- Screen transitions: <500ms
- Vote registration: <500ms
- Offline handling with sync when connected

## User Interface Requirements

### Design Principles
- Clean, minimal interface
- Card-based decision display
- Clear swipe gestures with visual feedback
- Anonymous feel (no avatars/photos)
- High contrast for readability

### Key Screens
1. Login/Register
2. Home (voting interface)
3. Create Decision
4. My Decisions (list)
5. Decision Results
6. Voting History
7. Profile (streak, points)

## Character Limits Summary
- Decision title: 100 characters
- Description: 500 characters
- Option text: 50 characters each
- 2-5 options per decision

## Success Metrics

### Launch Metrics (First 30 Days)
- 1,000+ registered users
- 5,000+ decisions created
- 20,000+ votes cast
- 30% D7 retention
- Average 3 votes per user session

### Engagement Metrics
- Average session length: 5+ minutes
- Daily active voters: 40% of MAU
- Decisions receiving 10+ votes: 60%
- Thank you rate: 50% of closed decisions

## Out of Scope for MVP
- User profiles/social features
- Categories/tags for decisions
- Filtering/preference settings
- Photo/media uploads
- Comment system
- Web version
- Decision templates
- Private/group decisions
- Vote reasoning/comments
- Decision analytics for creators
- Badges/achievements beyond streaks
- Leaderboards

## Future Considerations
- Category system for better matching
- Premium features (priority display, extended options)
- Social features (follow decision makers)
- Decision templates for common choices
- Media support (photos for visual decisions)
- Web companion app
- AI-suggested options
- Demographic filtering for targeted audiences

## Anti-Abuse & Quality Measures

### Cool-down System
- Prevents rapid spam voting while maintaining engagement
- 10 votes/skips per minute before 15-second breather
- Friendly messaging to avoid feeling punitive

### Rate Limiting
- Account creation: Max 2 per device per day
- Decision creation: Max 10 active decisions per user
- API calls: Standard rate limiting per endpoint

### Future Considerations (Post-MVP)
- Device fingerprinting for multi-account detection  
- Minimum view time for complex decisions
- Community flagging system

## Risk Mitigation
- Content moderation system for inappropriate decisions
- Rate limiting to prevent spam
- Report/flag functionality
- Terms of service excluding medical/legal/harmful decisions
- Vote manipulation detection

## Launch Strategy
- Beta test with 100 users
- Soft launch in single market
- Gather feedback on core loop
- Iterate before wider release

---

*Document Version: 1.0*  
*Last Updated: [Current Date]*  
*Status: Ready for Development*