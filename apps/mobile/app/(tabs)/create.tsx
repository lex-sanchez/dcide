import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { DecisionForm, DecisionFormData } from '../../components/creation/DecisionForm';
import { decisionsApi } from '../../services/decisionsApi';
import { CreateDecisionRequest } from '@dcide/shared/types/api';

export default function CreateScreen() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (formData: DecisionFormData) => {
    setIsSubmitting(true);
    
    try {
      // Map form data to API request format
      const request: CreateDecisionRequest = {
        title: formData.title,
        description: formData.description || undefined,
        options: formData.options,
        timeLimit: formData.timeLimit
      };
      
      console.log('Creating decision with data:', request);
      
      // Make API call
      const response = await decisionsApi.createDecision(request);
      
      console.log('Decision created successfully:', response);
      
      // Show success feedback with decision details
      Alert.alert(
        'Decision Created!',
        `"${response.decision.title}" is now live and people can start voting.`,
        [
          {
            text: 'View Decision',
            onPress: () => router.push(`/decision/${response.decision.id}`)
          },
          {
            text: 'View My Decisions',
            onPress: () => router.push('/(tabs)/decisions')
          },
          {
            text: 'Create Another',
            style: 'cancel'
          }
        ]
      );
    } catch (error: any) {
      console.error('Error creating decision:', error);
      Alert.alert(
        'Error Creating Decision',
        error.message || 'Please try again later.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  return (
    <View style={styles.container}>
      <DecisionForm
        onSubmit={handleSubmit}
        onCancel={handleCancel}
        isSubmitting={isSubmitting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
});