import { z } from 'zod';
import DOMPurify from 'isomorphic-dompurify';

// Character limits from PRD
export const LIMITS = {
  TITLE_MAX: 100,
  DESCRIPTION_MAX: 500,
  OPTION_MAX: 50,
  OPTIONS_MIN: 2,
  OPTIONS_MAX: 5
} as const;

// Valid time limit options
export const TIME_LIMITS = [
  '10m', '30m', '1h', '3h', '6h', '12h', '24h'
] as const;

export type TimeLimit = typeof TIME_LIMITS[number];

// Zod schemas for validation
export const DecisionTitleSchema = z
  .string()
  .min(1, 'Title is required')
  .max(LIMITS.TITLE_MAX, `Title cannot exceed ${LIMITS.TITLE_MAX} characters`)
  .trim()
  .refine(
    (title) => title.length > 0,
    'Title cannot be empty or only whitespace'
  )
  .transform((title) => DOMPurify.sanitize(title, { ALLOWED_TAGS: [] }));

export const DecisionDescriptionSchema = z
  .string()
  .max(LIMITS.DESCRIPTION_MAX, `Description cannot exceed ${LIMITS.DESCRIPTION_MAX} characters`)
  .optional()
  .nullable()
  .transform((desc) => 
    desc && desc.trim().length > 0 
      ? DOMPurify.sanitize(desc.trim(), { ALLOWED_TAGS: [] })
      : null
  );

export const OptionSchema = z
  .string()
  .min(1, 'Option cannot be empty')
  .max(LIMITS.OPTION_MAX, `Option cannot exceed ${LIMITS.OPTION_MAX} characters`)
  .trim()
  .transform((option) => DOMPurify.sanitize(option, { ALLOWED_TAGS: [] }));

export const OptionsArraySchema = z
  .array(OptionSchema)
  .min(LIMITS.OPTIONS_MIN, `Must provide at least ${LIMITS.OPTIONS_MIN} options`)
  .max(LIMITS.OPTIONS_MAX, `Cannot provide more than ${LIMITS.OPTIONS_MAX} options`)
  .refine(
    (options) => {
      const uniqueOptions = new Set(options.map(opt => opt.toLowerCase()));
      return uniqueOptions.size === options.length;
    },
    'All options must be unique (case-insensitive)'
  );

export const TimeLimitSchema = z
  .enum(TIME_LIMITS, {
    message: `Time limit must be one of: ${TIME_LIMITS.join(', ')}`
  });

export const UUIDSchema = z
  .string()
  .uuid('Must be a valid UUID format');

export const CreateDecisionSchema = z.object({
  title: DecisionTitleSchema,
  description: DecisionDescriptionSchema,
  options: OptionsArraySchema,
  timeLimit: TimeLimitSchema
});

export const UpdateDecisionSchema = z.object({
  title: DecisionTitleSchema.optional(),
  description: DecisionDescriptionSchema.optional()
});

// Validation result types
export interface ValidationResult<T = any> {
  success: boolean;
  data?: T;
  errors?: Array<{
    field: string;
    message: string;
    code: string;
  }>;
}

export interface DecisionValidationData {
  title: string;
  description: string | null;
  options: string[];
  timeLimit: TimeLimit;
}

