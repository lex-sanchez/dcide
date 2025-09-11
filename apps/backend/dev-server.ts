import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '.env.local') });

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

// Import route handlers
import authRouter from './api/auth';
import decisionsRouter from './api/decisions';
import votesRouter from './api/votes';
import usersRouter from './api/users';
import leaderboardRouter from './api/leaderboard';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://dcide.app', 'dcide://'] 
    : ['http://localhost:8081', 'http://localhost:3000', 'dcide://'],
  credentials: true,
}));
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[DEV-SERVER] ${new Date().toISOString()} ${req.method} ${req.path}`);
  console.log(`[DEV-SERVER] Headers:`, req.headers);
  if (req.body && Object.keys(req.body).length > 0) {
    console.log(`[DEV-SERVER] Body:`, req.body);
  }
  next();
});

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
app.use('/api/leaderboard', leaderboardRouter);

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

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🗳️  Vote endpoint: http://localhost:${PORT}/api/decisions/vote`);
  console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
});