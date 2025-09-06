# Ticket: Configure Vercel Deployment for Backend

**ID:** 006  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 001-init-monorepo, 002-project-structure, 005-env-configuration  
**Estimated Effort:** 1 hour  

## Description
Set up Vercel deployment for the backend API using serverless functions. Configure the project for both local development and production deployment, ensuring proper environment variable handling and API routing.

## Acceptance Criteria
- [ ] Vercel configuration file is created
- [ ] API routes are set up as serverless functions
- [ ] Local development server works with `vercel dev`
- [ ] Environment variables are configured in Vercel
- [ ] Basic health check endpoint is working
- [ ] CORS is properly configured
- [ ] TypeScript compilation works for serverless functions
- [ ] Deployment process is documented

## Technical Implementation

### Steps:
1. Install Vercel CLI and dependencies
2. Create vercel.json configuration
3. Set up API route structure
4. Create base middleware and utilities
5. Implement health check endpoint
6. Configure TypeScript for serverless
7. Test local development
8. Set up deployment

### Commands:
```bash
# Install Vercel CLI globally
npm install -g vercel

# Install backend dependencies
cd apps/backend
npm install express cors helmet
npm install -D @types/express @types/cors @vercel/node typescript
```

### File: apps/backend/vercel.json
```json
{
  "functions": {
    "api/**/*.ts": {
      "maxDuration": 30
    }
  },
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "/api"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  },
  "build": {
    "env": {
      "NODE_ENV": "production"
    }
  }
}
```

### File: apps/backend/api/index.ts
```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { VercelRequest, VercelResponse } from '@vercel/node';

// Import route handlers
import authRouter from './auth';
import decisionsRouter from './decisions';
import votesRouter from './votes';
import usersRouter from './users';

// Create Express app
const app = express();

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://dcide.app', 'dcide://'] 
    : ['http://localhost:8081', 'http://localhost:3000', 'dcide://'],
  credentials: true,
}));
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV 
  });
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/decisions', decisionsRouter);
app.use('/api/votes', votesRouter);
app.use('/api/users', usersRouter);

// Error handling
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Vercel serverless handler
export default (req: VercelRequest, res: VercelResponse) => {
  return new Promise((resolve) => {
    app(req as any, res as any, () => {
      resolve(undefined);
    });
  });
};
```

### File: apps/backend/api/auth/index.ts
```typescript
import { Router } from 'express';
import { supabase } from '../../lib/supabase-admin';

const router = Router();

// Register endpoint placeholder
router.post('/register', async (req, res) => {
  // Will be implemented in auth ticket
  res.json({ message: 'Register endpoint - to be implemented' });
});

// Login endpoint placeholder
router.post('/login', async (req, res) => {
  // Will be implemented in auth ticket
  res.json({ message: 'Login endpoint - to be implemented' });
});

// Social auth callback
router.post('/social', async (req, res) => {
  // Will be implemented in auth ticket
  res.json({ message: 'Social auth endpoint - to be implemented' });
});

export default router;
```

### File: apps/backend/api/decisions/index.ts
```typescript
import { Router } from 'express';

const router = Router();

// Get random decision to vote on
router.get('/vote', async (req, res) => {
  // Will be implemented in voting phase
  res.json({ message: 'Get decision for voting - to be implemented' });
});

// Create decision
router.post('/', async (req, res) => {
  // Will be implemented in decision creation phase
  res.json({ message: 'Create decision - to be implemented' });
});

// Get user's decisions
router.get('/mine', async (req, res) => {
  // Will be implemented in decision management phase
  res.json({ message: 'Get my decisions - to be implemented' });
});

export default router;
```

### File: apps/backend/api/votes/index.ts
```typescript
import { Router } from 'express';

const router = Router();

// Submit vote
router.post('/', async (req, res) => {
  // Will be implemented in voting phase
  res.json({ message: 'Submit vote - to be implemented' });
});

// Skip decision
router.post('/skip', async (req, res) => {
  // Will be implemented in voting phase
  res.json({ message: 'Skip decision - to be implemented' });
});

export default router;
```

### File: apps/backend/api/users/index.ts
```typescript
import { Router } from 'express';

const router = Router();

// Get user profile
router.get('/profile', async (req, res) => {
  // Will be implemented in profile phase
  res.json({ message: 'Get profile - to be implemented' });
});

// Update profile
router.put('/profile', async (req, res) => {
  // Will be implemented in profile phase
  res.json({ message: 'Update profile - to be implemented' });
});

export default router;
```

### File: apps/backend/lib/supabase-admin.ts
```typescript
import { createClient } from '@supabase/supabase-js';

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  throw new Error('Missing Supabase environment variables');
}

// Admin client with service role key for backend operations
export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
```

### File: apps/backend/tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "allowJs": true,
    "outDir": "./dist",
    "rootDir": "./",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "moduleResolution": "node",
    "types": ["node", "@vercel/node"]
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

### File: apps/backend/package.json (updated)
```json
{
  "name": "@dcide/backend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vercel dev --listen 3000",
    "build": "tsc",
    "deploy": "vercel --prod",
    "lint": "eslint . --ext .ts",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.39.0",
    "cors": "^2.8.5",
    "express": "^4.18.2",
    "helmet": "^7.1.0",
    "zod": "^3.22.0"
  },
  "devDependencies": {
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "@vercel/node": "^3.0.0",
    "typescript": "^5.3.0"
  }
}
```

## Testing
1. Run `vercel dev` in apps/backend directory
2. Visit http://localhost:3000/api/health
3. Should see JSON response with status "ok"
4. Test CORS by making request from mobile app
5. Verify TypeScript compilation with `npm run build`

## Deployment Setup
1. Run `vercel` in apps/backend directory
2. Follow prompts to link to Vercel project
3. Add environment variables in Vercel dashboard:
   - SUPABASE_URL
   - SUPABASE_SERVICE_KEY
   - JWT_SECRET
   - OPENAI_API_KEY (when needed)
4. Deploy with `vercel --prod`

## Notes
- Serverless functions have 30-second timeout
- Each API route is a separate serverless function
- Environment variables are injected at build time
- CORS configuration differs between dev and production
- Vercel provides automatic HTTPS and CDN