import { View, Text, StyleSheet, Alert } from 'react-native';
import { Button } from '../../components/Button';
import { SessionManager } from '../../services/sessionManager';
import { useAuthStore } from '../../store/authStore';

export default function ProfileScreen() {
  const { profile } = useAuthStore();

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

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>
      {profile && (
        <Text style={styles.subtitle}>Welcome, {profile.username}!</Text>
      )}
      {/* Profile details will be implemented in Phase 4 */}
      
      <Button 
        title="Sign Out" 
        onPress={handleSignOut} 
        variant="outline"
        style={styles.signOutButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  signOutButton: {
    borderColor: '#dc2626',
  },
});