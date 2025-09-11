# Task 407: Implement Streak Reset Background Scheduler

## Overview
Create a comprehensive background scheduling system that automatically resets user streaks when they become inactive, sends streak-related notifications, and maintains streak data integrity. This ensures the gamification system works correctly without manual intervention.

## Acceptance Criteria
- [ ] Daily scheduled job to reset inactive user streaks
- [ ] Weekly streak maintenance and cleanup
- [ ] Streak reminder notifications for active users
- [ ] Streak data validation and recovery
- [ ] Performance monitoring and error handling
- [ ] Configurable scheduling and timezone support

## Scheduling Architecture

### Multi-Tier Scheduling System
```typescript
// apps/backend/lib/schedulers/StreakScheduler.ts
export class StreakScheduler {
  private jobs: Map<string, ScheduledJob> = new Map();
  
  constructor(
    private streakService: StreakCalculationService,
    private notificationService: NotificationService,
    private streakCheckerService: StreakCheckerService
  ) {}

  async initializeScheduler(): Promise<void> {
    // Daily streak reset (runs at 1 AM UTC)
    this.scheduleJob('daily-streak-reset', '0 1 * * *', this.runDailyStreakReset);
    
    // Daily streak reminders (runs at 8 PM in each timezone)
    this.scheduleJob('streak-reminders', '0 20 * * *', this.runStreakReminders);
    
    // Weekly streak cleanup (runs at 2 AM UTC on Sundays)
    this.scheduleJob('weekly-cleanup', '0 2 * * 0', this.runWeeklyCleanup);
    
    // Hourly streak data validation (runs every hour)
    this.scheduleJob('streak-validation', '0 * * * *', this.runStreakValidation);
  }

  private scheduleJob(
    name: string, 
    cronPattern: string, 
    handler: () => Promise<void>
  ): void {
    const job = cron.schedule(cronPattern, async () => {
      console.log(`Starting scheduled job: ${name}`);
      const startTime = Date.now();
      
      try {
        await handler();
        const duration = Date.now() - startTime;
        console.log(`Completed job ${name} in ${duration}ms`);
        
        await this.logJobExecution(name, 'success', duration);
      } catch (error) {
        const duration = Date.now() - startTime;
        console.error(`Job ${name} failed after ${duration}ms:`, error);
        
        await this.logJobExecution(name, 'error', duration, error.message);
        await this.alertJobFailure(name, error);
      }
    });

    this.jobs.set(name, job);
  }

  // Daily streak reset handler
  private async runDailyStreakReset(): Promise<void> {
    console.log('Starting daily streak reset...');
    
    const result = await this.streakCheckerService.checkAndResetInactiveStreaks();
    
    console.log(`Daily streak reset completed:`, {
      checked: result.checked,
      reset: result.reset,
      errors: result.errors.length
    });

    // Send summary to monitoring
    await this.sendDailyReport(result);
  }

  // Streak reminder handler
  private async runStreakReminders(): Promise<void> {
    console.log('Starting streak reminders...');
    
    const usersToRemind = await this.getUsersForStreakReminder();
    let sent = 0;
    let failed = 0;

    for (const user of usersToRemind) {
      try {
        await this.sendStreakReminder(user);
        sent++;
      } catch (error) {
        console.error(`Failed to send streak reminder to ${user.id}:`, error);
        failed++;
      }
    }

    console.log(`Streak reminders completed: ${sent} sent, ${failed} failed`);
  }

  // Weekly cleanup handler
  private async runWeeklyCleanup(): Promise<void> {
    console.log('Starting weekly streak cleanup...');
    
    await Promise.all([
      this.cleanupOldStreakHistory(),
      this.optimizeStreakTables(),
      this.generateWeeklyStreakReport()
    ]);

    console.log('Weekly cleanup completed');
  }

  // Hourly validation handler
  private async runStreakValidation(): Promise<void> {
    const inconsistencies = await this.validateStreakData();
    
    if (inconsistencies.length > 0) {
      console.warn(`Found ${inconsistencies.length} streak data inconsistencies`);
      await this.fixStreakInconsistencies(inconsistencies);
    }
  }
}
```

