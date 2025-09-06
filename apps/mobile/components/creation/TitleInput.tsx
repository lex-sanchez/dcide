import React from 'react';
import { View, Text, StyleSheet, TextInputProps } from 'react-native';
import { Input } from '../Input';

interface TitleInputProps extends Omit<TextInputProps, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  maxLength: number;
}

export function TitleInput({ 
  value, 
  onChange, 
  error, 
  maxLength,
  ...props 
}: TitleInputProps) {
  const remainingChars = maxLength - value.length;
  const isOverLimit = remainingChars < 0;

  return (
    <View style={styles.container}>
      <Input
        label="Decision Title"
        value={value}
        onChangeText={onChange}
        error={error}
        placeholder="What decision do you need help with?"
        maxLength={maxLength}
        style={[isOverLimit && styles.inputError]}
        {...props}
      />
      <View style={styles.characterCountContainer}>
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
  characterCountContainer: {
    marginTop: -12, // Overlap with Input's margin
    marginBottom: 8,
  },
  characterCount: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'right',
  },
  characterCountError: {
    color: '#EF4444',
  },
  inputError: {
    borderColor: '#EF4444',
  },
});