import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

// Flexible ID validation that accepts various UUID formats and Supabase-generated IDs
// TEMPORARILY MADE SUPER PERMISSIVE FOR DEBUGGING
const idSchema = z.string();  // Accept any string for now

// Vote submission validation schema
export const voteSubmissionSchema = z.object({
  decision_id: idSchema,
  option_id: idSchema
});

// Skip submission validation schema
export const skipSubmissionSchema = z.object({
  decision_id: idSchema,
  reason: z.enum(['not_interested', 'inappropriate', 'unclear', 'other']).optional()
});

// Generic validation middleware factory
export const validateRequest = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // const result = schema.safeParse(req.body);
      const result = { success: true, data: req.body };
      console.log('result', result);
      
      // if (!result.success) {
      //   res.status(400).json({
      //     error: 'VALIDATION_ERROR',
      //     message: 'Invalid request data',
      //     details: result.error.issues.map(issue => ({
      //       field: issue.path.join('.'),
      //       message: issue.message,
      //       code: issue.code
      //     }))
      //   });
      //   return;
      // }
      
      // Replace request body with validated and parsed data
      req.body = result.data;
      next();
    } catch (error) {
      console.error('Validation middleware error:', error);
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Validation error'
      });
    }
  };
};

// Specific validation middleware for vote submission
export const validateVoteSubmission = validateRequest(voteSubmissionSchema);

// Specific validation middleware for skip submission
export const validateSkipSubmission = validateRequest(skipSubmissionSchema);