# Task 411: Implement Gamification Notifications Service

## Overview
Create a comprehensive notification service that handles all gamification-related notifications including points awards, streak milestones, achievement unlocks, and engagement reminders. This service will trigger push notifications to keep users engaged with the app.

## Acceptance Criteria
- [ ] Notification service for all gamification events
- [ ] Push notification integration with Expo
- [ ] User notification preferences management
- [ ] Smart notification timing and frequency limits
- [ ] Rich notification content with actions
- [ ] A/B testing framework for notification messaging
- [ ] Analytics tracking for notification performance

## Notification Types and Triggers

### Points-Related Notifications
```typescript
export enum PointsNotificationType {
  POINTS_AWARDED = 'points_awarded',
  MILESTONE_REACHED = 'milestone_reached',
  WEEKLY_SUMMARY = 'weekly_summary',
  LEADERBOARD_CHANGE = 'leaderboard_change'
}

interface PointsNotificationPayload {
  type: PointsNotificationType;
  points_earned: number;
  reason: string;
  total_points: number;
  rank_change?: number;
  milestone_type?: string;
}
```

### Streak-Related Notifications
```typescript
export enum StreakNotificationType {
  STREAK_REMINDER = 'streak_reminder',
  STREAK_MILESTONE = 'streak_milestone',
  STREAK_LOST = 'streak_lost',
  STREAK_RECOVERED = 'streak_recovered'
}

interface StreakNotificationPayload {
  type: StreakNotificationType;
  current_streak: number;
  longest_streak: number;
  milestone_reached?: string;
  hours_remaining?: number;
}
```

### Achievement Notifications
```typescript
export enum AchievementNotificationType {
  ACHIEVEMENT_UNLOCKED = 'achievement_unlocked',
  PROGRESS_UPDATE = 'progress_update',
  RARE_ACHIEVEMENT = 'rare_achievement'
}

interface AchievementNotificationPayload {
  type: AchievementNotificationType;
  achievement_id: string;
  achievement_name: string;
  achievement_icon: string;
  points_awarded: number;
  progress_percentage?: number;
  rarity_percentage?: number;
}
```

## Core Notification Service

