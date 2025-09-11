import React, { useState, useCallback } from 'react';
import { NotificationBanner, NotificationBannerProps } from './NotificationBanner';

export interface NotificationData {
  id: string;
  type: 'points' | 'achievement' | 'streak' | 'info';
  title: string;
  message: string;
  icon?: string;
  onPress?: () => void;
  duration?: number;
}

interface NotificationManagerState {
  notifications: (NotificationData & { visible: boolean })[];
}

export const useNotificationManager = () => {
  const [state, setState] = useState<NotificationManagerState>({
    notifications: []
  });

  const showNotification = useCallback((notification: Omit<NotificationData, 'id'>) => {
    const id = `notification_${Date.now()}_${Math.random()}`;
    const newNotification = {
      ...notification,
      id,
      visible: true
    };

    setState(prev => ({
      notifications: [...prev.notifications, newNotification]
    }));

    return id;
  }, []);

  const hideNotification = useCallback((id: string) => {
    setState(prev => ({
      notifications: prev.notifications.map(notif =>
        notif.id === id ? { ...notif, visible: false } : notif
      )
    }));

    // Remove from array after animation
    setTimeout(() => {
      setState(prev => ({
        notifications: prev.notifications.filter(notif => notif.id !== id)
      }));
    }, 300);
  }, []);

  const clearAllNotifications = useCallback(() => {
    setState(prev => ({
      notifications: prev.notifications.map(notif => ({ ...notif, visible: false }))
    }));

    setTimeout(() => {
      setState({ notifications: [] });
    }, 300);
  }, []);

  return {
    notifications: state.notifications,
    showNotification,
    hideNotification,
    clearAllNotifications
  };
};

export const NotificationManager: React.FC<{
  notifications: (NotificationData & { visible: boolean })[];
  onHideNotification: (id: string) => void;
}> = ({ notifications, onHideNotification }) => {
  return (
    <>
      {notifications.map((notification, index) => (
        <NotificationBanner
          key={notification.id}
          type={notification.type}
          title={notification.title}
          message={notification.message}
          icon={notification.icon}
          visible={notification.visible}
          onPress={notification.onPress}
          onDismiss={() => onHideNotification(notification.id)}
          duration={notification.duration}
        />
      ))}
    </>
  );
};

// Predefined notification templates
export const NotificationTemplates = {
  pointsEarned: (points: number, reason: string): Omit<NotificationData, 'id'> => ({
    type: 'points',
    title: `+${points} Points!`,
    message: reason,
    icon: '🏆'
  }),

  achievementUnlocked: (achievementName: string, points?: number): Omit<NotificationData, 'id'> => ({
    type: 'achievement',
    title: 'Achievement Unlocked!',
    message: `${achievementName}${points ? ` (+${points} pts)` : ''}`,
    icon: '🎉'
  }),

  streakMilestone: (days: number): Omit<NotificationData, 'id'> => ({
    type: 'streak',
    title: 'Streak Milestone!',
    message: `${days} days in a row! Keep it up!`,
    icon: '🔥'
  }),

  streakLost: (): Omit<NotificationData, 'id'> => ({
    type: 'info',
    title: 'Streak Lost',
    message: 'Don\'t give up! Start a new streak today.',
    icon: '💔'
  }),

  firstVote: (): Omit<NotificationData, 'id'> => ({
    type: 'achievement',
    title: 'First Vote!',
    message: 'Great job participating in the community!',
    icon: '🗳️'
  }),

  rankUp: (newRank: number): Omit<NotificationData, 'id'> => ({
    type: 'info',
    title: 'Rank Up!',
    message: `You're now ranked #${newRank} globally!`,
    icon: '📈'
  }),

  weeklyGoal: (points: number): Omit<NotificationData, 'id'> => ({
    type: 'info',
    title: 'Weekly Goal Reached!',
    message: `${points} points this week! Well done!`,
    icon: '🎯'
  })
};