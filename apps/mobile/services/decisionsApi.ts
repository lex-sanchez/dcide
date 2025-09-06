import { apiClient } from './apiClient';
import { DecisionWithOptions } from '@dcide/shared/types/models';
import { 
  CreateDecisionRequest, 
  CreateDecisionResponse,
  GetDecisionDetailsResponse,
  GetMyDecisionsResponse
} from '@dcide/shared/types/api';

export interface VotingDecision {
  id: string;
  title: string;
  description: string | null;
  expires_at: string;
  total_votes: number;
  time_remaining_minutes: number;
  options: Array<{
    id: string;
    text: string;
    display_order: number;
  }>;
}

export interface FetchDecisionResponse {
  decision: VotingDecision | null;
  hasMore: boolean;
}

export class DecisionsApi {
  /**
   * Fetch a random decision for voting
   * Returns null if no decisions are available
   */
  async getVotingDecision(): Promise<VotingDecision | null> {
    console.log('[DecisionsApi] Fetching voting decision...');
    try {
      const response = await apiClient.get<VotingDecision>('/api/decisions/vote');
      console.log('[DecisionsApi] API Response:', response);
      console.log('[DecisionsApi] Successfully fetched decision:', response?.id);
      return response;
    } catch (error: any) {
      console.log('[DecisionsApi] Error fetching decision:', {
        message: error.message,
        status: error.status,
        code: error.code
      });
      // If 404, it means no decisions available
      if (error.status === 404) {
        console.log('[DecisionsApi] No decisions available (404)');
        return null;
      }
      throw error;
    }
  }

  /**
   * Check if there are decisions available for voting
   */
  async hasDecisionsAvailable(): Promise<boolean> {
    try {
      const decision = await this.getVotingDecision();
      return decision !== null;
    } catch (error) {
      // If there's an error checking, assume no decisions available
      return false;
    }
  }

