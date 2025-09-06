# Ticket: Decision Creation API Integration

**ID:** 312  
**Phase:** 3 - Decision Creation (Frontend)  
**Priority:** Critical  
**Dependencies:** 302 (Create Decision API), 311 (Decision Creation Form UI)  
**Estimated Effort:** 3-4 hours  

## Description
Extend the mobile app's API client to integrate with the backend decision creation endpoints. This includes creating new decision creation methods, error handling, optimistic updates, and success feedback integration.

## Acceptance Criteria
- [ ] Extend decisionsApi.ts with creation methods
- [ ] Integration with POST /api/decisions endpoint
- [ ] Proper request/response type safety
- [ ] Comprehensive error handling with user-friendly messages
- [ ] Loading states and optimistic updates
- [ ] Success feedback and navigation
- [ ] Rate limiting awareness and feedback
- [ ] Offline capability consideration
- [ ] Request retry logic for network failures

## Technical Implementation

### Extended API Client
```typescript
// services/decisionsApi.ts (additions to existing file)
import { apiClient } from './apiClient';
import { 
  CreateDecisionRequest, 
  CreateDecisionResponse,
  GetDecisionDetailsResponse 
} from '@dcide/shared/types/api';

export class DecisionsApi {
  // ... existing methods ...

  /**
   * Create a new decision
   */
  async createDecision(data: CreateDecisionRequest): Promise<CreateDecisionResponse> {
    console.log('[DecisionsApi] Creating decision:', {
      title: data.title,
      optionCount: data.options.length,
      timeLimit: data.timeLimit
    });

    try {
      const response = await apiClient.post<CreateDecisionResponse>(
        '/api/decisions',
        data
      );

      console.log('[DecisionsApi] Decision created successfully:', response.data.decision.id);
      return response;
    } catch (error: any) {
      console.error('[DecisionsApi] Error creating decision:', {
        message: error.message,
        status: error.status,
        code: error.code
      });
      
      // Transform backend errors to user-friendly messages
      throw this.transformCreateError(error);
    }
  }

  /**
   * Get detailed information about a specific decision
   */
  async getDecisionDetails(decisionId: string): Promise<GetDecisionDetailsResponse> {
    console.log('[DecisionsApi] Fetching decision details:', decisionId);

    try {
      const response = await apiClient.get<GetDecisionDetailsResponse>(
        `/api/decisions/${decisionId}`
      );

      console.log('[DecisionsApi] Decision details fetched:', {
        id: response.data.id,
        isOwner: response.data.is_owner,
        canViewResults: response.data.can_view_results
      });

      return response;
    } catch (error: any) {
      console.error('[DecisionsApi] Error fetching decision details:', error);
      throw this.transformDetailsError(error);
    }
  }

  /**
   * Transform creation errors to user-friendly messages
   */
  private transformCreateError(error: any): Error {
    switch (error.code || error.status) {
      case 'VALIDATION_ERROR':
        return new Error('Please check your input and try again.');
        
      case 'ACTIVE_DECISION_LIMIT_EXCEEDED':
        return new Error('You can only have 10 active decisions at a time. Please close some existing decisions first.');
        
      case 'RATE_LIMIT_EXCEEDED':
        return new Error('You\'re creating decisions too quickly. Please wait a moment before trying again.');
        
      case 'UNAUTHORIZED':
        return new Error('Please log in again to create decisions.');
        
      case 'PROFILE_NOT_FOUND':
        return new Error('Please complete your profile setup first.');
        
      case 401:
        return new Error('Your session has expired. Please log in again.');
        
      case 429:
        return new Error('You\'re creating decisions too quickly. Please wait before trying again.');
        
      case 500:
        return new Error('Server error. Please try again in a few minutes.');
        
      default:
        return new Error(error.message || 'Failed to create decision. Please try again.');
    }
  }

  /**
   * Transform details fetch errors to user-friendly messages
   */
  private transformDetailsError(error: any): Error {
    switch (error.code || error.status) {
      case 'DECISION_NOT_FOUND':
      case 404:
        return new Error('This decision no longer exists.');
        
      case 'INVALID_DECISION_ID':
      case 400:
        return new Error('Invalid decision link.');
        
      default:
        return new Error('Failed to load decision details. Please try again.');
    }
  }
}
```

