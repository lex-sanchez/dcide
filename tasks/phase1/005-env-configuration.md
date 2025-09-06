# Ticket: Setup Environment Variables and Configuration

**ID:** 005  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 001-init-monorepo, 002-project-structure, 003-init-expo, 004-setup-supabase  
**Estimated Effort:** 30 minutes  

## Description
Configure environment variables for all parts of the application (mobile, backend, shared). Set up proper .env files, create templates for team members, and ensure secrets are properly managed and not committed to version control.

## Acceptance Criteria
- [ ] Environment variables are configured for mobile app
- [ ] Environment variables are configured for backend
- [ ] .env.example files are created as templates
- [ ] .gitignore is updated to exclude sensitive files
- [ ] Environment loading works in development
- [ ] TypeScript types are created for env variables
- [ ] Documentation explains how to set up env vars

## Technical Implementation

### Files to Create:

### File: .gitignore (root - update)
```gitignore
# Dependencies
node_modules/
.pnp
.pnp.js

# Testing
coverage/

# Production
build/
dist/
.next/
out/

# Misc
.DS_Store
*.pem

# Debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Environment variables
.env
.env.local
.env.production
.env.development
*.env

# IDE
.vscode/
.idea/
*.swp
*.swo

# Expo
.expo/
*.jks
*.p8
*.p12
*.key
*.mobileprovision
*.orig.*
web-build/

# Turborepo
.turbo/

# Vercel
.vercel

# Supabase
**/supabase/.branches
**/supabase/.temp
```

### File: apps/mobile/.env.example
```env
# Supabase Configuration
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# API Configuration  
EXPO_PUBLIC_API_URL=http://localhost:3000/api

# App Configuration
EXPO_PUBLIC_APP_ENV=development
```

### File: apps/backend/.env.example
```env
# Supabase Configuration (Server-side)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key

# OpenAI Configuration (for moderation)
OPENAI_API_KEY=your-openai-api-key

# JWT Configuration
JWT_SECRET=your-jwt-secret

# App Configuration
NODE_ENV=development
PORT=3000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

### File: apps/mobile/types/env.d.ts
```typescript
declare module '@env' {
  export const EXPO_PUBLIC_SUPABASE_URL: string;
  export const EXPO_PUBLIC_SUPABASE_ANON_KEY: string;
  export const EXPO_PUBLIC_API_URL: string;
  export const EXPO_PUBLIC_APP_ENV: 'development' | 'staging' | 'production';
}

// Extend process.env types
declare namespace NodeJS {
  interface ProcessEnv {
    EXPO_PUBLIC_SUPABASE_URL: string;
    EXPO_PUBLIC_SUPABASE_ANON_KEY: string;
    EXPO_PUBLIC_API_URL: string;
    EXPO_PUBLIC_APP_ENV?: 'development' | 'staging' | 'production';
  }
}
```

### File: apps/backend/lib/env.ts
```typescript
import { z } from 'zod';

const envSchema = z.object({
  // Supabase
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_KEY: z.string().min(1),
  
  // OpenAI
  OPENAI_API_KEY: z.string().min(1).optional(),
  
  // JWT
  JWT_SECRET: z.string().min(32),
  
  // App
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().default('3000'),
  
  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.string().default('60000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('100'),
});

export type Env = z.infer<typeof envSchema>;

// Validate environment variables
export function validateEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  
  if (!parsed.success) {
    console.error('❌ Invalid environment variables:');
    console.error(parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment variables');
  }
  
  return parsed.data;
}

// Export validated env object
export const env = validateEnv();
```

### File: apps/mobile/utils/config.ts
```typescript
import Constants from 'expo-constants';

interface Config {
  supabaseUrl: string;
  supabaseAnonKey: string;
  apiUrl: string;
  environment: 'development' | 'staging' | 'production';
  isDevelopment: boolean;
  isProduction: boolean;
}

const ENV = process.env.EXPO_PUBLIC_APP_ENV || 'development';

const config: Config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL!,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  apiUrl: process.env.EXPO_PUBLIC_API_URL!,
  environment: ENV as Config['environment'],
  isDevelopment: ENV === 'development',
  isProduction: ENV === 'production',
};

// Validate required environment variables
const requiredVars = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];

for (const varName of requiredVars) {
  if (!process.env[varName]) {
    throw new Error(`Missing required environment variable: ${varName}`);
  }
}

export default config;
```

### File: docs/SETUP.md
```markdown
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
```

### Commands to Run:
```bash
# Install dotenv for backend
cd apps/backend
npm install dotenv zod

# Install Constants for mobile (already included with Expo)
cd apps/mobile
# No additional packages needed

# Create env files from examples
cp apps/mobile/.env.example apps/mobile/.env.local
cp apps/backend/.env.example apps/backend/.env.local
```

## Testing
- Start the mobile app and verify env vars are loaded
- Check that TypeScript recognizes env variable types
- Verify .env files are not tracked by git
- Test that missing required vars throw appropriate errors

## Notes
- Expo uses `EXPO_PUBLIC_` prefix for client-side env vars
- Backend uses standard Node.js env var handling with dotenv
- Zod provides runtime validation for backend env vars
- TypeScript declarations ensure type safety
- Different .env files for different environments (dev, staging, prod)