# Ticket: Decision Management Actions

**ID:** 315  
**Phase:** 3 - Decision Creation (Frontend)  
**Priority:** Medium  
**Dependencies:** 314 (Decision Details UI), 306 (Thank Voters API), 304 (Update Decision API)  
**Estimated Effort:** 3-4 hours  

## Description
Implement decision management actions that allow users to perform operations on their created decisions, including closing decisions early, thanking voters, sharing decisions, and basic decision management functionality.

## Acceptance Criteria
- [ ] Close decision early functionality for decision owners
- [ ] Thank voters feature with confirmation feedback
- [ ] Share decision functionality (link sharing)
- [ ] Delete decision option (soft delete)
- [ ] Edit decision title/description (if no votes yet)
- [ ] Confirmation dialogs for destructive actions
- [ ] Loading states for all actions
- [ ] Success/error feedback for all operations
- [ ] Permission-based action visibility
- [ ] Rate limiting awareness for thank voters

## Technical Implementation

### Management Actions Component
```typescript
// components/decision-details/DecisionActions.tsx
import { useState } from 'react';
import { View, Alert, Share } from 'react-native';
import { Button } from '../Button';
import { useDecisionActions } from '../../hooks/useDecisionActions';

interface DecisionActionsProps {
  decision: DecisionDetails;
  onDecisionUpdated?: () => void;
}

export const DecisionActions: React.FC<DecisionActionsProps> = ({
  decision,
  onDecisionUpdated
}) => {
  const {
    closeDecision,
    thankVoters,
    deleteDecision,
    isLoading,
    error
  } = useDecisionActions();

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

  return (
    <View style={styles.container}>
      {error && (
        <Text style={styles.error}>{error}</Text>
      )}

      <View style={styles.primaryActions}>
        {canClose && (
          <Button
            title="Close Decision Early"
            onPress={handleCloseDecision}
            variant="primary"
            loading={isLoading.close}
            disabled={isLoading.close}
          />
        )}

        {canThank && (
          <Button
            title="Thank Voters"
            onPress={handleThankVoters}
            variant="secondary"
            loading={isLoading.thank}
            disabled={isLoading.thank}
            icon="🙏"
          />
        )}
      </View>

      <View style={styles.secondaryActions}>
        <Button
          title="Share Decision"
          onPress={handleShareDecision}
          variant="outline"
          icon="📤"
        />

        {canEdit && (
          <Button
            title="Edit"
            onPress={() => router.push(`/decision/${decision.id}/edit`)}
            variant="outline"
            icon="✏️"
          />
        )}

        {canDelete && (
          <Button
            title="Delete"
            onPress={handleDeleteDecision}
            variant="outline"
            loading={isLoading.delete}
            disabled={isLoading.delete}
            icon="🗑️"
            textStyle={styles.deleteButtonText}
          />
        )}
      </View>
    </View>
  );
};
```

### Decision Actions Hook
```typescript
// hooks/useDecisionActions.ts
import { useState } from 'react';
import { decisionsApi } from '../services/decisionsApi';

interface UseDecisionActionsResult {
  closeDecision: (decisionId: string) => Promise<void>;
  thankVoters: (decisionId: string) => Promise<{ thankedCount: number }>;
  deleteDecision: (decisionId: string) => Promise<void>;
  isLoading: {
    close: boolean;
    thank: boolean;
    delete: boolean;
  };
  error: string | null;
}

export const useDecisionActions = (): UseDecisionActionsResult => {
  const [isLoading, setIsLoading] = useState({
    close: false,
    thank: false,
    delete: false
  });
  const [error, setError] = useState<string | null>(null);

  const closeDecision = async (decisionId: string) => {
    setIsLoading(prev => ({ ...prev, close: true }));
    setError(null);

    try {
      await decisionsApi.closeDecision(decisionId);
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, close: false }));
    }
  };

  const thankVoters = async (decisionId: string) => {
    setIsLoading(prev => ({ ...prev, thank: true }));
    setError(null);

    try {
      const result = await decisionsApi.thankVoters(decisionId);
      return result;
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, thank: false }));
    }
  };

  const deleteDecision = async (decisionId: string) => {
    setIsLoading(prev => ({ ...prev, delete: true }));
    setError(null);

    try {
      await decisionsApi.deleteDecision(decisionId);
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, delete: false }));
    }
  };

  return {
    closeDecision,
    thankVoters,
    deleteDecision,
    isLoading,
    error
  };
};
```