export class DecisionValidator {
  /**
   * Validate decision creation data
   */
  static validateCreate(data: unknown): ValidationResult<DecisionValidationData> {
    const result = CreateDecisionSchema.safeParse(data);
    
    if (!result.success) {
      return {
        success: false,
        errors: result.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }))
      };
    }

    return {
      success: true,
      data: result.data
    };
  }

  /**
   * Validate decision update data
   */
  static validateUpdate(data: unknown): ValidationResult {
    const result = UpdateDecisionSchema.safeParse(data);
    
    if (!result.success) {
      return {
        success: false,
        errors: result.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }))
      };
    }

    return {
      success: true,
      data: result.data
    };
  }

  /**
   * Validate just the title
   */
  static validateTitle(title: unknown): ValidationResult<string> {
    const result = DecisionTitleSchema.safeParse(title);
    
    if (!result.success) {
      return {
        success: false,
        errors: [{
          field: 'title',
          message: result.error.issues[0]?.message || 'Invalid title',
          code: result.error.issues[0]?.code || 'invalid'
        }]
      };
    }

    return { success: true, data: result.data };
  }

  /**
   * Validate options array
   */
  static validateOptions(options: unknown): ValidationResult<string[]> {
    const result = OptionsArraySchema.safeParse(options);
    
    if (!result.success) {
      return {
        success: false,
        errors: result.error.issues.map(issue => ({
          field: `options${issue.path.length > 0 ? '.' + issue.path.join('.') : ''}`,
          message: issue.message,
          code: issue.code
        }))
      };
    }

    return { success: true, data: result.data };
  }

  /**
   * Validate time limit
   */
  static validateTimeLimit(timeLimit: unknown): ValidationResult<TimeLimit> {
    const result = TimeLimitSchema.safeParse(timeLimit);
    
    if (!result.success) {
      return {
        success: false,
        errors: [{
          field: 'timeLimit',
          message: result.error.issues[0]?.message || 'Invalid time limit',
          code: result.error.issues[0]?.code || 'invalid'
        }]
      };
    }

    return { success: true, data: result.data };
  }

  /**
   * Validate decision ID (UUID format)
   */
  static validateDecisionId(id: unknown): ValidationResult<string> {
    const result = UUIDSchema.safeParse(id);
    
    if (!result.success) {
      return {
        success: false,
        errors: [{
          field: 'id',
          message: result.error.issues[0]?.message || 'Invalid decision ID format',
          code: result.error.issues[0]?.code || 'invalid'
        }]
      };
    }

    return { success: true, data: result.data };
  }

  /**
   * Calculate expiry date from time limit
   */
  static calculateExpiryDate(timeLimit: TimeLimit): Date {
    const now = Date.now();
    const timeMs = this.timeLimitToMs(timeLimit);
    return new Date(now + timeMs);
  }

  /**
   * Convert time limit string to milliseconds
   */
  static timeLimitToMs(timeLimit: TimeLimit): number {
    const timeMap: Record<TimeLimit, number> = {
      '10m': 10 * 60 * 1000,
      '30m': 30 * 60 * 1000,
      '1h': 60 * 60 * 1000,
      '3h': 3 * 60 * 60 * 1000,
      '6h': 6 * 60 * 60 * 1000,
      '12h': 12 * 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000
    };

    return timeMap[timeLimit] || timeMap['1h']; // Default to 1 hour
  }

  /**
   * Get human-readable time limit
   */
  static timeLimitToHuman(timeLimit: TimeLimit): string {
    const timeMap: Record<TimeLimit, string> = {
      '10m': '10 minutes',
      '30m': '30 minutes',
      '1h': '1 hour',
      '3h': '3 hours',
      '6h': '6 hours',
      '12h': '12 hours',
      '24h': '24 hours'
    };

    return timeMap[timeLimit] || 'Unknown';
  }

  /**
   * Batch validate multiple decisions
   */
  static validateBatch(decisions: unknown[]): ValidationResult<DecisionValidationData[]> {
    const results = decisions.map((decision, index) => ({
      index,
      ...this.validateCreate(decision)
    }));

    const errors = results
      .filter(r => !r.success)
      .flatMap(r => 
        r.errors?.map(e => ({
          ...e,
          field: `[${r.index}].${e.field}`
        })) || []
      );

    if (errors.length > 0) {
      return { success: false, errors };
    }

    const validData = results
      .map(r => r.data)
      .filter(Boolean) as DecisionValidationData[];

    return { success: true, data: validData };
  }

  /**
   * Validate decision ownership and state
   */
  static validateOwnership(
    decision: { user_id: string; is_active: boolean },
    userId: string,
    requireActive: boolean = false
  ): ValidationResult {
    if (decision.user_id !== userId) {
      return {
        success: false,
        errors: [{
          field: 'ownership',
          message: 'You can only modify your own decisions',
          code: 'forbidden'
        }]
      };
    }

    if (requireActive && !decision.is_active) {
      return {
        success: false,
        errors: [{
          field: 'state',
          message: 'This decision is already closed',
          code: 'invalid_state'
        }]
      };
    }

    return { success: true };
  }
}

// Export convenience functions
export const validateDecisionCreate = DecisionValidator.validateCreate;
export const validateDecisionUpdate = DecisionValidator.validateUpdate;
export const validateTitle = DecisionValidator.validateTitle;
export const validateOptions = DecisionValidator.validateOptions;
export const validateTimeLimit = DecisionValidator.validateTimeLimit;
export const calculateExpiryDate = DecisionValidator.calculateExpiryDate;