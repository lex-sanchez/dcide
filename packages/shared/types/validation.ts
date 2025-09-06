// Validation types for decision creation and management

// Valid time limit options
export const TIME_LIMITS = [
  '10m', '30m', '1h', '3h', '6h', '12h', '24h'
] as const;

export type TimeLimit = typeof TIME_LIMITS[number];

// Character limits from PRD
export const VALIDATION_LIMITS = {
  TITLE_MAX: 100,
  DESCRIPTION_MAX: 500,
  OPTION_MAX: 50,
  OPTIONS_MIN: 2,
  OPTIONS_MAX: 5
} as const;

// Base validation result interface
export interface ValidationResult<T = any> {
  success: boolean;
  data?: T;
  errors?: ValidationError[];
}

// Validation error structure
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

// Decision validation data (after successful validation)
export interface DecisionValidationData {
  title: string;
  description: string | null;
  options: string[];
  timeLimit: TimeLimit;
}

// Decision update validation data
export interface DecisionUpdateData {
  title?: string;
  description?: string | null;
}

// Create decision validation input
export interface CreateDecisionValidationInput {
  title: string;
  description?: string;
  options: string[];
  timeLimit: TimeLimit;
}

// Update decision validation input
export interface UpdateDecisionValidationInput {
  title?: string;
  description?: string;
}

// Time limit utilities
export interface TimeLimitInfo {
  value: TimeLimit;
  label: string;
  milliseconds: number;
}

export const TIME_LIMIT_INFO: Record<TimeLimit, TimeLimitInfo> = {
  '10m': { value: '10m', label: '10 minutes', milliseconds: 10 * 60 * 1000 },
  '30m': { value: '30m', label: '30 minutes', milliseconds: 30 * 60 * 1000 },
  '1h': { value: '1h', label: '1 hour', milliseconds: 60 * 60 * 1000 },
  '3h': { value: '3h', label: '3 hours', milliseconds: 3 * 60 * 60 * 1000 },
  '6h': { value: '6h', label: '6 hours', milliseconds: 6 * 60 * 60 * 1000 },
  '12h': { value: '12h', label: '12 hours', milliseconds: 12 * 60 * 60 * 1000 },
  '24h': { value: '24h', label: '24 hours', milliseconds: 24 * 60 * 60 * 1000 }
} as const;

// Validation context for ownership checks
export interface ValidationContext {
  userId?: string;
  isAdmin?: boolean;
  isPremium?: boolean;
}

// Ownership validation result
export interface OwnershipValidation {
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
  reason?: string;
}

// Batch validation types
export interface BatchValidationRequest<T> {
  items: T[];
  stopOnFirstError?: boolean;
}

export interface BatchValidationResult<T> {
  success: boolean;
  validItems: T[];
  errors: Array<{
    index: number;
    errors: ValidationError[];
  }>;
  totalProcessed: number;
  totalValid: number;
}

// Sanitization options
export interface SanitizationOptions {
  allowHtml?: boolean;
  maxLength?: number;
  removeSpecialChars?: boolean;
  preserveLineBreaks?: boolean;
}

// Common validation rule types
export interface ValidationRule<T = any> {
  name: string;
  message: string;
  validator: (value: T, context?: ValidationContext) => boolean;
}

export interface ValidationSchema<T = any> {
  rules: ValidationRule<T>[];
  required?: boolean;
  sanitize?: boolean;
  sanitizationOptions?: SanitizationOptions;
}

// API validation response format
export interface ValidationApiResponse<T = any> {
  valid: boolean;
  data?: T;
  errors?: ValidationError[];
  warnings?: string[];
}

// Form validation state (for frontend)
export interface FormValidationState {
  isValid: boolean;
  isValidating: boolean;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
  dirty: Record<string, boolean>;
}