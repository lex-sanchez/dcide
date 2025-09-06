// In-memory cache for rate limiting
export interface ActionRecord {
  timestamp: number;
  action: 'vote' | 'skip' | 'create';
}

export class RateLimitCache {
  private cache: Map<string, ActionRecord[]> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up old entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  /**
   * Record a new action for a user
   */
  recordAction(userId: string, action: 'vote' | 'skip' | 'create'): void {
    const now = Date.now();
    const userActions = this.cache.get(userId) || [];
    
    userActions.push({
      timestamp: now,
      action
    });
    
    this.cache.set(userId, userActions);
  }

  /**
   * Get recent actions for a user within the specified time window
   */
  getRecentActions(userId: string, windowMs: number): ActionRecord[] {
    const userActions = this.cache.get(userId) || [];
    const cutoff = Date.now() - windowMs;
    
    return userActions.filter(action => action.timestamp > cutoff);
  }

  /**
   * Get action count for a user within the specified time window
   */
  getActionCount(userId: string, windowMs: number): number {
    return this.getRecentActions(userId, windowMs).length;
  }

  /**
   * Check if user has exceeded rate limits
   */
  checkRateLimit(userId: string, limitsPerMinute: number, limitsPerHour: number): {
    allowed: boolean;
    minuteCount: number;
    hourCount: number;
    resetTimeMinute: number;
    resetTimeHour: number;
  } {
    const now = Date.now();
    const minuteWindow = 60 * 1000; // 1 minute
    const hourWindow = 60 * 60 * 1000; // 1 hour
    
    const minuteActions = this.getRecentActions(userId, minuteWindow);
    const hourActions = this.getRecentActions(userId, hourWindow);
    
    const minuteCount = minuteActions.length;
    const hourCount = hourActions.length;
    
    // Calculate reset times (when the oldest action in the window expires)
    const oldestMinuteAction = minuteActions.length > 0 ? Math.min(...minuteActions.map(a => a.timestamp)) : now;
    const oldestHourAction = hourActions.length > 0 ? Math.min(...hourActions.map(a => a.timestamp)) : now;
    
    const resetTimeMinute = oldestMinuteAction + minuteWindow;
    const resetTimeHour = oldestHourAction + hourWindow;
    
    const allowed = minuteCount < limitsPerMinute && hourCount < limitsPerHour;
    
    return {
      allowed,
      minuteCount,
      hourCount,
      resetTimeMinute,
      resetTimeHour
    };
  }

  /**
   * Clean up old entries (older than 1 hour)
   */
  private cleanup(): void {
    const cutoff = Date.now() - (60 * 60 * 1000); // 1 hour ago
    
    for (const [userId, actions] of this.cache.entries()) {
      const filteredActions = actions.filter(action => action.timestamp > cutoff);
      
      if (filteredActions.length === 0) {
        // Remove user entirely if no recent actions
        this.cache.delete(userId);
      } else {
        // Update with filtered actions
        this.cache.set(userId, filteredActions);
      }
    }
  }

  /**
   * Get cache statistics for monitoring
   */
  getStats(): {
    totalUsers: number;
    totalActions: number;
    memoryUsage: number;
  } {
    const totalUsers = this.cache.size;
    let totalActions = 0;
    
    for (const actions of this.cache.values()) {
      totalActions += actions.length;
    }
    
    // Rough memory estimation (not exact)
    const memoryUsage = totalUsers * 50 + totalActions * 20; // bytes
    
    return {
      totalUsers,
      totalActions,
      memoryUsage
    };
  }

  /**
   * Clear all cache data (for testing)
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Cleanup interval when shutting down
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.cache.clear();
  }
}

// Global cache instance
export const rateLimitCache = new RateLimitCache();

// Graceful shutdown
process.on('SIGTERM', () => {
  rateLimitCache.destroy();
});

process.on('SIGINT', () => {
  rateLimitCache.destroy();
});