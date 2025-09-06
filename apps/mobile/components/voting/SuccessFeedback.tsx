import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { VoteSubmissionResponse, SkipDecisionResponse } from '@dcide/shared/types/api';

interface SuccessFeedbackProps {
  isVisible: boolean;
  onAnimationComplete?: () => void;
  response: VoteSubmissionResponse | SkipDecisionResponse | null;
  isSkip?: boolean;
}

export const SuccessFeedback: React.FC<SuccessFeedbackProps> = ({
  isVisible,
  onAnimationComplete,
  response,
  isSkip = false,
}) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(50);
  
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (isVisible) {
      // Start animation
      scale.value = withSequence(
        withSpring(1.2, { damping: 10 }),
        withSpring(1, { damping: 15 })
      );
      opacity.value = withTiming(1, { duration: 300 });
      translateY.value = withSpring(0, { damping: 15 });

      // Auto-hide after delay
      const duration = isSkip ? 800 : 1500;
      timeoutRef.current = setTimeout(() => {
        hideAnimation();
      }, duration) as unknown as number;
    } else {
      hideAnimation();
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [isVisible]);

  const hideAnimation = () => {
    scale.value = withTiming(0.8, { duration: 200 });
    opacity.value = withTiming(0, { duration: 200 });
    translateY.value = withTiming(-20, { duration: 200 }, (finished) => {
      if (finished && onAnimationComplete) {
        runOnJS(onAnimationComplete)();
      }
    });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { translateY: translateY.value },
    ],
    opacity: opacity.value,
  }));

  if (!isVisible && opacity.value === 0) {
    return null;
  }

  const getMessage = () => {
    if (isSkip) {
      return 'Decision skipped!';
    }
    
    if (response && 'user_stats' in response) {
      const points = response.user_stats.points_earned;
      const streak = response.user_stats.current_streak;
      
      let message = 'Vote submitted!';
      if (points > 0) {
        message += ` +${points} points`;
      }
      if (streak > 1) {
        message += ` • ${streak} streak`;
      }
      
      return message;
    }
    
    return 'Action completed!';
  };

  const getIcon = () => {
    if (isSkip) return 'checkmark-circle';
    return 'thumbs-up';
  };

  const getColor = () => {
    if (isSkip) return '#F59E0B';
    return '#10B981';
  };

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.container, animatedStyle]}>
        <View 
          style={[
            styles.content,
            { backgroundColor: isSkip ? '#FFFBEB' : '#F0FDF4' }
          ]}
        >
          <Ionicons 
            name={getIcon()} 
            size={48} 
            color={getColor()}
            style={styles.icon}
          />
          
          <Text 
            style={[
              styles.message,
              { color: isSkip ? '#92400E' : '#166534' }
            ]}
          >
            {getMessage()}
          </Text>
          
          {!isSkip && response && 'user_stats' in response && (
            <View style={styles.statsContainer}>
              {response.user_stats.points_earned > 0 && (
                <View style={styles.statItem}>
                  <Ionicons name="star" size={16} color="#F59E0B" />
                  <Text style={styles.statText}>
                    +{response.user_stats.points_earned}
                  </Text>
                </View>
              )}
              
              {response.user_stats.current_streak > 1 && (
                <View style={styles.statItem}>
                  <Ionicons name="flame" size={16} color="#EF4444" />
                  <Text style={styles.statText}>
                    {response.user_stats.current_streak}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 1000,
  },
  container: {
    paddingHorizontal: 32,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    minWidth: 200,
  },
  icon: {
    marginBottom: 12,
  },
  message: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 12,
  },
  statText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
});