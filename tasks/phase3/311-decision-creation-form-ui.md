# Ticket: Decision Creation Form UI

**ID:** 311  
**Phase:** 3 - Decision Creation (Frontend)  
**Priority:** Critical  
**Dependencies:** 302 (Create Decision API), Basic UI Components (Button, Input)  
**Estimated Effort:** 4-6 hours  

## Description
Implement the main decision creation form UI that allows users to create new decisions with title, description, options, and time limits. This replaces the placeholder create.tsx screen with a fully functional form interface.

## Acceptance Criteria
- [ ] Replace placeholder create.tsx with functional form
- [ ] Title input with character count (1-100 chars)
- [ ] Optional description input with character count (0-500 chars)
- [ ] Dynamic option management (2-5 options, each 1-50 chars)
- [ ] Time limit selection component
- [ ] Real-time validation feedback
- [ ] Form submission loading states
- [ ] Error handling and user feedback
- [ ] Responsive design for different screen sizes
- [ ] Accessibility support (screen readers, focus management)

## Technical Implementation

### Form Components Structure
```
app/(tabs)/create.tsx                 # Main form screen
components/creation/
├── DecisionForm.tsx                  # Main form container
├── TitleInput.tsx                    # Title input with validation
├── DescriptionInput.tsx              # Description textarea
├── OptionsManager.tsx                # Dynamic options list
├── OptionInput.tsx                   # Single option input
├── TimeLimitSelector.tsx             # Time limit picker
├── CharacterCount.tsx                # Reusable character counter
└── FormActions.tsx                   # Submit/cancel buttons
```

### Main Form Container
```typescript
// components/creation/DecisionForm.tsx
interface DecisionFormData {
  title: string;
  description: string;
  options: string[];
  timeLimit: '10m' | '30m' | '1h' | '3h' | '6h' | '12h' | '24h';
}

interface DecisionFormProps {
  onSubmit: (data: DecisionFormData) => Promise<void>;
  isSubmitting?: boolean;
}

export const DecisionForm: React.FC<DecisionFormProps> = ({
  onSubmit,
  isSubmitting = false
}) => {
  const [formData, setFormData] = useState<DecisionFormData>({
    title: '',
    description: '',
    options: ['', ''], // Start with 2 empty options
    timeLimit: '1h'
  });

  const [errors, setErrors] = useState<Partial<Record<keyof DecisionFormData, string>>>({});

  // Form validation
  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};
    
    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    } else if (formData.title.length > 100) {
      newErrors.title = 'Title cannot exceed 100 characters';
    }

    if (formData.description && formData.description.length > 500) {
      newErrors.description = 'Description cannot exceed 500 characters';
    }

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

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (validateForm()) {
      await onSubmit(formData);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <TitleInput
        value={formData.title}
        onChange={(title) => setFormData(prev => ({ ...prev, title }))}
        error={errors.title}
        maxLength={100}
      />
      
      <DescriptionInput
        value={formData.description}
        onChange={(description) => setFormData(prev => ({ ...prev, description }))}
        error={errors.description}
        maxLength={500}
      />
      
      <OptionsManager
        options={formData.options}
        onChange={(options) => setFormData(prev => ({ ...prev, options }))}
        error={errors.options}
        maxOptions={5}
        minOptions={2}
      />
      
      <TimeLimitSelector
        value={formData.timeLimit}
        onChange={(timeLimit) => setFormData(prev => ({ ...prev, timeLimit }))}
      />
      
      <FormActions
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        canSubmit={!isSubmitting}
      />
    </ScrollView>
  );
};
```

### Options Manager Component
```typescript
// components/creation/OptionsManager.tsx
interface OptionsManagerProps {
  options: string[];
  onChange: (options: string[]) => void;
  error?: string;
  maxOptions: number;
  minOptions: number;
}

export const OptionsManager: React.FC<OptionsManagerProps> = ({
  options,
  onChange,
  error,
  maxOptions,
  minOptions
}) => {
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

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Options ({options.length}/{maxOptions})</Text>
      
      {options.map((option, index) => (
        <OptionInput
          key={index}
          value={option}
          onChange={(value) => updateOption(index, value)}
          onRemove={options.length > minOptions ? () => removeOption(index) : undefined}
          placeholder={`Option ${index + 1}`}
          maxLength={50}
        />
      ))}
      
      {options.length < maxOptions && (
        <Button
          title="+ Add Option"
          onPress={addOption}
          variant="secondary"
        />
      )}
      
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
};
```

