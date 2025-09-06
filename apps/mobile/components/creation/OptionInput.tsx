import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, TextInputProps } from 'react-native';

interface OptionInputProps extends Omit<TextInputProps, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onRemove?: () => void;
  maxLength: number;
  index: number;
  error?: string;
}

export function OptionInput({ 
  value, 
  onChange, 
  onRemove, 
  maxLength, 
  index,
  error,
  ...props 
}: OptionInputProps) {
  const remainingChars = maxLength - value.length;
  const isOverLimit = remainingChars < 0;

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={`Option ${index + 1}`}
          maxLength={maxLength}
          style={[
            styles.input,
            error && styles.inputError,
            isOverLimit && styles.inputError
          ]}
          placeholderTextColor="#9CA3AF"
          {...props}
        />
        
        {onRemove && (
          <TouchableOpacity 
            style={styles.removeButton}
            onPress={onRemove}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.removeButtonText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      
      <View style={styles.footer}>
        {error && <Text style={styles.error}>{error}</Text>}
        <Text style={[
          styles.characterCount,
          isOverLimit && styles.characterCountError
        ]}>
          {remainingChars} chars
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  removeButton: {
    marginLeft: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonText: {
    color: '#DC2626',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  error: {
    fontSize: 12,
    color: '#EF4444',
    flex: 1,
  },
  characterCount: {
    fontSize: 11,
    color: '#6B7280',
  },
  characterCountError: {
    color: '#EF4444',
  },
});