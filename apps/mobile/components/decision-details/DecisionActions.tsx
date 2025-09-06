import React from 'react';
import { 
  View, 
  Text, 
  Pressable, 
  StyleSheet, 
  Alert, 
  Share, 
  ActivityIndicator 
} from 'react-native';
import { router } from 'expo-router';
import { DecisionDetails } from '@dcide/shared/types/api';
import { useDecisionActions } from '../../hooks/useDecisionActions';

interface DecisionActionsProps {
  decision: DecisionDetails;
  onDecisionUpdated?: () => void;
}

export const DecisionActions: React.FC<DecisionActionsProps> = ({
  decision,
  onDecisionUpdated
}) => {
  const { closeDecision, thankVoters, deleteDecision, isLoading, error } = useDecisionActions();

  // Determine what actions are available
  const canClose = decision.is_owner && decision.is_active;
  const canThank = decision.is_owner && !decision.is_active && decision.total_votes > 0;
  const canEdit = decision.is_owner && decision.total_votes === 0;
  const canDelete = decision.is_owner && decision.total_votes === 0;

  const handleCloseDecision = () => {
    Alert.alert(
      'Close Decision Early?',
      'This will stop accepting new votes and show the final results. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Decision',
          style: 'destructive',
          onPress: async () => {
            try {
              await closeDecision(decision.id);
              onDecisionUpdated?.();
              
              Alert.alert(
                'Decision Closed',
                'Your decision has been closed and final results are now visible.'
              );
            } catch (error: any) {
              Alert.alert('Error', error.message);
            }
          }
        }
      ]
    );
  };

  const handleThankVoters = () => {
    Alert.alert(
      'Thank Your Voters',
      `Send a thank you notification to all ${decision.total_votes} people who voted on your decision?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Thanks',
          onPress: async () => {
            try {
              const result = await thankVoters(decision.id);
              
              Alert.alert(
                'Thanks Sent! 🙏',
                `Thank you notifications sent to ${result.thankedCount} voters.`
              );
            } catch (error: any) {
              Alert.alert('Error', error.message);
            }
          }
        }
      ]
    );
  };

  const handleShareDecision = async () => {
    try {
      const shareUrl = `https://dcide.app/decision/${decision.id}`;
      const shareMessage = `Help me decide: ${decision.title}\n\nVote now: ${shareUrl}`;
      
      await Share.share({
        message: shareMessage,
        url: shareUrl,
        title: decision.title
      });
    } catch (error) {
      console.error('Error sharing decision:', error);
    }
  };

  const handleDeleteDecision = () => {
    Alert.alert(
      'Delete Decision',
      'Are you sure you want to delete this decision? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDecision(decision.id);
              
              // Navigate back after successful deletion
              router.back();
              
              Alert.alert(
                'Decision Deleted',
                'Your decision has been permanently deleted.'
              );
            } catch (error: any) {
              Alert.alert('Error', error.message);
            }
          }
        }
      ]
    );
  };

  // If no actions are available, don't render the component
  if (!decision.is_owner && !canClose && !canThank && !canEdit && !canDelete) {
    return null;
  }

  return (
    <View style={styles.container}>
      {error && (
        <Text style={styles.error}>{error}</Text>
      )}

      {/* Primary Actions */}
      <View style={styles.primaryActions}>
        {canClose && (
          <Pressable
            style={[styles.actionButton, styles.primaryButton]}
            onPress={handleCloseDecision}
            disabled={isLoading.close}
          >
            {isLoading.close ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Close Decision Early</Text>
            )}
          </Pressable>
        )}

        {canThank && (
          <Pressable
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={handleThankVoters}
            disabled={isLoading.thank}
          >
            <View style={styles.buttonContent}>
              {isLoading.thank ? (
                <ActivityIndicator size="small" color="#6366F1" />
              ) : (
                <>
                  <Text style={styles.buttonIcon}>🙏</Text>
                  <Text style={styles.secondaryButtonText}>Thank Voters</Text>
                </>
              )}
            </View>
          </Pressable>
        )}
      </View>

      {/* Secondary Actions */}
      <View style={styles.secondaryActions}>
        <Pressable
          style={[styles.actionButton, styles.outlineButton]}
          onPress={handleShareDecision}
        >
          <View style={styles.buttonContent}>
            <Text style={styles.buttonIcon}>📤</Text>
            <Text style={styles.outlineButtonText}>Share</Text>
          </View>
        </Pressable>

        {canEdit && (
          <Pressable
            style={[styles.actionButton, styles.outlineButton]}
            onPress={() => router.push(`/decision/${decision.id}/edit` as any)}
          >
            <View style={styles.buttonContent}>
              <Text style={styles.buttonIcon}>✏️</Text>
              <Text style={styles.outlineButtonText}>Edit</Text>
            </View>
          </Pressable>
        )}

        {canDelete && (
          <Pressable
            style={[styles.actionButton, styles.deleteButton]}
            onPress={handleDeleteDecision}
            disabled={isLoading.delete}
          >
            <View style={styles.buttonContent}>
              {isLoading.delete ? (
                <ActivityIndicator size="small" color="#FF3B30" />
              ) : (
                <>
                  <Text style={styles.buttonIcon}>🗑️</Text>
                  <Text style={styles.deleteButtonText}>Delete</Text>
                </>
              )}
            </View>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 16,
  },
  error: {
    color: '#FF3B30',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  primaryActions: {
    gap: 12,
  },
  secondaryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#6366F1',
  },
  secondaryButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  outlineButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    flex: 1,
    minWidth: 80,
  },
  deleteButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FF3B30',
    flex: 1,
    minWidth: 80,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonIcon: {
    fontSize: 16,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  outlineButtonText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButtonText: {
    color: '#FF3B30',
    fontSize: 14,
    fontWeight: '600',
  },
});