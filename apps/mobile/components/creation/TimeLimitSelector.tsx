import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

const TIME_LIMIT_OPTIONS = [
  { value: '10m', label: '10 minutes', description: 'Quick decision' },
  { value: '30m', label: '30 minutes', description: 'Short window' },
  { value: '1h', label: '1 hour', description: 'Most popular' },
  { value: '3h', label: '3 hours', description: 'Extended voting' },
  { value: '6h', label: '6 hours', description: 'Half day' },
  { value: '12h', label: '12 hours', description: 'Full day cycle' },
  { value: '24h', label: '24 hours', description: 'Maximum time' }
] as const;

type TimeLimit = typeof TIME_LIMIT_OPTIONS[number]['value'];

interface TimeLimitSelectorProps {
  value: TimeLimit;
  onChange: (value: TimeLimit) => void;
}

export function TimeLimitSelector({
  value,
  onChange
}: TimeLimitSelectorProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>How long should voting last?</Text>
      <Text style={styles.subtitle}>Choose how much time people have to vote</Text>
      
      <View style={styles.optionsContainer}>
        {TIME_LIMIT_OPTIONS.map((option) => (
          <Pressable
            key={option.value}
            style={[
              styles.option,
              value === option.value && styles.selectedOption
            ]}
            onPress={() => onChange(option.value)}
          >
            <View style={styles.optionContent}>
              <Text style={[
                styles.optionLabel,
                value === option.value && styles.selectedLabel
              ]}>
                {option.label}
              </Text>
              <Text style={[
                styles.optionDescription,
                value === option.value && styles.selectedDescription
              ]}>
                {option.description}
              </Text>
            </View>
            
            {value === option.value && (
              <View style={styles.checkmark}>
                <Text style={styles.checkmarkText}>✓</Text>
              </View>
            )}
          </Pressable>
        ))}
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
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 16,
  },
  optionsContainer: {
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  selectedOption: {
    borderColor: '#6366F1',
    backgroundColor: '#F8FAFF',
  },
  optionContent: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  selectedLabel: {
    color: '#6366F1',
    fontWeight: '600',
  },
  optionDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  selectedDescription: {
    color: '#6366F1',
  },
  checkmark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  checkmarkText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});