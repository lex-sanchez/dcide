import { apiClient, RateLimitError } from './apiClient';
import { 
  VoteSubmissionRequest, 
  VoteSubmissionResponse, 
  SkipDecisionRequest, 
  SkipDecisionResponse 
} from '@dcide/shared/types/api';

export interface SubmitVoteParams {
  decision_id: string;
  option_id: string;
}

export interface SkipDecisionParams {
  decision_id: string;
  reason?: 'not_interested' | 'inappropriate' | 'unclear' | 'other';
}

export class VotesApi {
  /**
   * Submit a vote for a decision option
   */
  async submitVote(params: SubmitVoteParams): Promise<VoteSubmissionResponse> {
    const request: VoteSubmissionRequest = {
      decision_id: params.decision_id,
      option_id: params.option_id,
    };

    try {
      const response = await apiClient.post<VoteSubmissionResponse>(
        '/api/votes',
        request
      );
      return response;
    } catch (error) {
      if (error instanceof RateLimitError) {
        // Re-throw rate limit errors with additional context
        throw new RateLimitError(
          `Too many votes! Please wait ${error.retryAfterSeconds} seconds before voting again.`,
          error.retryAfterSeconds,
          error.limits
        );
      }
      throw error;
    }
  }

  /**
   * Skip a decision
   */
  async skipDecision(params: SkipDecisionParams): Promise<SkipDecisionResponse> {
    const request: SkipDecisionRequest = {
      decision_id: params.decision_id,
      reason: params.reason,
    };

    try {
      const response = await apiClient.post<SkipDecisionResponse>(
        '/api/votes/skip',
        request
      );
      return response;
    } catch (error) {
      if (error instanceof RateLimitError) {
        // Re-throw rate limit errors with additional context
        throw new RateLimitError(
          `Too many skips! Please wait ${error.retryAfterSeconds} seconds before skipping again.`,
          error.retryAfterSeconds,
          error.limits
        );
      }
      throw error;
    }
  }

  /**
   * Get rate limit information for voting actions
   */
  async getRateLimitInfo(): Promise<{
    canVote: boolean;
    canSkip: boolean;
    minutesRemaining?: number;
    hoursRemaining?: number;
  }> {
    try {
      // Try a small request to get rate limit headers
      // This could be optimized with a dedicated endpoint
      await apiClient.get('/api/health');
      
      // If no error, assume user can perform actions
      return {
        canVote: true,
        canSkip: true,
      };
    } catch (error) {
      if (error instanceof RateLimitError) {
        return {
          canVote: false,
          canSkip: false,
          minutesRemaining: error.limits.per_minute.remaining,
          hoursRemaining: error.limits.per_hour.remaining,
        };
      }
      
      // For other errors, assume user can try
      return {
        canVote: true,
        canSkip: true,
      };
    }
  }
}

// Export singleton instance
export const votesApi = new VotesApi();