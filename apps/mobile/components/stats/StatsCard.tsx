import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, ViewStyle, TextStyle } from 'react-native';

export interface StatsCardProps {
  icon: string;
  label: string;
  value: string;
  subtitle?: string;
  trend?: string;
  color: string;
  onPress?: () => void;
  animated?: boolean;
  style?: ViewStyle;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  icon,
  label,
  value,
  subtitle,
  trend,
  color,
  onPress,
  animated = true,
  style
}) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    if (animated) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        })
      ]).start();
    } else {
      scaleAnim.setValue(1);
      fadeAnim.setValue(1);
    }
  }, [animated]);

  const animatedStyle = {
    transform: [{ scale: animated ? scaleAnim : 1 }],
    opacity: animated ? fadeAnim : 1
  };

  const CardContent = () => (
    <>
      <View style={styles.cardHeader}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={styles.label}>{label}</Text>
      </View>
      
      <Text style={styles.value}>{value}</Text>
      
      {subtitle && (
        <Text style={styles.subtitle}>{subtitle}</Text>
      )}
      
      {trend && (
        <View style={styles.trendContainer}>
          <Text style={[styles.trend, { color }]}>↗ {trend}</Text>
        </View>
      )}
    </>
  );

  return (
    <Animated.View style={[animatedStyle, style]}>
      {onPress ? (
        <TouchableOpacity
          style={[styles.card, { borderLeftColor: color }]}
          onPress={onPress}
          activeOpacity={0.8}
          accessibilityLabel={`${label}: ${value}`}
          accessibilityHint={subtitle}
        >
          <CardContent />
        </TouchableOpacity>
      ) : (
        <View style={[styles.card, { borderLeftColor: color }]}>
          <CardContent />
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginVertical: 6,
    marginHorizontal: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  icon: {
    fontSize: 20,
    marginRight: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  value: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  trendContainer: {
    marginTop: 6,
  },
  trend: {
    fontSize: 12,
    fontWeight: '600',
  },
});