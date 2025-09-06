import { useState } from 'react';
import { decisionsApi } from '../services/decisionsApi';

interface UseDecisionActionsResult {
  closeDecision: (decisionId: string) => Promise<void>;
  thankVoters: (decisionId: string) => Promise<{ thankedCount: number; notificationsSent: number }>;
  deleteDecision: (decisionId: string) => Promise<void>;
  updateDecision: (decisionId: string, updates: { title?: string; description?: string }) => Promise<void>;
  isLoading: {
    close: boolean;
    thank: boolean;
    delete: boolean;
    update: boolean;
  };
  error: string | null;
}

export const useDecisionActions = (): UseDecisionActionsResult => {
  const [isLoading, setIsLoading] = useState({
    close: false,
    thank: false,
    delete: false,
    update: false,
  });
  const [error, setError] = useState<string | null>(null);

  const closeDecision = async (decisionId: string) => {
    setIsLoading(prev => ({ ...prev, close: true }));
    setError(null);

    try {
      await decisionsApi.closeDecision(decisionId);
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, close: false }));
    }
  };

  const thankVoters = async (decisionId: string) => {
    setIsLoading(prev => ({ ...prev, thank: true }));
    setError(null);

    try {
      const result = await decisionsApi.thankVoters(decisionId);
      return result;
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, thank: false }));
    }
  };

  const deleteDecision = async (decisionId: string) => {
    setIsLoading(prev => ({ ...prev, delete: true }));
    setError(null);

    try {
      await decisionsApi.deleteDecision(decisionId);
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, delete: false }));
    }
  };

  const updateDecision = async (
    decisionId: string, 
    updates: { title?: string; description?: string }
  ) => {
    setIsLoading(prev => ({ ...prev, update: true }));
    setError(null);

    try {
      await decisionsApi.updateDecision(decisionId, updates);
    } catch (error: any) {
      setError(error.message);
      throw error;
    } finally {
      setIsLoading(prev => ({ ...prev, update: false }));
    }
  };

  return {
    closeDecision,
    thankVoters,
    deleteDecision,
    updateDecision,
    isLoading,
    error
  };
};