### Streak Reset Service Implementation
```typescript
// apps/backend/lib/services/AdvancedStreakResetService.ts
export class AdvancedStreakResetService extends StreakCheckerService {
  async checkAndResetInactiveStreaks(): Promise<StreakResetResult> {
    const batchSize = 100;
    let offset = 0;
    const results: StreakResetResult = {
      checked: 0,
      reset: 0,
      errors: [],
      notifications_sent: 0
    };

    while (true) {
      const userBatch = await this.getUserBatchForStreakCheck(offset, batchSize);
      
      if (userBatch.length === 0) break;

      const batchResults = await this.processBatch(userBatch);
      
      results.checked += batchResults.checked;
      results.reset += batchResults.reset;
      results.notifications_sent += batchResults.notifications_sent;
      results.errors.push(...batchResults.errors);

      offset += batchSize;
    }

    return results;
  }

  private async processBatch(users: UserProfile[]): Promise<StreakResetResult> {
    const results: StreakResetResult = {
      checked: 0,
      reset: 0,
      errors: [],
      notifications_sent: 0
    };

    // Process users in parallel for better performance
    const batchPromises = users.map(async (user) => {
      try {
        const resetResult = await this.processUserStreakReset(user);
        return resetResult;
      } catch (error) {
        return {
          checked: 1,
          reset: 0,
          notifications_sent: 0,
          error: { userId: user.id, error: error.message }
        };
      }
    });

    const batchResults = await Promise.allSettled(batchPromises);
    
    batchResults.forEach((result) => {
      if (result.status === 'fulfilled') {
        const data = result.value;
        results.checked += data.checked;
        results.reset += data.reset;
        results.notifications_sent += data.notifications_sent;
        if (data.error) results.errors.push(data.error);
      }
    });

    return results;
  }

  private async processUserStreakReset(user: UserProfile): Promise<{
    checked: number;
    reset: number;
    notifications_sent: number;
    error?: { userId: string; error: string };
  }> {
    const result = { checked: 1, reset: 0, notifications_sent: 0 };

    if (user.current_streak === 0) {
      return result; // No streak to reset
    }

    const shouldReset = await this.shouldResetUserStreak(user);
    
    if (shouldReset) {
      // Calculate how many days they've been inactive
      const inactiveDays = await this.getInactiveDays(user);
      
      // Reset the streak
      await this.resetUserStreakWithHistory(user.id, user.current_streak, inactiveDays);
      result.reset = 1;
      
      // Send appropriate notification based on streak length and preferences
      if (await this.shouldSendStreakLostNotification(user)) {
        await this.sendStreakLostNotification(user, inactiveDays);
        result.notifications_sent = 1;
      }
    }

    return result;
  }

  private async resetUserStreakWithHistory(
    userId: string, 
    previousStreak: number, 
    inactiveDays: number
  ): Promise<void> {
    await this.db.query('BEGIN');
    
    try {
      // Reset the streak in profiles table
      await this.db.query(`
        UPDATE profiles 
        SET current_streak = 0, updated_at = NOW()
        WHERE id = $1
      `, [userId]);

      // Log streak reset in history
      await this.db.query(`
        INSERT INTO streak_resets (
          user_id, 
          previous_streak, 
          inactive_days, 
          reset_reason,
          created_at
        ) VALUES ($1, $2, $3, $4, NOW())
      `, [userId, previousStreak, inactiveDays, 'daily_inactivity']);

      await this.db.query('COMMIT');
      
    } catch (error) {
      await this.db.query('ROLLBACK');
      throw error;
    }
  }
}
```

