import React, { useState, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {
  GestureDetector,
  Gesture,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { DecisionWithOptions } from '@dcide/shared/types/models';
import { OptionButton } from './OptionButton';
import { TimeRemaining } from './TimeRemaining';

const { width: screenWidth } = Dimensions.get('window');
const SWIPE_THRESHOLD = 100;
const CARD_MARGIN = 16;

interface VotingCardProps {
  decision: DecisionWithOptions | null;
  onVote: (optionId: string) => void;
  onSkip: () => void;
  isLoading?: boolean;
  isVoting?: boolean;
  selectedOptionId?: string;
}

export const VotingCard: React.FC<VotingCardProps> = memo(({
  decision,
  onVote,
  onSkip,
  isLoading = false,
  isVoting = false,
  selectedOptionId,
}) => {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const translateX = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  // Early return for loading state or null decision
  if (isLoading || !decision) {
    return <LoadingSkeleton />;
  }

  const shouldTruncateDescription = 
    decision.description && decision.description.length > 150;

  const displayDescription = shouldTruncateDescription && !isDescriptionExpanded
    ? `${decision.description!.substring(0, 150)}...`
    : decision.description;

  const handleVoteAction = (optionId?: string) => {
    const firstOptionId = optionId || decision.options[0]?.id;
    if (firstOptionId) {
      onVote(firstOptionId);
    }
  };

  const handleSkipAction = () => {
    onSkip();
  };

  // Swipe gesture handler
  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      translateX.value = event.translationX;
      
      // Add scale effect based on swipe distance
      const progress = Math.abs(event.translationX) / SWIPE_THRESHOLD;
      scale.value = 1 - Math.min(progress * 0.1, 0.1);
    })
    .onEnd((event) => {
      const shouldTriggerAction = Math.abs(event.translationX) > SWIPE_THRESHOLD;
      
      if (shouldTriggerAction) {
        // Animate out
        translateX.value = withTiming(
          event.translationX > 0 ? screenWidth : -screenWidth,
          { duration: 200 }
        );
        opacity.value = withTiming(0, { duration: 200 });
        
        // Trigger action after animation
        setTimeout(() => {
          if (event.translationX > 0) {
            runOnJS(handleVoteAction)();
          } else {
            runOnJS(handleSkipAction)();
          }
        }, 200);
      } else {
        // Snap back to center
        translateX.value = withSpring(0, { damping: 15 });
        scale.value = withSpring(1, { damping: 15 });
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  const swipeIndicatorStyle = useAnimatedStyle(() => {
    const progress = translateX.value / SWIPE_THRESHOLD;
    const isVoteDirection = translateX.value > 0;
    const showIndicator = Math.abs(translateX.value) > 20;
    
    return {
      opacity: showIndicator ? Math.min(Math.abs(progress), 1) : 0,
      backgroundColor: isVoteDirection ? '#10B981' : '#F59E0B',
    };
  });

  return (
    <GestureHandlerRootView style={styles.gestureContainer}>
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.container, animatedStyle]}>
          {/* Swipe indicator overlay */}
          <Animated.View style={[styles.swipeIndicator, swipeIndicatorStyle]}>
            <Text style={styles.swipeText}>
              {translateX.value > 0 ? 'Vote' : 'Skip'}
            </Text>
          </Animated.View>

          {/* Card content */}
          <View style={styles.card}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.titleContainer}>
                <Text 
                  style={styles.title} 
                  numberOfLines={2}
                  accessibilityRole="header"
                >
                  {decision.title}
                </Text>
                <Text style={styles.voteCount}>
                  {decision.total_votes} {decision.total_votes === 1 ? 'vote' : 'votes'}
                </Text>
              </View>
              <TimeRemaining expiresAt={decision.expires_at} />
            </View>

            {/* Description */}
            {decision.description && (
              <View style={styles.descriptionContainer}>
                <Text style={styles.description}>
                  {displayDescription}
                </Text>
                {shouldTruncateDescription && (
                  <TouchableOpacity
                    onPress={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                    style={styles.expandButton}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isDescriptionExpanded ? 'Show less' : 'Show more'
                    }
                  >
                    <Text style={styles.expandButtonText}>
                      {isDescriptionExpanded ? 'Show less' : 'Show more'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Options */}
            <View style={styles.optionsContainer}>
              <Text style={styles.optionsLabel}>Choose an option:</Text>
              {decision.options
                .sort((a, b) => a.display_order - b.display_order)
                .map((option, index) => (
                  <OptionButton
                    key={option.id}
                    option={option}
                    index={index}
                    onPress={handleVoteAction}
                    disabled={isVoting}
                    selected={selectedOptionId === option.id}
                  />
                ))}
            </View>

            {/* Action buttons for accessibility */}
            <View style={styles.actionsContainer}>
              <TouchableOpacity
                style={[styles.actionButton, styles.skipButton]}
                onPress={handleSkipAction}
                disabled={isVoting}
                accessibilityRole="button"
                accessibilityLabel="Skip this decision"
              >
                <Text style={styles.skipButtonText}>Skip</Text>
              </TouchableOpacity>
            </View>

            {/* Loading overlay */}
            {isVoting && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="large" color="#6366F1" />
                <Text style={styles.loadingText}>Submitting vote...</Text>
              </View>
            )}
          </View>
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
});

// Loading skeleton component
const LoadingSkeleton: React.FC = () => (
  <View style={[styles.container, styles.skeleton]}>
    <View style={styles.card}>
      <View style={[styles.skeletonLine, styles.skeletonTitle]} />
      <View style={[styles.skeletonLine, styles.skeletonDescription]} />
      <View style={[styles.skeletonLine, styles.skeletonOption]} />
      <View style={[styles.skeletonLine, styles.skeletonOption]} />
    </View>
  </View>
);

VotingCard.displayName = 'VotingCard';

const styles = StyleSheet.create({
  gestureContainer: {
    flex: 1,
  },
  container: {
    marginHorizontal: CARD_MARGIN,
    marginVertical: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    position: 'relative',
  },
  swipeIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
    zIndex: 1,
  },
  swipeText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleContainer: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    lineHeight: 28,
    marginBottom: 4,
  },
  voteCount: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  descriptionContainer: {
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: '#4B5563',
    lineHeight: 24,
  },
  expandButton: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  expandButtonText: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '500',
  },
  optionsContainer: {
    marginBottom: 16,
  },
  optionsLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 8,
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  actionButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  skipButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  skipButtonText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '500',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#4B5563',
    fontWeight: '500',
  },
  // Skeleton styles
  skeleton: {
    opacity: 0.7,
  },
  skeletonLine: {
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    marginBottom: 12,
  },
  skeletonTitle: {
    height: 28,
    width: '80%',
  },
  skeletonDescription: {
    height: 20,
    width: '100%',
  },
  skeletonOption: {
    height: 44,
    width: '100%',
    marginBottom: 8,
  },
});