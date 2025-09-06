import { NextApiRequest, NextApiResponse } from 'next';
import { DecisionValidator, ValidationResult } from '../lib/validation/decisionValidator';

// Extend NextApiRequest to include validated data
export interface ValidatedRequest extends NextApiRequest {
  validatedData?: any;
}

export type ValidationHandler = (
  req: ValidatedRequest,
  res: NextApiResponse
) => Promise<void> | void;

/**
 * Validation middleware for decision creation
 */
export function withDecisionValidation(
  handler: ValidationHandler,
  validationType: 'create' | 'update' = 'create'
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    let validationResult: ValidationResult;

    // Validate based on type
    switch (validationType) {
      case 'create':
        validationResult = DecisionValidator.validateCreate(req.body);
        break;
      case 'update':
        validationResult = DecisionValidator.validateUpdate(req.body);
        break;
      default:
        return res.status(400).json({
          error: 'Invalid validation type',
          message: `Unknown validation type: ${validationType}`
        });
    }

    // Check validation result
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Validation failed',
        message: 'The provided data does not meet validation requirements',
        details: validationResult.errors
      });
    }

    // Attach validated data to request
    (req as ValidatedRequest).validatedData = validationResult.data;

    // Call the handler
    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred while processing your request'
        });
      }
    }
  };
}

/**
 * Validation middleware for title only
 */
export function withTitleValidation(handler: ValidationHandler) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const validationResult = DecisionValidator.validateTitle(req.body?.title);

    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Title validation failed',
        details: validationResult.errors
      });
    }

    (req as ValidatedRequest).validatedData = { title: validationResult.data };

    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred'
        });
      }
    }
  };
}

/**
 * Validation middleware for options only
 */
export function withOptionsValidation(handler: ValidationHandler) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const validationResult = DecisionValidator.validateOptions(req.body?.options);

    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Options validation failed',
        details: validationResult.errors
      });
    }

    (req as ValidatedRequest).validatedData = { options: validationResult.data };

    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred'
        });
      }
    }
  };
}

/**
 * Generic validation middleware using custom validator function
 */
export function withCustomValidation<T>(
  validator: (data: unknown) => ValidationResult<T>,
  handler: ValidationHandler
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const validationResult = validator(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validationResult.errors
      });
    }

    (req as ValidatedRequest).validatedData = validationResult.data;

    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred'
        });
      }
    }
  };
}

/**
 * Middleware to validate query parameters
 */
export function withQueryValidation<T>(
  validator: (data: unknown) => ValidationResult<T>,
  handler: ValidationHandler
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const validationResult = validator(req.query);

    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Query parameter validation failed',
        details: validationResult.errors
      });
    }

    (req as ValidatedRequest).validatedData = validationResult.data;

    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred'
        });
      }
    }
  };
}

/**
 * Validation middleware that combines body and query validation
 */
export function withBodyAndQueryValidation<TBody, TQuery>(
  bodyValidator: (data: unknown) => ValidationResult<TBody>,
  queryValidator: (data: unknown) => ValidationResult<TQuery>,
  handler: ValidationHandler
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const bodyResult = bodyValidator(req.body);
    const queryResult = queryValidator(req.query);

    const errors = [
      ...(bodyResult.errors || []),
      ...(queryResult.errors || [])
    ];

    if (errors.length > 0) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors
      });
    }

    (req as ValidatedRequest).validatedData = {
      body: bodyResult.data,
      query: queryResult.data
    };

    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred'
        });
      }
    }
  };
}

/**
 * Middleware to validate ID parameters (flexible format)
 */
export function withIDValidation(
  paramName: string,
  handler: ValidationHandler
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const paramValue = req.query[paramName] as string;
    
    if (!paramValue) {
      return res.status(400).json({
        error: 'Missing required parameter',
        message: `Parameter '${paramName}' is required`
      });
    }

    // Flexible ID validation that accepts various formats
    const isValidId = (id: string): boolean => {
      // Basic length and character validation
      if (!id || id.length < 1 || id.length > 50) return false;
      if (!/^[a-zA-Z0-9\-_]{1,}$/.test(id)) return false;
      
      // Accept standard UUIDs (with or without hyphens)
      const uuidRegex = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[1-5][0-9a-f]{3}-?[89ab][0-9a-f]{3}-?[0-9a-f]{12}$/i;
      // Accept UUID-like patterns with letter prefixes (like d0000001-0000-0000-0000-000000000001)
      const customUuidRegex = /^[a-z][0-9a-f]{7}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      // Accept numeric IDs
      const numericRegex = /^\d+$/;
      // Accept other alphanumeric IDs (minimum 8 characters for security)
      const alphanumericRegex = /^[a-zA-Z0-9\-_]{8,36}$/;
      
      return uuidRegex.test(id) || customUuidRegex.test(id) || numericRegex.test(id) || alphanumericRegex.test(id);
    };
    
    if (!isValidId(paramValue)) {
      return res.status(400).json({
        error: 'Invalid ID format',
        message: `Parameter '${paramName}' must be a valid identifier (UUID, numeric, or alphanumeric)`
      });
    }

    (req as ValidatedRequest).validatedData = {
      [paramName]: paramValue.toLowerCase()
    };

    try {
      await handler(req as ValidatedRequest, res);
    } catch (error) {
      console.error('Handler error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An unexpected error occurred'
        });
      }
    }
  };
}

/**
 * Legacy function for backward compatibility
 * @deprecated Use withIDValidation instead
 */
export const withUUIDValidation = withIDValidation;