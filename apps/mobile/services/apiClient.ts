import { supabase } from './supabase';
import { ApiResponse, RateLimitErrorResponse } from '@dcide/shared/types/api';
import { useAuthStore } from '../store/authStore';

// Get backend URL from environment
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: any,
    public retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class RateLimitError extends ApiError {
  constructor(
    message: string,
    public retryAfterSeconds: number,
    public limits: RateLimitErrorResponse['limits']
  ) {
    super(message, 429, 'RATE_LIMIT_EXCEEDED', null, retryAfterSeconds);
    this.name = 'RateLimitError';
  }
}

export class NetworkError extends ApiError {
  constructor(message: string) {
    super(message, 0, 'NETWORK_ERROR');
    this.name = 'NetworkError';
  }
}

interface RequestOptions extends RequestInit {
  timeout?: number;
}

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string = API_BASE_URL) {
    this.baseURL = baseURL;
    console.log(`[API] Base URL configured as: ${this.baseURL}`);
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    try {
      console.log('[API] Getting auth headers...');
      
      // First check the auth store for session
      const authStore = useAuthStore.getState();
      console.log('[API] Auth store check:', {
        hasSession: !!authStore.session,
        hasUser: !!authStore.user,
        userId: authStore.user?.id,
        sessionExpiry: authStore.session?.expires_at
      });
      
      // Use auth store session first
      if (authStore.session?.access_token) {
        console.log('[API] Using access token from Auth Store');
        return {
          'Authorization': `Bearer ${authStore.session.access_token}`,
        };
      }
      
      // Fallback to Supabase if auth store doesn't have it
      console.log('[API] Auth store has no session, checking Supabase...');
      
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        console.log('[API] Supabase session check:', {
          hasSession: !!session,
          hasAccessToken: !!session?.access_token,
          error: error?.message
        });
        
        if (session?.access_token) {
          console.log('[API] Using access token from Supabase');
          return {
            'Authorization': `Bearer ${session.access_token}`,
          };
        }
      } catch (supabaseError) {
        console.error('[API] Error getting Supabase session:', supabaseError);
      }
      
      console.log('[API] No valid session found for auth headers');
      return {};
    } catch (error) {
      console.warn('[API] Failed to get auth headers:', error);
      return {};
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const {
      timeout = 10000,
      headers = {},
      ...fetchOptions
    } = options;

    // Build full URL
    const url = `${this.baseURL}${endpoint}`;
    
    // Debug logging
    console.log(`[API] Making ${fetchOptions.method || 'GET'} request to: ${url}`);
    console.log(`[API] Base URL configured as: ${this.baseURL}`);
    console.log(`[API] Timeout set to: ${timeout}ms`);

    try {
      // Get auth headers
      const authHeaders = await this.getAuthHeaders();
      console.log(`[API] Auth headers:`, authHeaders.Authorization ? 'Bearer token present' : 'No auth token');

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const requestHeaders = {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...headers,
      };
      
      console.log(`[API] Request headers:`, Object.keys(requestHeaders));
      if (fetchOptions.body) {
        console.log(`[API] Request body:`, fetchOptions.body);
      }

      // Make request
      const response = await fetch(url, {
        ...fetchOptions,
        headers: requestHeaders,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      
      console.log(`[API] Response status: ${response.status} ${response.statusText}`);

      // Handle different response types
      if (response.status === 429) {
        const rateLimitData: RateLimitErrorResponse = await response.json();
        throw new RateLimitError(
          rateLimitData.message,
          rateLimitData.retry_after_seconds,
          rateLimitData.limits
        );
      }

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
          console.log(`[API] Error response:`, errorData);
        } catch {
          console.log(`[API] Could not parse error response as JSON`);
        }

        console.log(`[API] Request failed:`, errorMessage);
        throw new ApiError(errorMessage, response.status);
      }

      // Handle empty responses (like 204 No Content)
      if (response.status === 204 || response.headers.get('content-length') === '0') {
        console.log(`[API] Empty response received`);
        return {} as T;
      }

      const data = await response.json();
      console.log(`[API] Response data:`, data);
      return data;

    } catch (error) {
      console.log(`[API] Request error:`, error);
      
      if (error instanceof ApiError) {
        throw error;
      }
      
      // Check for abort error (timeout) - DOMException doesn't exist in React Native
      if (error && (error as any).name === 'AbortError') {
        console.log(`[API] Request timed out`);
        throw new NetworkError('Request timeout');
      }

      if (error instanceof TypeError && error.message.includes('fetch')) {
        console.log(`[API] Network error detected`);
        throw new NetworkError('Network error - please check your connection');
      }

      console.log(`[API] Unexpected error:`, (error as Error).message);
      throw new NetworkError(`Unexpected error: ${(error as Error).message}`);
    }
  }

  // HTTP Methods
  async get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async post<T>(
    endpoint: string,
    data?: any,
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(
    endpoint: string,
    data?: any,
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }

  // Helper method to check if user is authenticated
  async isAuthenticated(): Promise<boolean> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return !!session?.access_token;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const apiClient = new ApiClient();