import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Animated } from 'react-native';

export const ProfileSkeleton: React.FC = () => {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const shimmerStyle = {
    opacity: shimmerAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.3, 0.7],
    }),
  };

  return (
    <View style={styles.container}>
      {/* Header Skeleton */}
      <View style={styles.headerSkeleton}>
        <View style={styles.headerContent}>
          <Animated.View style={[styles.avatarSkeleton, shimmerStyle]} />
          <View style={styles.userInfoSkeleton}>
            <Animated.View style={[styles.nameSkeleton, shimmerStyle]} />
            <Animated.View style={[styles.dateSkeleton, shimmerStyle]} />
          </View>
        </View>
        
        <View style={styles.quickStatsSkeleton}>
          {[1, 2, 3].map((i) => (
            <Animated.View
              key={i}
              style={[styles.statSkeleton, shimmerStyle]}
            />
          ))}
        </View>
      </View>
      
      {/* Stats Cards Skeleton */}
      <View style={styles.contentSkeleton}>
        {[1, 2, 3, 4].map((i) => (
          <Animated.View
            key={i}
            style={[styles.cardSkeleton, shimmerStyle, { marginBottom: i === 4 ? 0 : 12 }]}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  headerSkeleton: {
    backgroundColor: '#e0e0e0',
    paddingTop: 20,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    marginBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarSkeleton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#d0d0d0',
  },
  userInfoSkeleton: {
    marginLeft: 16,
    flex: 1,
  },
  nameSkeleton: {
    width: '60%',
    height: 24,
    backgroundColor: '#d0d0d0',
    borderRadius: 4,
    marginBottom: 8,
  },
  dateSkeleton: {
    width: '40%',
    height: 14,
    backgroundColor: '#d0d0d0',
    borderRadius: 4,
  },
  quickStatsSkeleton: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#d0d0d0',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  statSkeleton: {
    width: 60,
    height: 60,
    backgroundColor: '#c0c0c0',
    borderRadius: 8,
  },
  contentSkeleton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  cardSkeleton: {
    height: 100,
    backgroundColor: '#e0e0e0',
    borderRadius: 12,
  },
});