### Extended API Methods
```typescript
// services/decisionsApi.ts (additional methods)
export class DecisionsApi {
  // ... existing methods ...

  /**
   * Close a decision early
   */
  async closeDecision(decisionId: string): Promise<void> {
    console.log('[DecisionsApi] Closing decision:', decisionId);

    try {
      await apiClient.put(`/api/decisions/${decisionId}`, {
        action: 'close'
      });

      console.log('[DecisionsApi] Decision closed successfully');
    } catch (error: any) {
      console.error('[DecisionsApi] Error closing decision:', error);
      throw this.transformActionError(error, 'close');
    }
  }

  /**
   * Send thank you notifications to voters
   */
  async thankVoters(decisionId: string): Promise<{ thankedCount: number; notificationsSent: number }> {
    console.log('[DecisionsApi] Thanking voters for decision:', decisionId);

    try {
      const response = await apiClient.post<{ thankedCount: number; notificationsSent: number }>(
        `/api/users/thanks/${decisionId}`,
        {}
      );

      console.log('[DecisionsApi] Voters thanked successfully:', response);
      return response;
    } catch (error: any) {
      console.error('[DecisionsApi] Error thanking voters:', error);
      throw this.transformActionError(error, 'thank');
    }
  }

  /**
   * Delete a decision (soft delete)
   */
  async deleteDecision(decisionId: string): Promise<void> {
    console.log('[DecisionsApi] Deleting decision:', decisionId);

    try {
      await apiClient.delete(`/api/decisions/${decisionId}`);
      console.log('[DecisionsApi] Decision deleted successfully');
    } catch (error: any) {
      console.error('[DecisionsApi] Error deleting decision:', error);
      throw this.transformActionError(error, 'delete');
    }
  }

  /**
   * Update decision details
   */
  async updateDecision(
    decisionId: string, 
    updates: { title?: string; description?: string }
  ): Promise<void> {
    console.log('[DecisionsApi] Updating decision:', decisionId, updates);

    try {
      await apiClient.put(`/api/decisions/${decisionId}`, updates);
      console.log('[DecisionsApi] Decision updated successfully');
    } catch (error: any) {
      console.error('[DecisionsApi] Error updating decision:', error);
      throw this.transformActionError(error, 'update');
    }
  }

  /**
   * Transform action errors to user-friendly messages
   */
  private transformActionError(error: any, action: string): Error {
    const actionNames = {
      close: 'close the decision',
      thank: 'thank voters',
      delete: 'delete the decision',
      update: 'update the decision'
    };

    switch (error.code || error.status) {
      case 'FORBIDDEN':
      case 'UNAUTHORIZED':
      case 403:
      case 401:
        return new Error(`You don't have permission to ${actionNames[action]}.`);
        
      case 'DECISION_NOT_FOUND':
      case 404:
        return new Error('This decision no longer exists.');
        
      case 'DECISION_ALREADY_CLOSED':
        return new Error('This decision is already closed.');
        
      case 'DECISION_HAS_VOTES':
        return new Error('Cannot modify a decision that already has votes.');
        
      case 'RATE_LIMIT_EXCEEDED':
      case 429:
        if (action === 'thank') {
          return new Error('You can only thank voters once per decision.');
        }
        return new Error('Please wait before trying again.');
        
      case 500:
        return new Error(`Failed to ${actionNames[action]}. Please try again.`);
        
      default:
        return new Error(error.message || `Failed to ${actionNames[action]}.`);
    }
  }
}
```

### Quick Actions Menu
```typescript
// components/decisions/QuickActions.tsx
import { View } from 'react-native';
import { DecisionWithResults } from '@dcide/shared/types/models';

