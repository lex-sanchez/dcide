import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ErrorStateProps {
  error: string;
  onRetry: () => void;
  isRetrying?: boolean;
  isNetworkError?: boolean;
  isRateLimited?: boolean;
  rateLimitSeconds?: number;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  error,
  onRetry,
  isRetrying = false,
  isNetworkError = false,
  isRateLimited = false,
  rateLimitSeconds = 0,
}) => {
  const [countdown, setCountdown] = useState(rateLimitSeconds);

  useEffect(() => {
    if (isRateLimited && countdown > 0) {
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [isRateLimited, rateLimitSeconds]);

  const getIconName = () => {
    if (isNetworkError) return 'wifi-outline';
    if (isRateLimited) return 'time-outline';
    return 'alert-circle-outline';
  };

  const getIconColor = () => {
    if (isRateLimited) return '#F59E0B';
    return '#EF4444';
  };

  const getTitle = () => {
    if (isNetworkError) return 'Connection problem';
    if (isRateLimited) return 'Slow down there!';
    return 'Something went wrong';
  };

  const getSubtitle = () => {
    if (isNetworkError) {
      return 'Check your internet connection and try again.';
    }
    if (isRateLimited && countdown > 0) {
      return `You can try again in ${countdown} second${countdown !== 1 ? 's' : ''}.`;
    }
    if (isRateLimited) {
      return 'Rate limit has been lifted. You can try again now.';
    }
    return 'We encountered an error while loading decisions.';
  };

  const canRetry = !isRateLimited || countdown <= 0;

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons 
            name={getIconName()} 
            size={64} 
            color={getIconColor()} 
          />
        </View>
        
        <Text style={styles.title}>{getTitle()}</Text>
        <Text style={styles.subtitle}>{getSubtitle()}</Text>
        
        <Text style={styles.errorMessage}>{error}</Text>
        
        {canRetry && (
          <TouchableOpacity
            style={[styles.retryButton, isRetrying && styles.retryButtonDisabled]}
            onPress={onRetry}
            disabled={isRetrying}
            accessibilityRole="button"
            accessibilityLabel="Retry loading decisions"
          >
            <Ionicons 
              name="refresh" 
              size={18} 
              color={isRetrying ? "#9CA3AF" : "#FFFFFF"}
              style={styles.retryIcon}
            />
            <Text style={[styles.retryButtonText, isRetrying && styles.retryButtonTextDisabled]}>
              {isRetrying ? 'Retrying...' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        )}
        
        {isRateLimited && countdown > 0 && (
          <View style={styles.countdownContainer}>
            <Text style={styles.countdownText}>
              Retry available in {countdown}s
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#F9FAFB',
  },
  content: {
    alignItems: 'center',
    maxWidth: 320,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 16,
  },
  errorMessage: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: 32,
    paddingHorizontal: 16,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  retryButtonDisabled: {
    backgroundColor: '#D1D5DB',
    shadowOpacity: 0,
    elevation: 0,
  },
  retryIcon: {
    marginRight: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  retryButtonTextDisabled: {
    color: '#9CA3AF',
  },
  countdownContainer: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE047',
  },
  countdownText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#92400E',
    textAlign: 'center',
  },
});