### Time Limit Selector
```typescript
// components/creation/TimeLimitSelector.tsx
const TIME_LIMIT_OPTIONS = [
  { value: '10m', label: '10 minutes', description: 'Quick decision' },
  { value: '30m', label: '30 minutes', description: 'Short window' },
  { value: '1h', label: '1 hour', description: 'Most popular' },
  { value: '3h', label: '3 hours', description: 'Extended voting' },
  { value: '6h', label: '6 hours', description: 'Half day' },
  { value: '12h', label: '12 hours', description: 'Full day cycle' },
  { value: '24h', label: '24 hours', description: 'Maximum time' }
] as const;

interface TimeLimitSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

export const TimeLimitSelector: React.FC<TimeLimitSelectorProps> = ({
  value,
  onChange
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>How long should voting last?</Text>
      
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
            <Text style={styles.optionDescription}>{option.description}</Text>
          </View>
          
          {value === option.value && (
            <View style={styles.checkmark}>
              <Text style={styles.checkmarkText}>✓</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
};
```

### Updated Create Screen
```typescript
// app/(tabs)/create.tsx
import { useState } from 'react';
import { View, Alert } from 'react-native';
import { router } from 'expo-router';
import { DecisionForm } from '../../components/creation/DecisionForm';
import { decisionsApi } from '../../services/decisionsApi';

export default function CreateScreen() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (formData: DecisionFormData) => {
    setIsSubmitting(true);
    
    try {
      const result = await decisionsApi.createDecision(formData);
      
      // Show success feedback
      Alert.alert(
        'Decision Created!',
        'Your decision is now live and people can start voting.',
        [
          {
            text: 'View Decision',
            onPress: () => router.push(`/decision/${result.decision.id}`)
          },
          {
            text: 'Create Another',
            style: 'cancel'
          }
        ]
      );
    } catch (error: any) {
      Alert.alert(
        'Error Creating Decision',
        error.message || 'Please try again later.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <DecisionForm
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </View>
  );
}
```

## Styling Guidelines

### Design System
- **Colors**: Primary blue (#007AFF), secondary gray (#8E8E93)
- **Typography**: System font with clear hierarchy
- **Spacing**: 16px base unit, consistent margins
- **Interactive**: Clear hover/press states

### Form Styling
```typescript
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
    padding: 16,
  },
  formSection: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  label: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#C7C7CC',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: 'white',
  },
  inputFocused: {
    borderColor: '#007AFF',
  },
  inputError: {
    borderColor: '#FF3B30',
  },
  error: {
    color: '#FF3B30',
    fontSize: 14,
    marginTop: 4,
  },
  characterCount: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'right',
    marginTop: 4,
  },
});
```

## Testing Checklist

### Functionality Tests
- [ ] Form validation works for all fields
- [ ] Options can be added/removed within limits
- [ ] Character counting is accurate
- [ ] Time limit selection updates correctly
- [ ] Form submission triggers loading state
- [ ] Error messages display properly

### UI/UX Tests
- [ ] Form scrolls properly on small screens
- [ ] Keyboard handling doesn't obstruct fields
- [ ] Touch targets are appropriately sized
- [ ] Loading states provide clear feedback
- [ ] Validation errors are clear and helpful

### Edge Cases
- [ ] Handles maximum character limits
- [ ] Prevents submission with invalid data
- [ ] Gracefully handles API errors
- [ ] Works with different device orientations

## Accessibility Requirements
- [ ] All form fields have proper labels
- [ ] Error messages are announced by screen readers
- [ ] Focus management works correctly
- [ ] Color contrast meets WCAG standards
- [ ] Touch targets meet minimum size requirements

## Performance Considerations
- Debounced validation to avoid excessive re-renders
- Optimized ScrollView performance for form sections
- Efficient state updates for option management
- Minimal re-renders during text input

## Future Enhancements
- Auto-save draft functionality
- Template suggestions for common decisions
- Rich text formatting for descriptions
- Image attachment support
- Category/tag selection