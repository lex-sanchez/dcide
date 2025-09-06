import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface TimeRemainingProps {
  expiresAt: string;
}

interface TimeLeft {
  hours: number;
  minutes: number;
  seconds: number;
  totalMinutes: number;
}

export const TimeRemaining: React.FC<TimeRemainingProps> = ({ expiresAt }) => {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => 
    calculateTimeLeft(expiresAt)
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const newTimeLeft = calculateTimeLeft(expiresAt);
      setTimeLeft(newTimeLeft);
      
      // Stop timer if expired
      if (newTimeLeft.totalMinutes <= 0) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt]);

  const getUrgencyColor = (totalMinutes: number): string => {
    if (totalMinutes <= 0) return '#EF4444'; // Red - expired
    if (totalMinutes < 10) return '#EF4444'; // Red - critical
    if (totalMinutes <= 60) return '#F59E0B'; // Yellow - warning
    return '#10B981'; // Green - safe
  };

  const getUrgencyBackgroundColor = (totalMinutes: number): string => {
    if (totalMinutes <= 0) return '#FEF2F2'; // Red background
    if (totalMinutes < 10) return '#FEF2F2'; // Red background
    if (totalMinutes <= 60) return '#FFFBEB'; // Yellow background
    return '#F0FDF4'; // Green background
  };

  const formatTimeLeft = (time: TimeLeft): string => {
    if (time.totalMinutes <= 0) {
      return 'Expired';
    }
    
    if (time.hours > 0) {
      return `${time.hours}h ${time.minutes}m`;
    }
    
    if (time.minutes > 0) {
      return `${time.minutes}m ${time.seconds}s`;
    }
    
    return `${time.seconds}s`;
  };

  const urgencyColor = getUrgencyColor(timeLeft.totalMinutes);
  const urgencyBackgroundColor = getUrgencyBackgroundColor(timeLeft.totalMinutes);

  return (
    <View 
      style={[
        styles.container, 
        { backgroundColor: urgencyBackgroundColor }
      ]}
      accessibilityRole="text"
      accessibilityLabel={`Time remaining: ${formatTimeLeft(timeLeft)}`}
    >
      <Text style={[styles.text, { color: urgencyColor }]}>
        {formatTimeLeft(timeLeft)}
      </Text>
      {timeLeft.totalMinutes > 0 && (
        <Text style={[styles.label, { color: urgencyColor }]}>
          remaining
        </Text>
      )}
    </View>
  );
};

function calculateTimeLeft(expiresAt: string): TimeLeft {
  const now = new Date().getTime();
  const expiration = new Date(expiresAt).getTime();
  const difference = expiration - now;

  if (difference <= 0) {
    return { hours: 0, minutes: 0, seconds: 0, totalMinutes: 0 };
  }

  const hours = Math.floor(difference / (1000 * 60 * 60));
  const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((difference % (1000 * 60)) / 1000);
  const totalMinutes = Math.floor(difference / (1000 * 60));

  return { hours, minutes, seconds, totalMinutes };
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
});