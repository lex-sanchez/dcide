import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface EmptyStateProps {
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onRefresh,
  isRefreshing = false,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons 
            name="checkmark-circle-outline" 
            size={80} 
            color="#D1D5DB" 
          />
        </View>
        
        <Text style={styles.title}>No decisions to vote on</Text>
        <Text style={styles.subtitle}>
          Check back later or create your own decision to get the community voting!
        </Text>
        
        <TouchableOpacity
          style={[styles.refreshButton, isRefreshing && styles.refreshButtonDisabled]}
          onPress={onRefresh}
          disabled={isRefreshing}
          accessibilityRole="button"
          accessibilityLabel="Refresh to check for new decisions"
        >
          <Ionicons 
            name="refresh" 
            size={18} 
            color={isRefreshing ? "#9CA3AF" : "#6366F1"}
            style={[styles.refreshIcon, isRefreshing && styles.refreshIconSpinning]} 
          />
          <Text style={[styles.refreshButtonText, isRefreshing && styles.refreshButtonTextDisabled]}>
            {isRefreshing ? 'Checking...' : 'Refresh'}
          </Text>
        </TouchableOpacity>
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
    maxWidth: 300,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  refreshButtonDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#D1D5DB',
  },
  refreshIcon: {
    marginRight: 8,
  },
  refreshIconSpinning: {
    // Note: For a spinning animation, you'd typically use react-native-reanimated
    // For now, we'll just show the static icon
  },
  refreshButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6366F1',
  },
  refreshButtonTextDisabled: {
    color: '#9CA3AF',
  },
});