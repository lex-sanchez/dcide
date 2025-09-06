import { create } from 'zustand';
import { DecisionWithOptions } from '@dcide/shared/types/models';
import { VoteSubmissionResponse, SkipDecisionResponse } from '@dcide/shared/types/api';
import { decisionsApi, VotingDecision } from '../services/decisionsApi';
import { votesApi } from '../services/votesApi';
import { ApiError, RateLimitError, NetworkError } from '../services/apiClient';

export interface VotingState {
  // Current decision data
  currentDecision: DecisionWithOptions | null;
  
  // Loading states
  isLoading: boolean;
  isVoting: boolean;
  
  // Error handling
  error: string | null;
  isNetworkError: boolean;
  
  // Rate limiting
  isRateLimited: boolean;
  rateLimitSeconds: number;
  rateLimitMessage: string;
  
  // Success feedback
  showSuccessFeedback: boolean;
  lastVoteResponse: VoteSubmissionResponse | SkipDecisionResponse | null;
  
  // State for empty decisions
  hasCheckedForDecisions: boolean;
  
  // Actions
  fetchNextDecision: () => Promise<void>;
  submitVote: (optionId: string) => Promise<void>;
  skipDecision: (reason?: string) => Promise<void>;
  clearError: () => void;
  clearSuccess: () => void;
  reset: () => void;
}

const initialState = {
  currentDecision: null,
  isLoading: false,
  isVoting: false,
  error: null,
  isNetworkError: false,
  isRateLimited: false,
  rateLimitSeconds: 0,
  rateLimitMessage: '',
  showSuccessFeedback: false,
  lastVoteResponse: null,
  hasCheckedForDecisions: false,
};

export const useVotingStore = create<VotingState>((set, get) => ({
  ...initialState,

  fetchNextDecision: async () => {
    const state = get();
    
    console.log('[VotingStore] fetchNextDecision called', {
      isLoading: state.isLoading,
      isVoting: state.isVoting,
      hasDecision: !!state.currentDecision
    });
    
    // Don't fetch if already loading or voting
    if (state.isLoading || state.isVoting) {
      console.log('[VotingStore] Skipping fetch - already loading or voting');
      return;
    }
    
    console.log('[VotingStore] Starting decision fetch...');
    set({ 
      isLoading: true, 
      error: null, 
      isNetworkError: false,
      isRateLimited: false,
      showSuccessFeedback: false 
    });

    try {
      const votingDecision = await decisionsApi.getVotingDecision();
      
      if (votingDecision) {
        console.log('[VotingStore] Decision fetched successfully:', votingDecision.title);
        const decision = decisionsApi.convertToDecisionWithOptions(votingDecision);
        set({ 
          currentDecision: decision,
          hasCheckedForDecisions: true,
          isLoading: false 
        });
      } else {
        // No decisions available
        console.log('[VotingStore] No decisions available');
        set({ 
          currentDecision: null,
          hasCheckedForDecisions: true,
          isLoading: false 
        });
      }
    } catch (error: any) {
      console.error('[VotingStore] Failed to fetch decision:', error);
      
      let errorMessage = 'Failed to load decision. Please try again.';
      let isNetworkError = false;
      
      if (error instanceof NetworkError) {
        errorMessage = error.message;
        isNetworkError = true;
      } else if (error instanceof ApiError) {
        errorMessage = error.message;
      }
      
      console.log('[VotingStore] Setting error state:', errorMessage);
      set({ 
        error: errorMessage,
        isNetworkError,
        isLoading: false,
        hasCheckedForDecisions: true
      });
    }
  },

  submitVote: async (optionId: string) => {
    const state = get();
    
    if (!state.currentDecision || state.isVoting) return;
    
    set({ 
      isVoting: true, 
      error: null, 
      isRateLimited: false,
      showSuccessFeedback: false 
    });

    try {
      const response = await votesApi.submitVote({
        decision_id: state.currentDecision.id,
        option_id: optionId,
      });

      // Show success feedback
      set({ 
        isVoting: false,
        showSuccessFeedback: true,
        lastVoteResponse: response,
      });

      // Auto-fetch next decision after a brief delay
      setTimeout(() => {
        get().fetchNextDecision();
      }, 1500);

    } catch (error: any) {
      console.error('Failed to submit vote:', error);
      
      if (error instanceof RateLimitError) {
        set({
          isVoting: false,
          isRateLimited: true,
          rateLimitSeconds: error.retryAfterSeconds,
          rateLimitMessage: error.message,
          error: error.message,
        });
      } else {
        let errorMessage = 'Failed to submit vote. Please try again.';
        let isNetworkError = false;
        
        if (error instanceof NetworkError) {
          errorMessage = error.message;
          isNetworkError = true;
        } else if (error instanceof ApiError) {
          errorMessage = error.message;
        }
        
        set({ 
          isVoting: false,
          error: errorMessage,
          isNetworkError
        });
      }
    }
  },

  skipDecision: async (reason?: string) => {
    const state = get();
    
    if (!state.currentDecision || state.isVoting) return;
    
    set({ 
      isVoting: true, 
      error: null, 
      isRateLimited: false,
      showSuccessFeedback: false 
    });

    try {
      const response = await votesApi.skipDecision({
        decision_id: state.currentDecision.id,
        reason: reason as any,
      });

      // Show success feedback (brief)
      set({ 
        isVoting: false,
        showSuccessFeedback: true,
        lastVoteResponse: response,
      });

      // Auto-fetch next decision after a brief delay
      setTimeout(() => {
        get().fetchNextDecision();
      }, 800); // Shorter delay for skips

    } catch (error: any) {
      console.error('Failed to skip decision:', error);
      
      if (error instanceof RateLimitError) {
        set({
          isVoting: false,
          isRateLimited: true,
          rateLimitSeconds: error.retryAfterSeconds,
          rateLimitMessage: error.message,
          error: error.message,
        });
      } else {
        let errorMessage = 'Failed to skip decision. Please try again.';
        let isNetworkError = false;
        
        if (error instanceof NetworkError) {
          errorMessage = error.message;
          isNetworkError = true;
        } else if (error instanceof ApiError) {
          errorMessage = error.message;
        }
        
        set({ 
          isVoting: false,
          error: errorMessage,
          isNetworkError
        });
      }
    }
  },

  clearError: () => {
    set({ 
      error: null, 
      isNetworkError: false,
      isRateLimited: false,
      rateLimitSeconds: 0,
      rateLimitMessage: ''
    });
  },

  clearSuccess: () => {
    set({ 
      showSuccessFeedback: false,
      lastVoteResponse: null
    });
  },

  reset: () => {
    set(initialState);
  },
}));