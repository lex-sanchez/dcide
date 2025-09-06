# Task 007: Create API Client Services

## Overview
Create comprehensive API client services for decisions and votes with proper error handling, request/response typing, and integration with the app's authentication system.

## Acceptance Criteria
- [ ] Create `DecisionsService` with all decision-related API calls
- [ ] Create `VotesService` for vote submission and skip functionality
- [ ] Implement proper error handling with typed error responses
- [ ] Add request/response interceptors for authentication
- [ ] Include retry logic for network failures
- [ ] Add request timeout handling
- [ ] Support offline detection and queuing
- [ ] Include proper TypeScript typing throughout
- [ ] Add API response caching where appropriate
- [ ] Implement rate limit error handling

## Technical Implementation

### Base API Client
```typescript
class ApiClient {
  private baseURL: string;
  private authToken: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  setAuthToken(token: string) {
    this.authToken = token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const config: RequestInit = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
        ...(this.authToken && { Authorization: `Bearer ${this.authToken}` })
      }
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        throw await this.handleErrorResponse(response);
      }
      
      return await response.json();
    } catch (error) {
      throw this.transformError(error);
    }
  }

  private async handleErrorResponse(response: Response): Promise<ApiError> {
    const errorData = await response.json().catch(() => ({}));
    
    return new ApiError({
      status: response.status,
      message: errorData.message || response.statusText,
      code: errorData.error || 'UNKNOWN_ERROR',
      details: errorData
    });
  }
}
```

### Decisions Service
```typescript
class DecisionsService extends ApiClient {
  async getVoteDecision(): Promise<VoteDecisionResponse> {
    return this.request<VoteDecisionResponse>('/api/decisions/vote');
  }

  async createDecision(data: CreateDecisionRequest): Promise<Decision> {
    return this.request<Decision>('/api/decisions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async getMyDecisions(): Promise<Decision[]> {
    return this.request<Decision[]>('/api/decisions/mine');
  }

  async getDecision(id: string): Promise<DecisionWithOptions> {
    return this.request<DecisionWithOptions>(`/api/decisions/${id}`);
  }

  async closeDecision(id: string): Promise<Decision> {
    return this.request<Decision>(`/api/decisions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: false })
    });
  }
}
```

### Votes Service
```typescript
class VotesService extends ApiClient {
  async submitVote(data: VoteSubmissionRequest): Promise<VoteSubmissionResponse> {
    return this.request<VoteSubmissionResponse>('/api/votes', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async skipDecision(data: SkipDecisionRequest): Promise<SkipDecisionResponse> {
    return this.request<SkipDecisionResponse>('/api/votes/skip', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async getVoteHistory(): Promise<Vote[]> {
    return this.request<Vote[]>('/api/votes/history');
  }
}
```

### Error Handling
```typescript
export class ApiError extends Error {
  public status: number;
  public code: string;
  public details: any;
  
  constructor({ status, message, code, details }: ApiErrorParams) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isRateLimited(): boolean {
    return this.code === 'RATE_LIMIT_EXCEEDED';
  }

  get isNetworkError(): boolean {
    return this.status === 0 || this.code === 'NETWORK_ERROR';
  }

  get isAuthError(): boolean {
    return this.status === 401 || this.code === 'UNAUTHORIZED';
  }
}

// Error type guards
export const isApiError = (error: any): error is ApiError => {
  return error instanceof ApiError;
};

export const isRateLimitError = (error: any): boolean => {
  return isApiError(error) && error.isRateLimited;
};
```

### Service Initialization
```typescript
// Configure services with environment variables
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL!;

export const decisionsApi = new DecisionsService(API_BASE_URL);
export const votesApi = new VotesService(API_BASE_URL);

// Initialize with auth token
export const initializeApiServices = (authToken: string) => {
  decisionsApi.setAuthToken(authToken);
  votesApi.setAuthToken(authToken);
};
```

### Retry Logic & Offline Handling
```typescript
const withRetry = async <T>(
  apiCall: () => Promise<T>,
  maxRetries: number = 3
): Promise<T> => {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await apiCall();
    } catch (error) {
      lastError = error as Error;
      
      if (isApiError(error) && !error.isNetworkError) {
        throw error; // Don't retry client errors
      }
      
      if (attempt < maxRetries) {
        await delay(attempt * 1000); // Exponential backoff
      }
    }
  }
  
  throw lastError!;
};

// Network status integration
const isOnline = () => NetInfo.fetch().then(state => state.isConnected);

const withNetworkCheck = async <T>(apiCall: () => Promise<T>): Promise<T> => {
  if (!(await isOnline())) {
    throw new ApiError({
      status: 0,
      message: 'No internet connection',
      code: 'OFFLINE',
      details: {}
    });
  }
  
  return apiCall();
};
```

### Response Caching
```typescript
// Simple cache for GET requests
class ApiCache {
  private cache = new Map<string, { data: any; timestamp: number }>();
  private TTL = 5 * 60 * 1000; // 5 minutes

  set(key: string, data: any) {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  get(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    if (Date.now() - entry.timestamp > this.TTL) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data;
  }

  clear() {
    this.cache.clear();
  }
}
```

## Files to Create
- `apps/mobile/services/api/BaseApiClient.ts` - Base API client class
- `apps/mobile/services/api/DecisionsService.ts` - Decisions API service
- `apps/mobile/services/api/VotesService.ts` - Votes API service
- `apps/mobile/services/api/errors.ts` - Error classes and utilities
- `apps/mobile/services/api/cache.ts` - Response caching
- `apps/mobile/services/api/index.ts` - Service exports and initialization
- `apps/mobile/utils/network.ts` - Network utilities
- `packages/shared/types/api.ts` - Add missing API types

## Dependencies
- `@react-native-async-storage/async-storage` - For caching
- `@react-native-community/netinfo` - For network status
- Backend API endpoints (Tasks 001-003)
- Supabase auth integration

## Testing Considerations
- Test successful API calls
- Test error handling for different error types
- Test retry logic with network failures
- Test rate limit error handling
- Test offline behavior
- Test authentication token refresh
- Mock API responses for consistent testing
- Test caching behavior

## Integration Points
- Supabase Auth for token management
- Zustand stores for state management
- React Query for additional caching (future)
- Error reporting service (Sentry)

## Estimated Effort
**2 days**

## Definition of Done
- All API services implemented with proper typing
- Error handling covers all expected scenarios
- Retry and offline logic working correctly
- Services integrate properly with auth system
- Caching improves performance where appropriate
- Unit tests pass for critical paths
- Manual testing with backend APIs successful
- Ready for integration with UI components