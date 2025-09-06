import { LIMITS } from '../constants';

// Decision Validation
export function validateDecisionTitle(title: string): boolean {
  return title.trim().length >= LIMITS.DECISION_TITLE_MIN && 
         title.trim().length <= LIMITS.DECISION_TITLE_MAX;
}

export function validateDecisionDescription(description: string): boolean {
  return description.length <= LIMITS.DECISION_DESCRIPTION_MAX;
}

export function validateOptionText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length >= LIMITS.OPTION_TEXT_MIN && 
         trimmed.length <= LIMITS.OPTION_TEXT_MAX;
}

export function validateOptionsCount(options: string[]): boolean {
  return options.length >= LIMITS.MIN_OPTIONS && 
         options.length <= LIMITS.MAX_OPTIONS;
}

export function validateAllOptions(options: string[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!validateOptionsCount(options)) {
    errors.push(`Must have between ${LIMITS.MIN_OPTIONS} and ${LIMITS.MAX_OPTIONS} options`);
  }
  
  options.forEach((option, index) => {
    if (!validateOptionText(option)) {
      errors.push(`Option ${index + 1}: Must be between ${LIMITS.OPTION_TEXT_MIN} and ${LIMITS.OPTION_TEXT_MAX} characters`);
    }
  });
  
  // Check for duplicate options
  const uniqueOptions = new Set(options.map(opt => opt.trim().toLowerCase()));
  if (uniqueOptions.size !== options.length) {
    errors.push('All options must be unique');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

export function validateDuration(durationMinutes: number): boolean {
  const validDurations = [10, 30, 60, 180, 360, 720, 1440];
  return validDurations.includes(durationMinutes);
}

// User Validation
export function validateUsername(username: string): boolean {
  const regex = /^[a-zA-Z0-9_]{3,20}$/;
  return regex.test(username);
}

export function validateEmail(email: string): boolean {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
}

export function validatePassword(password: string): { 
  valid: boolean; 
  errors: string[];
  strength: 'weak' | 'medium' | 'strong';
} {
  const errors: string[] = [];
  let strength: 'weak' | 'medium' | 'strong' = 'weak';
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  // Calculate strength
  if (errors.length === 0) {
    if (password.length >= 12 && /[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      strength = 'strong';
    } else if (password.length >= 10) {
      strength = 'medium';
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
    strength
  };
}

// API Validation
export function validatePaginationParams(page: number, limit: number): { 
  valid: boolean; 
  sanitized: { page: number; limit: number };
} {
  const sanitizedPage = Math.max(1, Math.floor(page) || 1);
  const sanitizedLimit = Math.min(
    LIMITS.MAX_PAGE_SIZE, 
    Math.max(1, Math.floor(limit) || LIMITS.DEFAULT_PAGE_SIZE)
  );
  
  return {
    valid: page === sanitizedPage && limit === sanitizedLimit,
    sanitized: {
      page: sanitizedPage,
      limit: sanitizedLimit
    }
  };
}

// Utility Functions
export function sanitizeString(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

export function truncateString(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength - 3) + '...';
}

export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

export function validatePlatform(platform: string): platform is 'ios' | 'android' {
  return platform === 'ios' || platform === 'android';
}

// Time Validation
export function isValidTimestamp(timestamp: string): boolean {
  const date = new Date(timestamp);
  return !isNaN(date.getTime());
}

export function isFutureTimestamp(timestamp: string): boolean {
  if (!isValidTimestamp(timestamp)) return false;
  return new Date(timestamp).getTime() > Date.now();
}

export function isPastTimestamp(timestamp: string): boolean {
  if (!isValidTimestamp(timestamp)) return false;
  return new Date(timestamp).getTime() < Date.now();
}

// Rate Limiting Helpers
export function canPerformAction(
  lastActionTime: number, 
  cooldownMs: number = LIMITS.COOLDOWN_DURATION_SECONDS * 1000
): boolean {
  return Date.now() - lastActionTime >= cooldownMs;
}

export function getRemainingCooldown(
  lastActionTime: number, 
  cooldownMs: number = LIMITS.COOLDOWN_DURATION_SECONDS * 1000
): number {
  const elapsed = Date.now() - lastActionTime;
  return Math.max(0, cooldownMs - elapsed);
}

// Content Moderation Helpers
export function containsProfanity(text: string): boolean {
  // Basic profanity check - in production, use a proper service
  const profanityWords = ['spam', 'test_profanity']; // Placeholder
  const lowerText = text.toLowerCase();
  return profanityWords.some(word => lowerText.includes(word));
}

export function isSpammy(text: string): boolean {
  // Basic spam detection
  if (text.length < 3) return true;
  
  // Check for excessive repetition
  const words = text.toLowerCase().split(/\s+/);
  const uniqueWords = new Set(words);
  if (words.length > 5 && uniqueWords.size / words.length < 0.3) {
    return true;
  }
  
  // Check for excessive caps
  const capsCount = (text.match(/[A-Z]/g) || []).length;
  if (text.length > 10 && capsCount / text.length > 0.8) {
    return true;
  }
  
  return false;
}