### Streak Reminder System
```typescript
// apps/backend/lib/services/StreakReminderService.ts
export class StreakReminderService {
  async getUsersForStreakReminder(): Promise<UserProfile[]> {
    // Get users with active streaks who haven't voted today
    // and have notifications enabled
    return await this.db.query(`
      SELECT p.*, pt.token as push_token, pt.platform
      FROM profiles p
      LEFT JOIN push_tokens pt ON p.id = pt.user_id
      WHERE p.current_streak > 0
        AND p.current_streak >= 3  -- Only remind users with 3+ day streaks
        AND NOT EXISTS (
          SELECT 1 FROM votes v 
          WHERE v.user_id = p.id 
            AND v.created_at::date = CURRENT_DATE
        )
        AND EXISTS (
          SELECT 1 FROM notification_preferences np
          WHERE np.user_id = p.id
            AND np.streak_reminders = true
        )
    `).then(result => result.rows);
  }

  async sendStreakReminder(user: UserProfile): Promise<void> {
    const reminderType = this.getReminderType(user.current_streak);
    const message = this.getReminderMessage(user.current_streak, reminderType);
    
    await this.notificationService.sendPushNotification(user.id, {
      title: this.getReminderTitle(reminderType),
      body: message,
      data: {
        type: 'streak_reminder',
        current_streak: user.current_streak,
        reminder_type: reminderType
      }
    });

    // Log reminder sent
    await this.logReminderSent(user.id, reminderType);
  }

  private getReminderType(currentStreak: number): string {
    if (currentStreak >= 30) return 'monthly_streak';
    if (currentStreak >= 14) return 'biweekly_streak';
    if (currentStreak >= 7) return 'weekly_streak';
    return 'regular_streak';
  }

  private getReminderMessage(streak: number, type: string): string {
    const messages = {
      'monthly_streak': `🔥 Your ${streak}-day streak is incredible! Don't let it slip away - vote now to keep it going!`,
      'biweekly_streak': `⭐ ${streak} days strong! You're doing amazing - keep your streak alive with a quick vote!`,
      'weekly_streak': `🎯 ${streak}-day streak! You're on fire - don't break the chain now!`,
      'regular_streak': `💪 Keep your ${streak}-day voting streak going! Quick vote needed today.`
    };
    
    return messages[type] || messages['regular_streak'];
  }

  private getReminderTitle(type: string): string {
    const titles = {
      'monthly_streak': 'Monthly Streak Alert! 🔥',
      'biweekly_streak': 'Streak Check-in! ⭐',
      'weekly_streak': 'Week Streak! 🎯',
      'regular_streak': 'Streak Reminder! 💪'
    };
    
    return titles[type] || titles['regular_streak'];
  }
}
```

### Data Validation and Recovery
```typescript
// apps/backend/lib/services/StreakValidationService.ts
export class StreakValidationService {
  async validateStreakData(): Promise<StreakInconsistency[]> {
    const inconsistencies: StreakInconsistency[] = [];
    
    // Check for users with impossible streak data
    const impossibleStreaks = await this.findImpossibleStreaks();
    inconsistencies.push(...impossibleStreaks);
    
    // Check for missing streak history
    const missingHistory = await this.findMissingStreakHistory();
    inconsistencies.push(...missingHistory);
    
    // Check for outdated last_vote_date
    const outdatedVoteDates = await this.findOutdatedVoteDates();
    inconsistencies.push(...outdatedVoteDates);
    
    return inconsistencies;
  }

  private async findImpossibleStreaks(): Promise<StreakInconsistency[]> {
    const result = await this.db.query(`
      SELECT p.id, p.current_streak, p.longest_streak, p.last_vote_date,
             COUNT(DISTINCT DATE(v.created_at)) as actual_consecutive_days
      FROM profiles p
      LEFT JOIN votes v ON p.id = v.user_id 
        AND v.created_at >= (CURRENT_DATE - INTERVAL '365 days')
      WHERE p.current_streak > 0
      GROUP BY p.id, p.current_streak, p.longest_streak, p.last_vote_date
      HAVING p.current_streak > COUNT(DISTINCT DATE(v.created_at))
         OR p.longest_streak < p.current_streak
    `);
    
    return result.rows.map(row => ({
      type: 'impossible_streak',
      userId: row.id,
      details: {
        recorded_streak: row.current_streak,
        actual_voting_days: row.actual_consecutive_days,
        longest_streak: row.longest_streak
      }
    }));
  }

  async fixStreakInconsistencies(inconsistencies: StreakInconsistency[]): Promise<void> {
    for (const inconsistency of inconsistencies) {
      try {
        await this.fixSingleInconsistency(inconsistency);
      } catch (error) {
        console.error(`Failed to fix inconsistency for user ${inconsistency.userId}:`, error);
      }
    }
  }

  private async fixSingleInconsistency(inconsistency: StreakInconsistency): Promise<void> {
    switch (inconsistency.type) {
      case 'impossible_streak':
        await this.recalculateUserStreak(inconsistency.userId);
        break;
      case 'missing_history':
        await this.reconstructStreakHistory(inconsistency.userId);
        break;
      case 'outdated_vote_date':
        await this.updateLastVoteDate(inconsistency.userId);
        break;
    }
  }

