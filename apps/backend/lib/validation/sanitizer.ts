import DOMPurify from 'isomorphic-dompurify';
import validator from 'validator';

export class InputSanitizer {
  /**
   * Sanitize text content (titles, descriptions, options)
   */
  static sanitizeText(text: string): string {
    if (!text || typeof text !== 'string') {
      return '';
    }

    // Remove HTML tags
    let sanitized = DOMPurify.sanitize(text, { ALLOWED_TAGS: [] });
    
    // Normalize whitespace
    sanitized = sanitized.replace(/\s+/g, ' ').trim();
    
    // Remove control characters but keep basic punctuation
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    
    return sanitized;
  }

  /**
   * Validate and sanitize email addresses
   */
  static sanitizeEmail(email: string): string | null {
    if (!email || typeof email !== 'string') {
      return null;
    }

    const sanitized = validator.normalizeEmail(email.trim().toLowerCase());
    return (sanitized && validator.isEmail(sanitized)) ? sanitized : null;
  }

  /**
   * Sanitize username
   */
  static sanitizeUsername(username: string): string {
    if (!username || typeof username !== 'string') {
      return '';
    }

    // Allow alphanumeric, underscore, hyphen
    return username
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .substring(0, 30);
  }

  /**
   * Sanitize and validate UUID
   */
  static sanitizeUUID(uuid: string): string | null {
    if (!uuid || typeof uuid !== 'string') {
      return null;
    }

    const sanitized = uuid.trim().toLowerCase();
    return validator.isUUID(sanitized) ? sanitized : null;
  }

  /**
   * Remove potentially dangerous patterns
   */
  static removeDangerousPatterns(text: string): string {
    if (!text || typeof text !== 'string') {
      return '';
    }

    // Remove SQL injection patterns
    let clean = text.replace(/(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER)\b)/gi, '');
    
    // Remove script tags and javascript protocols
    clean = clean.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    clean = clean.replace(/javascript:/gi, '');
    
    // Remove common XSS patterns
    clean = clean.replace(/on\w+\s*=/gi, '');
    
    return clean;
  }

  /**
   * Sanitize search query
   */
  static sanitizeSearchQuery(query: string): string {
    if (!query || typeof query !== 'string') {
      return '';
    }

    // Basic sanitization for search
    return query
      .trim()
      .replace(/[<>'"]/g, '') // Remove potentially dangerous characters
      .substring(0, 100); // Limit length
  }

  /**
   * Sanitize filename
   */
  static sanitizeFilename(filename: string): string {
    if (!filename || typeof filename !== 'string') {
      return '';
    }

    // Remove path traversal and dangerous characters
    return filename
      .replace(/[^a-zA-Z0-9._-]/g, '')
      .replace(/\.\./g, '') // Remove path traversal
      .substring(0, 255); // Limit length
  }

  /**
   * Sanitize URL
   */
  static sanitizeUrl(url: string): string | null {
    if (!url || typeof url !== 'string') {
      return null;
    }

    try {
      const sanitized = url.trim();
      
      // Basic URL validation
      if (!validator.isURL(sanitized, {
        protocols: ['http', 'https'],
        require_protocol: true
      })) {
        return null;
      }

      return sanitized;
    } catch {
      return null;
    }
  }

  /**
   * Sanitize integer input
   */
  static sanitizeInteger(value: unknown, min?: number, max?: number): number | null {
    const num = parseInt(String(value), 10);
    
    if (isNaN(num)) {
      return null;
    }

    if (min !== undefined && num < min) {
      return null;
    }

    if (max !== undefined && num > max) {
      return null;
    }

    return num;
  }

  /**
   * Sanitize boolean input
   */
  static sanitizeBoolean(value: unknown): boolean {
    if (typeof value === 'boolean') {
      return value;
    }

    const str = String(value).toLowerCase().trim();
    return str === 'true' || str === '1' || str === 'yes';
  }

  /**
   * Sanitize array of strings
   */
  static sanitizeStringArray(arr: unknown, maxItems: number = 10): string[] {
    if (!Array.isArray(arr)) {
      return [];
    }

    return arr
      .slice(0, maxItems)
      .map(item => this.sanitizeText(String(item)))
      .filter(item => item.length > 0);
  }

  /**
   * Comprehensive sanitization for decision content
   */
  static sanitizeDecisionContent(content: {
    title?: string;
    description?: string;
    options?: string[];
  }): {
    title: string;
    description: string | null;
    options: string[];
  } {
    return {
      title: this.sanitizeText(content.title || ''),
      description: content.description ? this.sanitizeText(content.description) : null,
      options: this.sanitizeStringArray(content.options || [], 5)
    };
  }
}