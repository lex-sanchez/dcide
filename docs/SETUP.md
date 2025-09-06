# Environment Setup

## Prerequisites
- Node.js v20+
- npm or yarn
- Expo CLI
- Supabase CLI
- iOS Simulator (for Mac) or Android Emulator

## Environment Variables Setup

### 1. Mobile App (.env.local)
1. Copy the example file:
   ```bash
   cp apps/mobile/.env.example apps/mobile/.env.local
   ```
2. Fill in your Supabase credentials:
   - Get these from your Supabase project dashboard
   - URL format: `https://[PROJECT_ID].supabase.co`
   - Anon key is safe for client-side use

### 2. Backend (.env.local)
1. Copy the example file:
   ```bash
   cp apps/backend/.env.example apps/backend/.env.local
   ```
2. Fill in your credentials:
   - Supabase service key (keep secret!)
   - OpenAI API key for content moderation
   - Generate a secure JWT secret: `openssl rand -base64 32`

### 3. Local Supabase Development
For local development with Supabase:
```bash
supabase start
```

This will give you local URLs and keys to use:
- API URL: `http://localhost:54321`
- Anon Key: [provided by CLI]
- Service Key: [provided by CLI]

## Security Notes
- NEVER commit .env files to git
- Service keys should NEVER be exposed to client
- Use different keys for development and production
- Rotate keys regularly in production