### GamificationNotificationService Implementation
```typescript
// apps/backend/lib/services/GamificationNotificationService.ts
export class GamificationNotificationService {
  constructor(
    private expo: Expo,
    private userPreferencesService: UserNotificationPreferencesService,
    private notificationTemplateService: NotificationTemplateService,
    private analyticsService: AnalyticsService
  ) {}

  // Points Notifications
  async sendPointsAwardedNotification(
    userId: string, 
    payload: PointsNotificationPayload
  ): Promise<void> {
    const preferences = await this.userPreferencesService.getUserPreferences(userId);
    
    if (!preferences.points_notifications_enabled) {
      return;
    }

    // Apply smart frequency limiting
    const shouldSend = await this.shouldSendPointsNotification(userId, payload);
    if (!shouldSend) {
      return;
    }

    const template = await this.notificationTemplateService.getTemplate(
      payload.type,
      payload
    );

    await this.sendNotification(userId, {
      title: template.title,
      body: template.body,
      data: {
        type: payload.type,
        points: payload.points_earned,
        reason: payload.reason,
        screen: 'Profile',
        tab: 'overview'
      },
      sound: 'default',
      badge: await this.getBadgeCount(userId)
    });

    // Track notification sent
    await this.analyticsService.trackNotificationSent(userId, payload.type);
  }

  async sendStreakMilestoneNotification(
    userId: string,
    payload: StreakNotificationPayload
  ): Promise<void> {
    const preferences = await this.userPreferencesService.getUserPreferences(userId);
    
    if (!preferences.streak_notifications_enabled) {
      return;
    }

    const template = await this.getStreakNotificationTemplate(payload);
    
    await this.sendNotification(userId, {
      title: template.title,
      body: template.body,
      data: {
        type: payload.type,
        streak: payload.current_streak,
        milestone: payload.milestone_reached,
        screen: 'Profile',
        tab: 'overview'
      },
      sound: payload.type === StreakNotificationType.STREAK_MILESTONE ? 'celebration' : 'default',
      badge: await this.getBadgeCount(userId),
      categoryId: 'streak',
      actions: [
        {
          id: 'vote_now',
          title: 'Vote Now',
          options: { foreground: true }
        },
        {
          id: 'view_streak',
          title: 'View Streak',
          options: { foreground: false }
        }
      ]
    });

    await this.analyticsService.trackNotificationSent(userId, payload.type);
  }

  async sendAchievementUnlockedNotification(
    userId: string,
    payload: AchievementNotificationPayload
  ): Promise<void> {
    const preferences = await this.userPreferencesService.getUserPreferences(userId);
    
    if (!preferences.achievement_notifications_enabled) {
      return;
    }

    const template = await this.getAchievementNotificationTemplate(payload);
    
    await this.sendNotification(userId, {
      title: template.title,
      body: template.body,
      data: {
        type: payload.type,
        achievement_id: payload.achievement_id,
        points: payload.points_awarded,
        screen: 'Profile',
        tab: 'achievements'
      },
      sound: payload.type === AchievementNotificationType.RARE_ACHIEVEMENT ? 'fanfare' : 'achievement',
      badge: await this.getBadgeCount(userId),
      categoryId: 'achievement',
      actions: [
        {
          id: 'view_achievement',
          title: 'View Achievement',
          options: { foreground: true }
        },
        {
          id: 'share_achievement',
          title: 'Share',
          options: { foreground: false }
        }
      ]
    });

    await this.analyticsService.trackNotificationSent(userId, payload.type);
  }

  // Smart frequency limiting
  private async shouldSendPointsNotification(
    userId: string,
    payload: PointsNotificationPayload
  ): Promise<boolean> {
    // Don't spam users with low-value point notifications
    if (payload.points_earned < 5 && payload.type === PointsNotificationType.POINTS_AWARDED) {
      const recentNotifications = await this.getRecentNotifications(userId, '1 hour');
      const pointsNotifications = recentNotifications.filter(n => 
        n.type === PointsNotificationType.POINTS_AWARDED
      );
      
      // Limit to 3 low-value point notifications per hour
      if (pointsNotifications.length >= 3) {
        return false;
      }
    }

    // Always send milestone notifications
    if (payload.type === PointsNotificationType.MILESTONE_REACHED) {
      return true;
    }

    // Check daily limits
    const dailyCount = await this.getDailyNotificationCount(userId);
    const dailyLimit = await this.userPreferencesService.getDailyNotificationLimit(userId);
    
    return dailyCount < dailyLimit;
  }

  // Core notification sending
  private async sendNotification(
    userId: string,
    notification: NotificationContent
  ): Promise<void> {
    const pushTokens = await this.getPushTokens(userId);
    
    if (pushTokens.length === 0) {
      console.log(`No push tokens found for user ${userId}`);
      return;
    }

    const messages = pushTokens.map(token => ({
      to: token.token,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      sound: notification.sound,
      badge: notification.badge,
      categoryId: notification.categoryId,
      channelId: this.getChannelId(notification.categoryId),
      priority: 'high',
      ttl: 3600 // 1 hour
    }));

    try {
      const chunks = this.expo.chunkPushNotifications(messages);
      
      for (const chunk of chunks) {
        const ticketChunk = await this.expo.sendPushNotificationsAsync(chunk);
        await this.handlePushReceipts(ticketChunk, userId);
      }
      
    } catch (error) {
      console.error(`Failed to send notification to user ${userId}:`, error);
      throw error;
    }
  }

  private async handlePushReceipts(
    tickets: ExpoPushTicket[],
    userId: string
  ): Promise<void> {
    // Handle delivery receipts and update token validity
    for (const ticket of tickets) {
      if (ticket.status === 'error') {
        console.error('Push notification error:', ticket.message);
        
        if (ticket.details?.error === 'DeviceNotRegistered') {
          await this.removePushToken(userId, ticket.id);
        }
      }
    }
  }
}
```

## Notification Templates and Personalization

