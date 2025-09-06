import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Option } from '@dcide/shared/types/models';

interface OptionButtonProps {
  option: Option;
  index: number;
  onPress: (optionId: string) => void;
  disabled?: boolean;
  selected?: boolean;
}

export const OptionButton: React.FC<OptionButtonProps> = ({
  option,
  index,
  onPress,
  disabled = false,
  selected = false,
}) => {
  const handlePress = () => {
    if (!disabled) {
      onPress(option.id);
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        selected && styles.selected,
        disabled && styles.disabled,
      ]}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`Option ${index + 1}: ${option.text}`}
      accessibilityHint="Tap to vote for this option"
      accessibilityState={{ selected, disabled }}
    >
      <Text style={[styles.number, selected && styles.selectedNumber]}>
        {index + 1}
      </Text>
      <Text 
        style={[styles.text, selected && styles.selectedText]}
        numberOfLines={2}
        ellipsizeMode="tail"
      >
        {option.text}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginVertical: 4,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 44, // Minimum touch target
  } as ViewStyle,
  selected: {
    backgroundColor: '#EEF2FF',
    borderColor: '#6366F1',
  } as ViewStyle,
  disabled: {
    opacity: 0.5,
  } as ViewStyle,
  number: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginRight: 12,
    minWidth: 20,
    textAlign: 'center',
  } as TextStyle,
  selectedNumber: {
    color: '#6366F1',
  } as TextStyle,
  text: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
    lineHeight: 20,
  } as TextStyle,
  selectedText: {
    color: '#1F2937',
    fontWeight: '500',
  } as TextStyle,
});