### Decision Creation Hook
```typescript
// hooks/useDecisionCreation.ts
import { useState } from 'react';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { decisionsApi } from '../services/decisionsApi';
import { CreateDecisionRequest } from '@dcide/shared/types/api';

interface UseDecisionCreationResult {
  createDecision: (data: CreateDecisionRequest) => Promise<void>;
  isCreating: boolean;
  error: string | null;
  clearError: () => void;
}

export const useDecisionCreation = (): UseDecisionCreationResult => {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createDecision = async (data: CreateDecisionRequest) => {
    setIsCreating(true);
    setError(null);

    try {
      console.log('[useDecisionCreation] Starting decision creation...');
      
      const result = await decisionsApi.createDecision(data);
      
      console.log('[useDecisionCreation] Decision created successfully');
      
      // Show success feedback and navigate
      Alert.alert(
        'Decision Created! 🎉',
        'Your decision is now live and people can start voting.',
        [
          {
            text: 'View Decision',
            onPress: () => {
              router.push(`/decision/${result.data.decision.id}`);
            }
          },
          {
            text: 'Create Another',
            style: 'cancel',
            onPress: () => {
              // Stay on create screen for another decision
            }
          }
        ]
      );
      
    } catch (error: any) {
      console.error('[useDecisionCreation] Error creating decision:', error);
      setError(error.message);
      
      // Show error alert
      Alert.alert(
        'Error Creating Decision',
        error.message,
        [{ text: 'OK' }]
      );
    } finally {
      setIsCreating(false);
    }
  };

  const clearError = () => setError(null);

  return {
    createDecision,
    isCreating,
    error,
    clearError
  };
};
```

### Decision Details Hook
```typescript
// hooks/useDecisionDetails.ts
import { useState, useEffect } from 'react';
import { decisionsApi } from '../services/decisionsApi';
import { DecisionDetails } from '@dcide/shared/types/api';

interface UseDecisionDetailsResult {
  decision: DecisionDetails | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export const useDecisionDetails = (decisionId: string): UseDecisionDetailsResult => {
  const [decision, setDecision] = useState<DecisionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDecision = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await decisionsApi.getDecisionDetails(decisionId);
      setDecision(response.data);
      
    } catch (error: any) {
      console.error('[useDecisionDetails] Error fetching decision:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    await fetchDecision();
  };

  useEffect(() => {
    if (decisionId) {
      fetchDecision();
    }
  }, [decisionId]);

  return {
    decision,
    loading,
    error,
    refresh
  };
};
```

