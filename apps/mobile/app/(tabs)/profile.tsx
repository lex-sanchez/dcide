import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, StatusBar, Alert, TouchableOpacity } from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { useUserStats } from '../../hooks/useUserStats';
import { ProfileHeader } from '../../components/profile/ProfileHeader';
import { ProfileSkeleton } from '../../components/profile/ProfileSkeleton';
import { StatsOverview } from '../../components/stats/StatsOverview';
import { AchievementShowcase } from '../../components/stats/AchievementShowcase';
import { SessionManager } from '../../services/sessionManager';

export default function ProfileScreen() {
  const { profile } = useAuthStore();
  const { stats, achievements, loading, error, refreshStats } = useUserStats(profile?.id);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (!profile?.id) return;
    
    setRefreshing(true);
    try {
      await refreshStats();
    } catch (error) {
      console.error('Error refreshing stats:', error);
    } finally {
      setRefreshing(false);
    }
  }, [refreshStats, profile?.id]);

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              console.log('[SignOut] Starting sign out process...');
              await SessionManager.clearSession();
              console.log('[SignOut] Sign out completed');
            } catch (error) {
              console.error('Error signing out:', error);
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleViewDetails = () => {
    // TODO: Navigate to detailed stats screen
    console.log('View detailed stats');
  };

  const handleViewAchievements = () => {
    // TODO: Navigate to achievements screen
    console.log('View all achievements');
  };

  const handleAchievementPress = (achievement: any) => {
    // TODO: Show achievement details modal
    console.log('Achievement pressed:', achievement.name);
  };

  // Show skeleton while loading initially
  if (loading && !stats) {
    return <ProfileSkeleton />;
  }

  // Show error state
  if (error && !stats) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Unable to load profile</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#4CAF50" />
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#4CAF50']}
            tintColor="#4CAF50"
            progressBackgroundColor="#FFFFFF"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {profile && (
          <ProfileHeader user={profile} stats={stats} />
        )}
        
        <View style={styles.content}>
          <StatsOverview
            stats={stats}
            onViewDetails={handleViewDetails}
            showRank={true}
          />
          
          <AchievementShowcase
            achievements={achievements}
            maxVisible={3}
            onViewAll={handleViewAchievements}
            onAchievementPress={handleAchievementPress}
          />
          
          {/* Settings Section */}
          <View style={styles.settingsSection}>
            <Text style={styles.sectionTitle}>Settings</Text>
            
            <TouchableOpacity 
              style={styles.settingItem}
              onPress={handleSignOut}
            >
              <Text style={styles.settingText}>Sign Out</Text>
              <Text style={styles.settingArrow}>→</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingBottom: 32,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 32,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  settingsSection: {
    marginTop: 32,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  settingText: {
    fontSize: 16,
    color: '#dc2626',
    fontWeight: '500',
  },
  settingArrow: {
    fontSize: 16,
    color: '#dc2626',
  },
});