import React from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps } from 'react-native';

interface DescriptionInputProps extends Omit<TextInputProps, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  maxLength: number;
}

export function DescriptionInput({ 
  value, 
  onChange, 
  error, 
  maxLength,
  ...props 
}: DescriptionInputProps) {
  const remainingChars = maxLength - value.length;
  const isOverLimit = remainingChars < 0;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Description (Optional)</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Add more context or details to help people understand your decision..."
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        maxLength={maxLength}
        style={[
          styles.textArea,
          error && styles.textAreaError,
          isOverLimit && styles.textAreaError
        ]}
        placeholderTextColor="#9CA3AF"
        {...props}
      />
      
      <View style={styles.footer}>
        {error && <Text style={styles.error}>{error}</Text>}
        <Text style={[
          styles.characterCount,
          isOverLimit && styles.characterCountError
        ]}>
          {remainingChars} characters remaining
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
    minHeight: 100,
  },
  textAreaError: {
    borderColor: '#EF4444',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  error: {
    fontSize: 12,
    color: '#EF4444',
    flex: 1,
  },
  characterCount: {
    fontSize: 12,
    color: '#6B7280',
  },
  characterCountError: {
    color: '#EF4444',
  },
});