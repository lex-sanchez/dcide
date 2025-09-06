import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Button } from '../Button';

interface FormActionsProps {
  onSubmit: () => void;
  onCancel?: () => void;
  isSubmitting?: boolean;
  canSubmit?: boolean;
  submitText?: string;
}

export function FormActions({
  onSubmit,
  onCancel,
  isSubmitting = false,
  canSubmit = true,
  submitText = 'Create Decision'
}: FormActionsProps) {
  return (
    <View style={styles.container}>
      <Button
        title={submitText}
        onPress={onSubmit}
        loading={isSubmitting}
        disabled={!canSubmit || isSubmitting}
        variant="primary"
        style={styles.submitButton}
      />
      
      {onCancel && (
        <Button
          title="Cancel"
          onPress={onCancel}
          variant="outline"
          disabled={isSubmitting}
          style={styles.cancelButton}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 20,
    paddingBottom: 40,
    gap: 12,
  },
  submitButton: {
    marginBottom: 0,
  },
  cancelButton: {
    marginBottom: 0,
  },
});