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