### Dynamic Template Service
```typescript
// apps/backend/lib/services/NotificationTemplateService.ts
export class NotificationTemplateService {
  private templates: Map<string, NotificationTemplate> = new Map();
  private abTestService: ABTestService;

  constructor(abTestService: ABTestService) {
    this.abTestService = abTestService;
    this.initializeTemplates();
  }

  private initializeTemplates(): void {
    // Points awarded templates
    this.templates.set('points_awarded_small', {
      variants: [
        {
          title: 'Points Earned! 🎉',
          body: 'You earned {points} points for {reason}!'
        },
        {
          title: 'Nice work! ⭐',
          body: '+{points} points for {reason}. Keep it up!'
        },
        {
          title: 'Points added! 💰',
          body: '{points} points added to your account!'
        }
      ]
    });

    this.templates.set('points_awarded_large', {
      variants: [
        {
          title: 'Big Points! 🚀',
          body: 'Wow! You just earned {points} points for {reason}!'
        },
        {
          title: 'Amazing! 🌟',
          body: '{points} points earned! You\'re on fire!'
        }
      ]
    });

    // Streak templates
    this.templates.set('streak_milestone_weekly', {
      variants: [
        {
          title: 'Week Streak! 🔥',
          body: '7 days straight! You\'re building a great habit!'
        },
        {
          title: 'Weekly Warrior! ⚔️',
          body: 'One week voting streak achieved! Incredible!'
        }
      ]
    });

    this.templates.set('streak_reminder', {
      variants: [
        {
          title: 'Keep your streak! 🔥',
          body: 'Your {streak}-day streak needs a vote today!'
        },
        {
          title: 'Streak Alert! ⚡',
          body: 'Don\'t break your {streak}-day streak - vote now!'
        },
        {
          title: 'Streak at risk! 🚨',
          body: '{hours_remaining} hours left to keep your {streak}-day streak!'
        }
      ]
    });

    // Achievement templates
    this.templates.set('achievement_unlocked', {
      variants: [
        {
          title: 'Achievement Unlocked! 🏆',
          body: 'You earned "{achievement_name}" and {points} points!'
        },
        {
          title: 'New Achievement! 🎖️',
          body: '"{achievement_name}" unlocked! +{points} points!'
        }
      ]
    });
  }

  async getTemplate(
    templateKey: string,
    context: any,
    userId?: string
  ): Promise<RenderedTemplate> {
    const template = this.templates.get(templateKey);
    
    if (!template) {
      throw new Error(`Template not found: ${templateKey}`);
    }

    // Select variant based on A/B testing
    const variant = await this.abTestService.selectVariant(
      `notification_${templateKey}`,
      template.variants,
      userId
    );

    // Render template with context
    return {
      title: this.renderTemplate(variant.title, context),
      body: this.renderTemplate(variant.body, context)
    };
  }

  private renderTemplate(template: string, context: any): string {
    return template.replace(/{(\w+)}/g, (match, key) => {
      return context[key] || match;
    });
  }

  // Personalization based on user behavior
  async getPersonalizedTemplate(
    userId: string,
    baseTemplate: string,
    context: any
  ): Promise<RenderedTemplate> {
    const userProfile = await this.getUserEngagementProfile(userId);
    
    // Adjust messaging based on engagement level
    if (userProfile.engagement_level === 'high') {
      context.tone = 'enthusiastic';
    } else if (userProfile.engagement_level === 'low') {
      context.tone = 'encouraging';
    }

    // Use different templates based on time of day
    const hour = new Date().getHours();
    if (hour < 12) {
      context.greeting = 'Good morning';
    } else if (hour < 18) {
      context.greeting = 'Good afternoon';
    } else {
      context.greeting = 'Good evening';
    }

    return this.getTemplate(baseTemplate, context, userId);
  }
}
```

## User Notification Preferences