### Enhanced API Client Error Handling
```typescript
// services/apiClient.ts (additions to existing file)
export class ApiClient {
  // ... existing methods ...

  /**
   * Enhanced POST method with retry logic
   */
  async post<T>(url: string, data: any, options?: RequestOptions): Promise<T> {
    const maxRetries = 3;
    let lastError: any;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[API] POST ${url} (attempt ${attempt}/${maxRetries})`);
        
        const response = await this.makeRequest('POST', url, data, options);
        
        console.log(`[API] POST ${url} success:`, response);
        return response;
        
      } catch (error: any) {
        lastError = error;
        
        // Don't retry on client errors (4xx) or auth errors
        if (error.status >= 400 && error.status < 500) {
          console.log(`[API] POST ${url} client error (${error.status}), not retrying`);
          throw error;
        }
        
        // Only retry on server errors or network issues
        if (attempt < maxRetries && (error.status >= 500 || !error.status)) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          console.log(`[API] POST ${url} failed (attempt ${attempt}), retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        
        break;
      }
    }
    
    console.error(`[API] POST ${url} failed after ${maxRetries} attempts:`, lastError);
    throw lastError;
  }

  /**
   * Enhanced error processing
   */
  private processError(error: any, url: string, method: string): ApiError {
    console.error(`[API] ${method} ${url} error:`, error);

    if (error.name === 'AbortError') {
      return new ApiError('REQUEST_TIMEOUT', 'Request timed out', 408);
    }

    if (!error.status) {
      return new ApiError('NETWORK_ERROR', 'Network connection failed', 0);
    }

    // Parse error response body if available
    let errorData: any = {};
    try {
      if (error.data) {
        errorData = typeof error.data === 'string' ? JSON.parse(error.data) : error.data;
      }
    } catch {
      // Ignore parse errors
    }

    return new ApiError(
      errorData.error || 'UNKNOWN_ERROR',
      errorData.message || error.message || 'Request failed',
      error.status,
      errorData.details
    );
  }
}
```

### Form Integration
```typescript
// components/creation/DecisionForm.tsx (updated)
import { useDecisionCreation } from '../../hooks/useDecisionCreation';

export const DecisionForm: React.FC = () => {
  const { createDecision, isCreating, error, clearError } = useDecisionCreation();
  const [formData, setFormData] = useState<CreateDecisionRequest>({
    title: '',
    description: '',
    options: ['', ''],
    timeLimit: '1h'
  });

  const handleSubmit = async () => {
    if (validateForm()) {
      // Clear any previous errors
      clearError();
      
      // Prepare clean data (remove empty options)
      const cleanData: CreateDecisionRequest = {
        ...formData,
        options: formData.options.filter(opt => opt.trim().length > 0),
        description: formData.description.trim() || undefined
      };
      
      await createDecision(cleanData);
    }
  };

  // Show inline errors if creation fails
  useEffect(() => {
    if (error) {
      // Error is already shown via Alert in the hook
      // But we could also show inline feedback here
    }
  }, [error]);

  return (
    <ScrollView style={styles.container}>
      {/* Form fields... */}
      
      <FormActions
        onSubmit={handleSubmit}
        isSubmitting={isCreating}
        canSubmit={!isCreating && formData.title.trim().length > 0}
        submitText={isCreating ? 'Creating...' : 'Create Decision'}
      />
    </ScrollView>
  );
};
```

## Error Handling Strategy

### User-Friendly Error Messages
```typescript
const ERROR_MESSAGES = {
  VALIDATION_ERROR: 'Please check your input and try again.',
  RATE_LIMIT_EXCEEDED: 'You\'re creating decisions too quickly. Please wait a moment.',
  ACTIVE_DECISION_LIMIT_EXCEEDED: 'You have too many active decisions. Please close some first.',
  UNAUTHORIZED: 'Please log in again to continue.',
  NETWORK_ERROR: 'Check your internet connection and try again.',
  SERVER_ERROR: 'Server is temporarily unavailable. Please try again later.'
};
```

### Retry Logic
- Network errors: Retry up to 3 times with exponential backoff
- Server errors (5xx): Retry up to 3 times
- Client errors (4xx): No retry, show immediate feedback
- Authentication errors: Redirect to login

### Offline Handling
- Detect offline state
- Queue creation requests for when online
- Show appropriate offline messaging
- Sync queued requests when connection restored

## Testing Checklist

### API Integration Tests
- [ ] Successful decision creation
- [ ] Validation error handling
- [ ] Rate limiting error handling
- [ ] Network error recovery
- [ ] Authentication error handling
- [ ] Server error handling

### User Experience Tests
- [ ] Loading states display correctly
- [ ] Error messages are user-friendly
- [ ] Success feedback works properly
- [ ] Navigation after creation works
- [ ] Form resets appropriately

### Edge Cases
- [ ] Handles malformed API responses
- [ ] Graceful degradation on API failures
- [ ] Proper timeout handling
- [ ] Multiple rapid creation attempts

## Performance Considerations
- Debounced API calls to prevent duplicate requests
- Request cancellation on component unmount
- Efficient error state management
- Optimized re-render patterns

## Security Considerations
- Input sanitization before API calls
- Proper JWT token handling
- Sensitive data not logged in production
- Request timeout limits

## Future Enhancements
- Offline queue management
- Background sync capability
- Request caching strategies
- Advanced retry policies
- Analytics integration for API usage