interface QuickActionsProps {
  decision: DecisionWithResults;
  compact?: boolean;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  decision,
  compact = false
}) => {
  const isActive = decision.is_active && new Date(decision.expires_at) > new Date();
  
  return (
    <View style={[styles.container, compact && styles.compact]}>
      {isActive ? (
        <ActionButton
          icon="🔗"
          label="Share"
          onPress={() => shareDecision(decision)}
          compact={compact}
        />
      ) : (
        <>
          <ActionButton
            icon="📊"
            label="Results"
            onPress={() => viewResults(decision.id)}
            compact={compact}
          />
          
          {decision.total_votes > 0 && (
            <ActionButton
              icon="🙏"
              label="Thank"
              onPress={() => thankVoters(decision.id)}
              compact={compact}
            />
          )}
        </>
      )}
    </View>
  );
};
```

### Edit Decision Screen
```typescript
// app/decision/[id]/edit.tsx
import { useState, useEffect } from 'react';
import { View, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { DecisionForm } from '../../../components/creation/DecisionForm';
import { useDecisionDetails } from '../../../hooks/useDecisionDetails';
import { useDecisionActions } from '../../../hooks/useDecisionActions';

export default function EditDecisionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { decision, loading } = useDecisionDetails(id);
  const { updateDecision, isLoading } = useDecisionActions();

  if (!decision || decision.total_votes > 0) {
    return (
      <ErrorState 
        message="This decision cannot be edited because it already has votes."
        onBack={() => router.back()}
      />
    );
  }

  const handleSave = async (updates: { title: string; description?: string }) => {
    try {
      await updateDecision(id, updates);
      
      Alert.alert(
        'Decision Updated',
        'Your changes have been saved.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  return (
    <View style={styles.container}>
      <DecisionForm
        initialData={{
          title: decision.title,
          description: decision.description || '',
          options: decision.options.map(opt => opt.text),
          timeLimit: '1h' // Cannot edit time limit
        }}
        onSubmit={handleSave}
        isSubmitting={isLoading.update}
        mode="edit"
      />
    </View>
  );
}
```

## Action Permission Logic

### Permission Matrix
```typescript
const getAvailableActions = (decision: DecisionDetails, userId: string) => {
  const isOwner = decision.is_owner;
  const isActive = decision.is_active && decision.time_remaining > 0;
  const hasVotes = decision.total_votes > 0;
  const isClosed = !isActive;

  return {
    close: isOwner && isActive,
    thank: isOwner && isClosed && hasVotes,
    edit: isOwner && !hasVotes,
    delete: isOwner && !hasVotes,
    share: true, // Anyone can share
    view: true   // Anyone can view
  };
};
```

## Styling Guidelines

### Action Button Design
```typescript
const styles = StyleSheet.create({
  primaryActions: {
    marginBottom: 16,
    gap: 12,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionButton: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  destructiveAction: {
    borderColor: '#FF3B30',
    borderWidth: 1,
  },
  deleteButtonText: {
    color: '#FF3B30',
  },
});
```

## Testing Checklist

### Functionality Tests
- [ ] Close decision early works for owners
- [ ] Thank voters sends notifications
- [ ] Share functionality generates correct links
- [ ] Delete removes decision permanently
- [ ] Edit saves changes correctly
- [ ] Permissions are enforced correctly

### UI/UX Tests
- [ ] Confirmation dialogs appear for destructive actions
- [ ] Loading states provide clear feedback
- [ ] Success messages are encouraging
- [ ] Error messages are helpful
- [ ] Actions are contextually appropriate

### Edge Cases
- [ ] Handles network failures during actions
- [ ] Prevents duplicate thank you notifications
- [ ] Blocks editing decisions with votes
- [ ] Validates permissions server-side
- [ ] Handles race conditions properly

## Security Considerations
- All actions validated server-side
- Proper permission checks
- Rate limiting for thank voters
- Audit logging for destructive actions
- Protection against CSRF attacks

## Analytics Events
Track user engagement with management features:
- `decision_closed_early`
- `voters_thanked`
- `decision_shared`
- `decision_deleted`
- `decision_edited`

## Future Enhancements
- Bulk actions for multiple decisions
- Advanced sharing options (social media)
- Decision templates from successful decisions
- Automated thank you messages
- Decision archiving vs deletion
- Collaboration features for decision management