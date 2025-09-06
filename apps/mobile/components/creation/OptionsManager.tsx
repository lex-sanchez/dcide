import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button } from '../Button';
import { OptionInput } from './OptionInput';

interface OptionsManagerProps {
  options: string[];
  onChange: (options: string[]) => void;
  error?: string;
  maxOptions: number;
  minOptions: number;
}

export function OptionsManager({
  options,
  onChange,
  error,
  maxOptions,
  minOptions
}: OptionsManagerProps) {
  
  const addOption = () => {
    if (options.length < maxOptions) {
      onChange([...options, '']);
    }
  };

  const removeOption = (index: number) => {
    if (options.length > minOptions) {
      const newOptions = options.filter((_, i) => i !== index);
      onChange(newOptions);
    }
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    onChange(newOptions);
  };

  const getOptionError = (index: number): string | undefined => {
    const option = options[index];
    if (option.length > 50) {
      return 'Option too long';
    }
    return undefined;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>Options</Text>
        <Text style={styles.counter}>
          {options.length}/{maxOptions}
        </Text>
      </View>
      
      <Text style={styles.subtitle}>
        Add {minOptions}-{maxOptions} options for people to choose from
      </Text>
      
      {options.map((option, index) => (
        <OptionInput
          key={index}
          value={option}
          onChange={(value) => updateOption(index, value)}
          onRemove={options.length > minOptions ? () => removeOption(index) : undefined}
          maxLength={50}
          index={index}
          error={getOptionError(index)}
        />
      ))}
      
      {options.length < maxOptions && (
        <Button
          title="+ Add Option"
          onPress={addOption}
          variant="secondary"
          style={styles.addButton}
        />
      )}
      
      {error && (
        <Text style={styles.error}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  counter: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 16,
  },
  addButton: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    minWidth: 120,
  },
  error: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 8,
  },
});