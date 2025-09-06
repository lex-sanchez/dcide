import React, { useState } from 'react';
import { ScrollView, StyleSheet, Alert } from 'react-native';
import { TitleInput } from './TitleInput';
import { DescriptionInput } from './DescriptionInput';
import { OptionsManager } from './OptionsManager';
import { TimeLimitSelector } from './TimeLimitSelector';
import { FormActions } from './FormActions';

export interface DecisionFormData {
  title: string;
  description: string;
  options: string[];
  timeLimit: '10m' | '30m' | '1h' | '3h' | '6h' | '12h' | '24h';
}

interface DecisionFormProps {
  onSubmit: (data: DecisionFormData) => Promise<void>;
  onCancel?: () => void;
  isSubmitting?: boolean;
}

export function DecisionForm({
  onSubmit,
  onCancel,
  isSubmitting = false
}: DecisionFormProps) {
  const [formData, setFormData] = useState<DecisionFormData>({
    title: '',
    description: '',
    options: ['', ''], // Start with 2 empty options
    timeLimit: '1h'
  });

  const [errors, setErrors] = useState<Partial<Record<keyof DecisionFormData, string>>>({});

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};
    
    // Title validation
    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    } else if (formData.title.length > 100) {
      newErrors.title = 'Title cannot exceed 100 characters';
    }

    // Description validation
    if (formData.description && formData.description.length > 500) {
      newErrors.description = 'Description cannot exceed 500 characters';
    }

    // Options validation
    const validOptions = formData.options.filter(opt => opt.trim().length > 0);
    if (validOptions.length < 2) {
      newErrors.options = 'At least 2 options are required';
    } else if (validOptions.length > 5) {
      newErrors.options = 'Maximum 5 options allowed';
    }

    // Check individual option length
    const invalidOption = formData.options.find(opt => opt.length > 50);
    if (invalidOption) {
      newErrors.options = 'Each option cannot exceed 50 characters';
    }

    // Check for duplicate options
    const trimmedOptions = formData.options.map(opt => opt.trim()).filter(opt => opt.length > 0);
    const uniqueOptions = new Set(trimmedOptions);
    if (uniqueOptions.size !== trimmedOptions.length) {
      newErrors.options = 'Options must be unique';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fix the errors before submitting.');
      return;
    }

    try {
      // Clean up options by removing empty ones and trimming
      const cleanedData: DecisionFormData = {
        ...formData,
        title: formData.title.trim(),
        description: formData.description.trim(),
        options: formData.options
          .map(opt => opt.trim())
          .filter(opt => opt.length > 0)
      };

      await onSubmit(cleanedData);
    } catch (error) {
      console.error('Form submission error:', error);
    }
  };

  const updateFormData = <K extends keyof DecisionFormData>(
    key: K, 
    value: DecisionFormData[K]
  ) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    
    // Clear error for this field when user starts typing
    if (errors[key]) {
      setErrors(prev => ({ ...prev, [key]: undefined }));
    }
  };

  const canSubmit = !isSubmitting && formData.title.trim().length > 0;

  return (
    <ScrollView 
      style={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <TitleInput
        value={formData.title}
        onChange={(title) => updateFormData('title', title)}
        error={errors.title}
        maxLength={100}
      />
      
      <DescriptionInput
        value={formData.description}
        onChange={(description) => updateFormData('description', description)}
        error={errors.description}
        maxLength={500}
      />
      
      <OptionsManager
        options={formData.options}
        onChange={(options) => updateFormData('options', options)}
        error={errors.options}
        maxOptions={5}
        minOptions={2}
      />
      
      <TimeLimitSelector
        value={formData.timeLimit}
        onChange={(timeLimit) => updateFormData('timeLimit', timeLimit)}
      />
      
      <FormActions
        onSubmit={handleSubmit}
        onCancel={onCancel}
        isSubmitting={isSubmitting}
        canSubmit={canSubmit}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 16,
  },
});