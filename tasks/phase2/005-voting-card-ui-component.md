# Task 005: Create Voting Card UI Component

## Overview
Create a reusable card component that displays decision information in an attractive, swipeable format for the voting interface.

## Acceptance Criteria
- [ ] Create `VotingCard` component with modern card design
- [ ] Display decision title, description, and options clearly
- [ ] Show time remaining with visual countdown
- [ ] Include vote count indicator
- [ ] Support swipe gestures (left = skip, right = vote)
- [ ] Show loading states during API calls
- [ ] Handle long text gracefully with truncation
- [ ] Responsive design for different screen sizes
- [ ] Accessible with proper ARIA labels
- [ ] Smooth animations and transitions

## Technical Implementation

### Component Structure
```tsx
interface VotingCardProps {
  decision: DecisionWithOptions;
  onVote: (optionId: string) => void;
  onSkip: () => void;
  isLoading?: boolean;
  isVoting?: boolean;
}

const VotingCard: React.FC<VotingCardProps> = ({
  decision,
  onVote,
  onSkip,
  isLoading = false,
  isVoting = false
}) => {
  // Component implementation
};
```

### Visual Design
- Clean card layout with rounded corners and shadow
- Decision title as prominent header (max 2 lines)
- Description text with "Show more" for long content
- Options displayed as numbered buttons/pills
- Time remaining with color-coded urgency:
  - Green: >1 hour remaining
  - Yellow: 10-60 minutes remaining  
  - Red: <10 minutes remaining
- Vote count displayed subtly

### Gesture Support
```typescript
// Using react-native-gesture-handler
const panGesture = Gesture.Pan()
  .onUpdate((event) => {
    // Visual feedback during swipe
    translateX.value = event.translationX;
    
    // Color feedback
    if (event.translationX > 50) {
      // Show "vote" indication
    } else if (event.translationX < -50) {
      // Show "skip" indication  
    }
  })
  .onEnd((event) => {
    if (event.translationX > 100) {
      onVote(); // Trigger vote action
    } else if (event.translationX < -100) {
      onSkip(); // Trigger skip action
    } else {
      // Snap back to center
      translateX.value = withSpring(0);
    }
  });
```

### Loading States
- Skeleton animation for card content
- Disabled state during vote submission
- Spinner overlay for actions
- Smooth transitions between states

## Files to Create
- `apps/mobile/components/voting/VotingCard.tsx` - Main card component
- `apps/mobile/components/voting/OptionButton.tsx` - Individual option component
- `apps/mobile/components/voting/TimeRemaining.tsx` - Countdown component
- `apps/mobile/components/voting/VotingCard.styles.ts` - Styling
- `apps/mobile/components/voting/index.ts` - Barrel exports

## Dependencies
- `react-native-gesture-handler` - For swipe gestures
- `react-native-reanimated` - For smooth animations  
- Shared types from `@dcide/shared`
- Design tokens/theme system

## Design Specifications

### Typography
- Title: 20px, semi-bold, 2 lines max
- Description: 16px, regular, expandable
- Options: 16px, medium weight
- Time: 14px, medium, color-coded

### Spacing
- Card padding: 20px
- Element spacing: 12px vertical
- Option spacing: 8px between items
- Card margin: 16px horizontal

### Colors (from theme)
- Background: Card white/dark mode
- Title: Primary text color
- Description: Secondary text color
- Time remaining: Status colors (green/yellow/red)
- Options: Interactive blue

### Animations
- Card enter: Slide up with fade (300ms)
- Swipe feedback: Scale and translate
- Vote/skip: Slide out (200ms)
- Loading: Pulse/skeleton (1000ms cycle)

## Testing Considerations
- Test with various decision lengths
- Test time countdown accuracy
- Test swipe gesture thresholds
- Test loading state behavior
- Test accessibility with screen reader
- Test on different screen sizes
- Test dark/light mode appearance

## Accessibility Requirements
- Proper heading hierarchy (h1, h2)
- Option buttons have accessible labels
- Time remaining announced to screen readers
- Swipe actions have alternative tap gestures
- Color coding includes text alternatives
- Minimum touch target sizes (44pt)

## Performance Considerations
- Memoize component to prevent unnecessary re-renders
- Optimize animations to run on UI thread
- Lazy load images if added later
- Efficient text measurement for truncation

## Estimated Effort
**2 days**

## Definition of Done
- Card displays all decision information clearly
- Swipe gestures work smoothly in both directions
- Loading states provide good UX feedback
- Component is reusable and well-typed
- Accessibility requirements met
- Visual design matches specifications
- Performance is smooth on older devices
- Ready for integration in main voting screen