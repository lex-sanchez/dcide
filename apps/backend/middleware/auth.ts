import { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase-admin';

export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}

export interface OptionallyAuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  } | null;
}

export const authenticateUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Missing or invalid authorization header'
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify the JWT token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({
        error: 'UNAUTHORIZED', 
        message: 'Invalid or expired token'
      });
      return;
    }

    // Add user info to request object
    (req as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email || ''
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Authentication service error'
    });
  }
};

/**
 * Optional authentication middleware - doesn't fail if no auth provided
 * Sets user to null if no valid authentication is found
 */
export const optionallyAuthenticateUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    // If no auth header, continue with null user
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      (req as OptionallyAuthenticatedRequest).user = null;
      next();
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Try to verify the JWT token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      // If token is invalid, continue with null user (don't fail)
      (req as OptionallyAuthenticatedRequest).user = null;
      next();
      return;
    }

    // Add user info to request object
    (req as OptionallyAuthenticatedRequest).user = {
      id: user.id,
      email: user.email || ''
    };

    next();
  } catch (error) {
    console.error('Optional authentication error:', error);
    // On error, continue with null user (don't fail the request)
    (req as OptionallyAuthenticatedRequest).user = null;
    next();
  }
};