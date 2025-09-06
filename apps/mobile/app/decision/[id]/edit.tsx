import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  StyleSheet, 
  TextInput, 
  Pressable, 
  Alert, 
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { DecisionDetails } from '@dcide/shared/types/api';
import { decisionsApi } from '../../../services/decisionsApi';
import { useDecisionActions } from '../../../hooks/useDecisionActions';

export default function EditDecisionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [decision, setDecision] = useState<DecisionDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { updateDecision } = useDecisionActions();

  useEffect(() => {
    if (id) {
      loadDecisionDetails();
    }
  }, [id]);

  const loadDecisionDetails = async () => {
    if (!id) return;
    
    try {
      setIsLoading(true);
      setError(null);
      const data = await decisionsApi.getDecisionDetails(id);
      setDecision(data);
      
      // Pre-fill form with current values
      setTitle(data.title);
      setDescription(data.description || '');
    } catch (err: any) {
      console.error('Error loading decision details:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!decision) return;
    
    // Validate form
    if (!title.trim()) {
      Alert.alert('Error', 'Title is required');
      return;
    }
    
    if (title.length < 5 || title.length > 100) {
      Alert.alert('Error', 'Title must be between 5 and 100 characters');
      return;
    }
    
    if (description.length > 500) {
      Alert.alert('Error', 'Description must not exceed 500 characters');
      return;
    }

    try {
      setIsSubmitting(true);
      
      const updates: { title?: string; description?: string } = {};
      
      if (title.trim() !== decision.title) {
        updates.title = title.trim();
      }
      
      if (description.trim() !== (decision.description || '')) {
        updates.description = description.trim();
      }
      
      if (Object.keys(updates).length === 0) {
        Alert.alert('No Changes', 'No changes were made to save.');
        return;
      }
      
      await updateDecision(id, updates);
      
      Alert.alert(
        'Decision Updated',
        'Your changes have been saved.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    // Check if there are unsaved changes
    const hasChanges = 
      title.trim() !== (decision?.title || '') ||
      description.trim() !== (decision?.description || '');
    
    if (hasChanges) {
      Alert.alert(
        'Discard Changes?',
        'You have unsaved changes. Are you sure you want to go back?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => router.back() }
        ]
      );
    } else {
      router.back();
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Loading decision...</Text>
      </View>
    );
  }

  if (error || !decision) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Unable to Load Decision</Text>
        <Text style={styles.errorMessage}>
          {error || 'Decision not found or has been deleted.'}
        </Text>
        <Pressable style={styles.retryButton} onPress={loadDecisionDetails}>
          <Text style={styles.retryText}>Try Again</Text>
        </Pressable>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  // Check if decision can be edited
  if (decision.total_votes > 0) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Cannot Edit Decision</Text>
        <Text style={styles.errorMessage}>
          This decision cannot be edited because it already has votes.
        </Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  if (!decision.is_owner) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Access Denied</Text>
        <Text style={styles.errorMessage}>
          You can only edit your own decisions.
        </Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <Stack.Screen 
        options={{
          title: 'Edit Decision',
          headerLeft: () => (
            <Pressable onPress={handleCancel}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={handleSave} disabled={isSubmitting}>
              <Text style={[
                styles.saveButton, 
                isSubmitting && styles.saveButtonDisabled
              ]}>
                {isSubmitting ? 'Saving...' : 'Save'}
              </Text>
            </Pressable>
          )
        }}
      />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.titleInput}
              value={title}
              onChangeText={setTitle}
              placeholder="Enter your decision title..."
              maxLength={100}
              multiline
              editable={!isSubmitting}
            />
            <Text style={styles.charCount}>{title.length}/100</Text>
          </View>

          <View style={styles.fieldContainer}>
            <Text style={styles.label}>Description (Optional)</Text>
            <TextInput
              style={styles.descriptionInput}
              value={description}
              onChangeText={setDescription}
              placeholder="Add more context to help people decide..."
              maxLength={500}
              multiline
              editable={!isSubmitting}
            />
            <Text style={styles.charCount}>{description.length}/500</Text>
          </View>

          <View style={styles.noteContainer}>
            <Text style={styles.noteText}>
              💡 Options cannot be edited after creation. Only the title and description can be modified, and only before the first vote is cast.
            </Text>
          </View>

          <View style={styles.optionsPreview}>
            <Text style={styles.optionsTitle}>Current Options</Text>
            {decision.options.map((option, index) => (
              <View key={option.id} style={styles.optionItem}>
                <View style={styles.optionBullet}>
                  <Text style={styles.optionBulletText}>{index + 1}</Text>
                </View>
                <Text style={styles.optionText}>{option.text}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {isSubmitting && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 32,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#DC2626',
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  retryButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    color: '#6B7280',
    fontSize: 16,
  },
  saveButton: {
    color: '#6366F1',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonDisabled: {
    color: '#9CA3AF',
  },
  form: {
    padding: 16,
    gap: 24,
  },
  fieldContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  titleInput: {
    fontSize: 16,
    color: '#1F2937',
    minHeight: 48,
    textAlignVertical: 'top',
  },
  descriptionInput: {
    fontSize: 16,
    color: '#1F2937',
    minHeight: 96,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'right',
    marginTop: 8,
  },
  noteContainer: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  noteText: {
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  optionsPreview: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  optionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionBulletText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  optionText: {
    fontSize: 16,
    color: '#374151',
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});