### Preference Management Service
```typescript
// apps/backend/lib/services/UserNotificationPreferencesService.ts
export interface NotificationPreferences {
  points_notifications_enabled: boolean;
  streak_notifications_enabled: boolean;
  achievement_notifications_enabled: boolean;
  reminder_notifications_enabled: boolean;
  daily_limit: number;
  quiet_hours_start: number; // 24-hour format
  quiet_hours_end: number;
  timezone: string;
  frequency_preference: 'immediate' | 'batched' | 'summary';
}

export class UserNotificationPreferencesService {
  async getUserPreferences(userId: string): Promise<NotificationPreferences> {
    const preferences = await this.db.query(`
      SELECT * FROM notification_preferences 
      WHERE user_id = $1
    `, [userId]);

    if (preferences.rows.length === 0) {
      return this.getDefaultPreferences();
    }

    return preferences.rows[0];
  }

  async updatePreferences(
    userId: string,
    updates: Partial<NotificationPreferences>
  ): Promise<void> {
    await this.db.query(`
      INSERT INTO notification_preferences (
        user_id, points_notifications_enabled, streak_notifications_enabled,
        achievement_notifications_enabled, reminder_notifications_enabled,
        daily_limit, quiet_hours_start, quiet_hours_end, timezone,
        frequency_preference, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        points_notifications_enabled = COALESCE($2, notification_preferences.points_notifications_enabled),
        streak_notifications_enabled = COALESCE($3, notification_preferences.streak_notifications_enabled),
        achievement_notifications_enabled = COALESCE($4, notification_preferences.achievement_notifications_enabled),
        reminder_notifications_enabled = COALESCE($5, notification_preferences.reminder_notifications_enabled),
        daily_limit = COALESCE($6, notification_preferences.daily_limit),
        quiet_hours_start = COALESCE($7, notification_preferences.quiet_hours_start),
        quiet_hours_end = COALESCE($8, notification_preferences.quiet_hours_end),
        timezone = COALESCE($9, notification_preferences.timezone),
        frequency_preference = COALESCE($10, notification_preferences.frequency_preference),
        updated_at = NOW()
    `, [
      userId,
      updates.points_notifications_enabled,
      updates.streak_notifications_enabled,
      updates.achievement_notifications_enabled,
      updates.reminder_notifications_enabled,
      updates.daily_limit,
      updates.quiet_hours_start,
      updates.quiet_hours_end,
      updates.timezone,
      updates.frequency_preference
    ]);
  }

  async isInQuietHours(userId: string): Promise<boolean> {
    const preferences = await this.getUserPreferences(userId);
    const userTime = new Date().toLocaleString('en-US', { 
      timeZone: preferences.timezone 
    });
    const currentHour = new Date(userTime).getHours();

    return currentHour >= preferences.quiet_hours_start || 
           currentHour < preferences.quiet_hours_end;
  }

  private getDefaultPreferences(): NotificationPreferences {
    return {
      points_notifications_enabled: true,
      streak_notifications_enabled: true,
      achievement_notifications_enabled: true,
      reminder_notifications_enabled: true,
      daily_limit: 10,
      quiet_hours_start: 22, // 10 PM
      quiet_hours_end: 8,    // 8 AM
      timezone: 'UTC',
      frequency_preference: 'immediate'
    };
  }
}
```

## Database Schema

### Notification Tables
```sql
-- Notification preferences
CREATE TABLE notification_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  points_notifications_enabled BOOLEAN DEFAULT true,
  streak_notifications_enabled BOOLEAN DEFAULT true,
  achievement_notifications_enabled BOOLEAN DEFAULT true,
  reminder_notifications_enabled BOOLEAN DEFAULT true,
  daily_limit INTEGER DEFAULT 10,
  quiet_hours_start INTEGER DEFAULT 22,
  quiet_hours_end INTEGER DEFAULT 8,
  timezone TEXT DEFAULT 'UTC',
  frequency_preference TEXT DEFAULT 'immediate',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Notification log for tracking and analytics
CREATE TABLE notification_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  payload JSONB,
  sent_at TIMESTAMP DEFAULT NOW(),
  delivered_at TIMESTAMP,
  opened_at TIMESTAMP,
  clicked_action TEXT,
  status TEXT DEFAULT 'sent' -- 'sent', 'delivered', 'failed', 'opened'
);

-- A/B test tracking for notifications
CREATE TABLE notification_ab_tests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  variant_name TEXT NOT NULL,
  notification_id UUID REFERENCES notification_log(id),
  converted BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Notification channels configuration
CREATE TABLE notification_channels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  importance INTEGER DEFAULT 3, -- 1=min, 2=low, 3=default, 4=high, 5=max
  sound TEXT DEFAULT 'default',
  vibration BOOLEAN DEFAULT true,
  light_color TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Insert default channels
INSERT INTO notification_channels (id, name, description, importance, sound) VALUES
('general', 'General', 'General app notifications', 3, 'default'),
('points', 'Points & Rewards', 'Point awards and achievements', 4, 'achievement'),
('streak', 'Streaks', 'Voting streak notifications', 4, 'celebration'),
('reminders', 'Reminders', 'Voting and engagement reminders', 2, 'gentle');

CREATE INDEX idx_notification_log_user_date ON notification_log(user_id, sent_at);
CREATE INDEX idx_notification_log_type ON notification_log(notification_type);
CREATE INDEX idx_notification_preferences_user ON notification_preferences(user_id);
```

## Integration with Existing Services

### Points Service Integration
```typescript
// In PointsService.awardPoints method
async awardPoints(userId: string, points: number, reason: string): Promise<void> {
  // Existing point award logic...
  
  // Trigger notification
  await this.gamificationNotificationService.sendPointsAwardedNotification(userId, {
    type: PointsNotificationType.POINTS_AWARDED,
    points_earned: points,
    reason,
    total_points: newBalance
  });
  
  // Check for milestones
  const milestones = await this.checkPointsMilestones(userId, newBalance);
  for (const milestone of milestones) {
    await this.gamificationNotificationService.sendPointsAwardedNotification(userId, {
      type: PointsNotificationType.MILESTONE_REACHED,
      points_earned: milestone.bonus_points,
      reason: `${milestone.type} milestone reached`,
      total_points: newBalance,
      milestone_type: milestone.type
    });
  }
}
```

### Streak Service Integration
```typescript
// In StreakService.updateStreakOnVote method
async updateStreakOnVote(userId: string, voteDate: Date): Promise<StreakUpdate> {
  const result = await this.calculateStreakUpdate(userId, voteDate);
  
  // Send milestone notification if reached
  if (result.milestoneReached) {
    await this.gamificationNotificationService.sendStreakMilestoneNotification(userId, {
      type: StreakNotificationType.STREAK_MILESTONE,
      current_streak: result.newStreak,
      longest_streak: result.longestStreak,
      milestone_reached: result.milestoneReached
    });
  }
  
  return result;
}
```

## Files to Create/Modify
- `apps/backend/lib/services/GamificationNotificationService.ts` - Main notification service
- `apps/backend/lib/services/NotificationTemplateService.ts` - Template management
- `apps/backend/lib/services/UserNotificationPreferencesService.ts` - User preferences
- `apps/backend/lib/services/ABTestService.ts` - A/B testing for notifications
- `apps/backend/api/notifications/preferences.ts` - Preferences API endpoint
- `supabase/migrations/20240907_notification_tables.sql` - Database schema

## Performance and Scalability
- Use job queues for bulk notification sending
- Batch notifications to reduce API calls
- Cache user preferences for quick access
- Monitor notification delivery rates
- Implement retry logic for failed deliveries

## Testing Strategy
- Unit tests for notification logic
- Integration tests with Expo push service
- A/B test framework validation
- User preference management testing
- Notification delivery tracking

## Analytics and Optimization
- Track open rates by notification type
- Monitor user engagement after notifications
- A/B test message variants
- Analyze optimal timing for notifications
- Track unsubscribe rates and adjust frequency

## Estimated Effort
**4-5 days**

## Definition of Done
- All gamification events trigger appropriate notifications
- User preferences system fully functional
- A/B testing framework operational
- Push notifications delivering successfully
- Analytics tracking notification performance
- Smart frequency limiting working
- Templates and personalization system complete
- Integration with existing services seamless