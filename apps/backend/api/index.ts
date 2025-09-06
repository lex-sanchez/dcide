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