  private async recalculateUserStreak(userId: string): Promise<void> {
    const actualStreak = await this.streakService.calculateCurrentStreak(userId);
    
    await this.db.query(`
      UPDATE profiles 
      SET current_streak = $2, 
          longest_streak = GREATEST(longest_streak, $2),
          updated_at = NOW()
      WHERE id = $1
    `, [userId, actualStreak]);
  }
}
```

## Database Schema Additions

### Scheduler Tracking Tables
```sql
-- Job execution log
CREATE TABLE scheduler_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_name TEXT NOT NULL,
  status TEXT NOT NULL, -- 'success', 'error', 'running'
  duration_ms INTEGER,
  error_message TEXT,
  metadata JSONB,
  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

-- Streak reset history
CREATE TABLE streak_resets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  previous_streak INTEGER NOT NULL,
  inactive_days INTEGER NOT NULL,
  reset_reason TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Streak reminder log
CREATE TABLE streak_reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL,
  streak_at_time INTEGER NOT NULL,
  sent_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_scheduler_jobs_name_date ON scheduler_jobs(job_name, started_at);
CREATE INDEX idx_streak_resets_user ON streak_resets(user_id);
CREATE INDEX idx_streak_reminders_user_date ON streak_reminders(user_id, sent_at);
```

## Vercel Cron Jobs Configuration

### Multiple Cron Endpoints
```typescript
// apps/backend/api/cron/daily-streak-reset.ts
export default async function handler(req: Request, res: Response) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  const scheduler = new StreakScheduler(streakService, notificationService, streakCheckerService);
  await scheduler.runDailyStreakReset();
  
  res.json({ success: true });
}

// apps/backend/api/cron/streak-reminders.ts
export default async function handler(req: Request, res: Response) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  const reminderService = new StreakReminderService(notificationService);
  const users = await reminderService.getUsersForStreakReminder();
  
  for (const user of users) {
    await reminderService.sendStreakReminder(user);
  }
  
  res.json({ success: true, reminded_users: users.length });
}
```

### Vercel Configuration
```json
// vercel.json
{
  "crons": [
    {
      "path": "/api/cron/daily-streak-reset",
      "schedule": "0 1 * * *"
    },
    {
      "path": "/api/cron/streak-reminders", 
      "schedule": "0 20 * * *"
    },
    {
      "path": "/api/cron/weekly-cleanup",
      "schedule": "0 2 * * 0"
    },
    {
      "path": "/api/cron/streak-validation",
      "schedule": "0 */6 * * *"
    }
  ]
}
```

## Files to Create/Modify
- `apps/backend/lib/schedulers/StreakScheduler.ts` - Main scheduler service
- `apps/backend/lib/services/AdvancedStreakResetService.ts` - Enhanced reset service  
- `apps/backend/lib/services/StreakReminderService.ts` - Reminder notification service
- `apps/backend/lib/services/StreakValidationService.ts` - Data validation service
- `apps/backend/api/cron/daily-streak-reset.ts` - Daily reset cron endpoint
- `apps/backend/api/cron/streak-reminders.ts` - Reminder cron endpoint
- `apps/backend/api/cron/weekly-cleanup.ts` - Weekly maintenance endpoint
- `apps/backend/api/cron/streak-validation.ts` - Validation cron endpoint
- `supabase/migrations/20240907_scheduler_tables.sql` - Scheduler tracking tables

## Performance Considerations
- Batch processing for large user sets
- Efficient database queries with proper indexing
- Parallel processing where safe
- Job execution monitoring and alerting
- Graceful handling of long-running tasks

## Monitoring and Alerting
- Job execution success/failure rates
- Processing time trends
- Data inconsistency alerts
- User engagement metrics from reminders
- Error rate thresholds and notifications

## Estimated Effort
**3-4 days**

## Definition of Done
- All scheduled jobs running correctly on schedule
- Streak resets working accurately across timezones
- Reminder notifications sending appropriately
- Data validation catching and fixing inconsistencies
- Performance optimized for scale
- Comprehensive logging and monitoring
- Error handling and recovery mechanisms working
- Manual testing confirms correct streak behavior