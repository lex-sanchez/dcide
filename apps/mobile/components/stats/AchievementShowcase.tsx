import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated } from 'react-native';
import { Achievement, AchievementsResponse } from '../../services/statsService';

export interface AchievementShowcaseProps {
  achievements: AchievementsResponse | null;
  maxVisible?: number;
  onViewAll?: () => void;
  onAchievementPress?: (achievement: Achievement) => void;
}

export const AchievementShowcase: React.FC<AchievementShowcaseProps> = ({
  achievements,
  maxVisible = 3,
  onViewAll,
  onAchievementPress
}) => {
  if (!achievements) {
    return null;
  }

  const recentAchievements = achievements.earned.slice(0, maxVisible);
  const inProgressAchievements = achievements.in_progress.slice(0, 2);

  if (achievements.earned.length === 0 && achievements.in_progress.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🎯</Text>
        <Text style={styles.emptyTitle}>No achievements yet</Text>
        <Text style={styles.emptySubtitle}>Keep playing to unlock achievements!</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Achievements</Text>
          <Text style={styles.subtitle}>
            {achievements.total_earned} earned • {achievements.total_points_from_achievements} pts
          </Text>
        </View>
        {onViewAll && achievements.earned.length > maxVisible && (
          <TouchableOpacity onPress={onViewAll} activeOpacity={0.7}>
            <Text style={styles.viewAllText}>View All →</Text>
          </TouchableOpacity>
        )}
      </View>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.achievementsList}
        contentContainerStyle={styles.achievementsContent}
      >
        {recentAchievements.map((achievement, index) => (
          <AchievementBadge
            key={achievement.id}
            achievement={achievement}
            delay={index * 100}
            onPress={() => onAchievementPress?.(achievement)}
          />
        ))}
        
        {inProgressAchievements.map((achievement, index) => (
          <ProgressAchievementBadge
            key={achievement.id}
            achievement={achievement}
            delay={(recentAchievements.length + index) * 100}
            onPress={() => onAchievementPress?.(achievement)}
          />
        ))}
      </ScrollView>
    </View>
  );
};

// Achievement Badge Component
const AchievementBadge: React.FC<{
  achievement: Achievement;
  delay?: number;
  onPress?: () => void;
}> = ({ achievement, delay = 0, onPress }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  
  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        })
      ]).start();
    }, delay);
    
    return () => clearTimeout(timer);
  }, []);

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'legendary': return '#FFD700';
      case 'epic': return '#9C27B0';
      case 'rare': return '#2196F3';
      default: return '#4CAF50';
    }
  };

  return (
    <Animated.View style={[
      styles.badge,
      { 
        opacity: fadeAnim,
        transform: [{ scale: scaleAnim }],
        borderColor: getRarityColor(achievement.rarity)
      }
    ]}>
      <TouchableOpacity onPress={onPress} disabled={!onPress} activeOpacity={0.8}>
        <Text style={styles.badgeIcon}>{achievement.icon}</Text>
        <Text style={styles.badgeName}>{achievement.name}</Text>
        {achievement.points_awarded && (
          <Text style={[styles.badgePoints, { color: getRarityColor(achievement.rarity) }]}>
            +{achievement.points_awarded}pts
          </Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// Progress Achievement Badge Component
const ProgressAchievementBadge: React.FC<{
  achievement: Achievement;
  delay?: number;
  onPress?: () => void;
}> = ({ achievement, delay = 0, onPress }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0.7,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }, delay);
    
    return () => clearTimeout(timer);
  }, []);

  const progress = achievement.progress && achievement.target 
    ? (achievement.progress / achievement.target) * 100 
    : 0;

  return (
    <Animated.View style={[styles.progressBadge, { opacity: fadeAnim }]}>
      <TouchableOpacity onPress={onPress} disabled={!onPress} activeOpacity={0.8}>
        <Text style={styles.progressIcon}>{achievement.icon}</Text>
        <Text style={styles.progressName}>{achievement.name}</Text>
        <View style={styles.progressBarContainer}>
          <View style={[styles.progressBar, { width: `${progress}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {achievement.progress}/{achievement.target}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  subtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  viewAllText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '500',
  },
  achievementsList: {
    paddingVertical: 8,
  },
  achievementsContent: {
    paddingHorizontal: 12,
  },
  badge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 6,
    alignItems: 'center',
    minWidth: 100,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  badgeIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  badgeName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  badgePoints: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  progressBadge: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 6,
    alignItems: 'center',
    minWidth: 100,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  progressIcon: {
    fontSize: 28,
    marginBottom: 6,
    opacity: 0.5,
  },
  progressName: {
    fontSize: 11,
    fontWeight: '500',
    color: '#666',
    textAlign: 'center',
  },
  progressBarContainer: {
    width: '100%',
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 10,
    color: '#999',
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 32,
    marginVertical: 16,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
  },
});