  /**
   * Create a new decision
   */
  async createDecision(request: CreateDecisionRequest): Promise<CreateDecisionResponse['data']> {
    console.log('[DecisionsApi] Creating decision:', request);
    
    try {
      const response = await apiClient.post<CreateDecisionResponse>('/api/decisions', request);
      console.log('[DecisionsApi] Decision created successfully:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('[DecisionsApi] Error creating decision:', {
        message: error.message,
        status: error.status,
        code: error.code,
        details: error.details
      });
      
      // Re-throw with more specific error messages based on backend error codes
      if (error.status === 429 && error.code === 'RATE_LIMIT_EXCEEDED') {
        throw new Error('You\'re creating decisions too quickly. Please wait a moment and try again.');
      }
      
      if (error.status === 429 && error.code === 'ACTIVE_DECISION_LIMIT_EXCEEDED') {
        throw new Error('You can only have 10 active decisions at a time. Please close some existing decisions first.');
      }
      
      if (error.status === 400 && error.code === 'VALIDATION_ERROR') {
        throw new Error(error.message || 'Please check your decision details and try again.');
      }
      
      if (error.status === 400 && error.code === 'PROFILE_NOT_FOUND') {
        throw new Error('Please complete your profile setup before creating decisions.');
      }
      
      // Generic error for other cases
      throw new Error(error.message || 'Failed to create decision. Please try again.');
    }
  }

  /**
   * Get user's decisions with optional filtering and pagination
   */
  async getMyDecisions(params?: {
    status?: 'active' | 'closed';
    limit?: number;
    offset?: number;
  }): Promise<GetMyDecisionsResponse['data']> {
    console.log('[DecisionsApi] Fetching my decisions:', params);
    
    try {
      const queryParams = new URLSearchParams();
      if (params?.status) queryParams.append('status', params.status);
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.offset) queryParams.append('offset', params.offset.toString());
      
      const url = `/api/decisions/mine${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
      const response = await apiClient.get<GetMyDecisionsResponse>(url);
      
      console.log('[DecisionsApi] My decisions fetched successfully:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('[DecisionsApi] Error fetching my decisions:', {
        message: error.message,
        status: error.status,
        code: error.code
      });
      
      throw new Error(error.message || 'Failed to fetch your decisions. Please try again.');
    }
  }

  /**
   * Get details for a specific decision
   */
  async getDecisionDetails(decisionId: string): Promise<GetDecisionDetailsResponse['data']> {
    console.log('[DecisionsApi] Fetching decision details:', decisionId);
    
    try {
      const response = await apiClient.get<GetDecisionDetailsResponse>(`/api/decisions/${decisionId}`);
      console.log('[DecisionsApi] Decision details fetched successfully:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('[DecisionsApi] Error fetching decision details:', {
        message: error.message,
        status: error.status,
        code: error.code
      });
      
      if (error.status === 404) {
        throw new Error('Decision not found or has been deleted.');
      }
      
      throw new Error(error.message || 'Failed to fetch decision details. Please try again.');
    }
  }

  /**
   * Close a decision early
   */
  async closeDecision(decisionId: string): Promise<void> {
    console.log('[DecisionsApi] Closing decision:', decisionId);

    try {
      await apiClient.put(`/api/decisions/${decisionId}`, {
        action: 'close'
      });

      console.log('[DecisionsApi] Decision closed successfully');
    } catch (error: any) {
      console.error('[DecisionsApi] Error closing decision:', error);
      throw this.transformActionError(error, 'close');
    }
  }

  /**
   * Send thank you notifications to voters
   */
  async thankVoters(decisionId: string): Promise<{ thankedCount: number; notificationsSent: number }> {
    console.log('[DecisionsApi] Thanking voters for decision:', decisionId);

    try {
      const response = await apiClient.post<{ thankedCount: number; notificationsSent: number }>(
        `/api/users/thanks/${decisionId}`,
        {}
      );

      console.log('[DecisionsApi] Voters thanked successfully:', response);
      return response;
    } catch (error: any) {
      console.error('[DecisionsApi] Error thanking voters:', error);
      throw this.transformActionError(error, 'thank');
    }
  }

  /**
   * Delete a decision
   */
  async deleteDecision(decisionId: string): Promise<void> {
    console.log('[DecisionsApi] Deleting decision:', decisionId);

    try {
      await apiClient.delete(`/api/decisions/${decisionId}`);
      console.log('[DecisionsApi] Decision deleted successfully');
    } catch (error: any) {
      console.error('[DecisionsApi] Error deleting decision:', error);
      throw this.transformActionError(error, 'delete');
    }
  }

  /**
   * Update decision details
   */
  async updateDecision(
    decisionId: string, 
    updates: { title?: string; description?: string }
  ): Promise<void> {
    console.log('[DecisionsApi] Updating decision:', decisionId, updates);

    try {
      await apiClient.put(`/api/decisions/${decisionId}`, updates);
      console.log('[DecisionsApi] Decision updated successfully');
    } catch (error: any) {
      console.error('[DecisionsApi] Error updating decision:', error);
      throw this.transformActionError(error, 'update');
    }
  }

  /**
   * Transform action errors to user-friendly messages
   */
  private transformActionError(error: any, action: string): Error {
    const actionNames = {
      close: 'close the decision',
      thank: 'thank voters',
      delete: 'delete the decision',
      update: 'update the decision'
    };

    switch (error.code || error.status) {
      case 'FORBIDDEN':
      case 'UNAUTHORIZED':
      case 403:
      case 401:
        return new Error(`You don't have permission to ${actionNames[action]}.`);
        
      case 'DECISION_NOT_FOUND':
      case 404:
        return new Error('This decision no longer exists.');
        
      case 'DECISION_ALREADY_CLOSED':
        return new Error('This decision is already closed.');
        
      case 'DECISION_HAS_VOTES':
        return new Error('Cannot modify a decision that already has votes.');
        
      case 'ALREADY_THANKED':
        return new Error('You have already thanked voters for this decision.');
        
      case 'NO_VOTES':
        return new Error('This decision has no votes to thank.');
        
      case 'RATE_LIMIT_EXCEEDED':
      case 429:
        if (action === 'thank') {
          return new Error('You can only thank voters once per decision.');
        }
        return new Error('Please wait before trying again.');
        
      case 500:
        return new Error(`Failed to ${actionNames[action]}. Please try again.`);
        
      default:
        return new Error(error.message || `Failed to ${actionNames[action]}.`);
    }
  }

  /**
   * Convert VotingDecision to DecisionWithOptions format
   * for compatibility with existing VotingCard component
   */
  convertToDecisionWithOptions(votingDecision: VotingDecision): DecisionWithOptions {
    return {
      id: votingDecision.id,
      user_id: '', // Not needed for voting
      title: votingDecision.title,
      description: votingDecision.description,
      expires_at: votingDecision.expires_at,
      is_active: true, // Assume active if we're voting on it
      total_votes: votingDecision.total_votes,
      created_at: new Date().toISOString(), // Default value
      closed_at: null, // Not closed if we're voting
      options: votingDecision.options.map(option => ({
        id: option.id,
        text: option.text,
        display_order: option.display_order,
        decision_id: votingDecision.id,
        vote_count: 0, // Not provided in voting endpoint
        created_at: new Date().toISOString(), // Default value
      })),
    };
  }
}

// Export singleton instance
export const decisionsApi = new DecisionsApi();