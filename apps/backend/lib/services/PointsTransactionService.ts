import { supabase } from '../supabase-admin';

export enum TransactionCategory {
  VOTING = 'voting',
  CREATING = 'creating',
  SOCIAL = 'social',
  STREAK = 'streak',
  MILESTONE = 'milestone',
  ADMIN = 'admin',
  SYSTEM = 'system'
}

export enum TransactionType {
  AWARD = 'award',
  DEDUCT = 'deduct',
  ADJUSTMENT = 'adjustment',
  REVERSAL = 'reversal'
}

export interface LogTransactionParams {
  userId: string;
  points: number;
  reason: string;
  referenceId?: string;
  referenceType?: string;
  transactionType?: TransactionType;
  category: TransactionCategory;
  metadata?: Record<string, any>;
  userAgent?: string;
  ipAddress?: string;
  batchId?: string;
  adminUserId?: string;
  adminNote?: string;
}

export interface TransactionHistoryOptions {
  limit?: number;
  offset?: number;
  category?: TransactionCategory;
  transactionType?: TransactionType;
  startDate?: Date;
  endDate?: Date;
}

export interface TransactionHistoryResponse {
  transactions: any[];
  total: number;
  hasMore: boolean;
}

export interface TransactionSummary {
  byCategory: Record<TransactionCategory, {
    count: number;
    totalPoints: number;
    avgPoints: number;
  }>;
  byType: Record<TransactionType, {
    count: number;
    totalPoints: number;
  }>;
  totalTransactions: number;
  totalPoints: number;
}

export interface EnrichedTransaction {
  id: string;
  user_id: string;
  points: number;
  reason: string;
  reference_id?: string;
  reference_type?: string;
  transaction_type: TransactionType;
  category: TransactionCategory;
  metadata?: Record<string, any>;
  created_at: string;
  context?: Record<string, any>;
}

export class PointsTransactionService {
  /**
   * Log a points transaction with comprehensive metadata
   */
  async logTransaction(params: LogTransactionParams): Promise<any> {
    const transaction = await supabase
      .from('points_transactions')
      .insert({
        user_id: params.userId,
        points: params.points,
        reason: params.reason,
        reference_id: params.referenceId,
        reference_type: params.referenceType,
        transaction_type: params.transactionType || TransactionType.AWARD,
        category: params.category,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null,
        user_agent: params.userAgent,
        ip_address: params.ipAddress,
        batch_id: params.batchId,
        admin_user_id: params.adminUserId,
        admin_note: params.adminNote
      })
      .select()
      .single();

    if (transaction.error) {
      throw new Error(`Failed to log transaction: ${transaction.error.message}`);
    }

    return transaction.data;
  }

  /**
   * Get user transaction history with filtering and pagination
   */
  async getUserTransactionHistory(
    userId: string,
    options: TransactionHistoryOptions = {}
  ): Promise<TransactionHistoryResponse> {
    const {
      limit = 20,
      offset = 0,
      category,
      transactionType,
      startDate,
      endDate
    } = options;

    let query = supabase
      .from('points_transactions')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .eq('is_reversed', false);

    if (category) {
      query = query.eq('category', category);
    }

    if (transactionType) {
      query = query.eq('transaction_type', transactionType);
    }

    if (startDate) {
      query = query.gte('created_at', startDate.toISOString());
    }

    if (endDate) {
      query = query.lte('created_at', endDate.toISOString());
    }

    const { data: transactions, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch transaction history: ${error.message}`);
    }

    return {
      transactions: transactions || [],
      total: count || 0,
      hasMore: (offset + limit) < (count || 0)
    };
  }

  /**
   * Get transaction summary for a user within a time period
   */
  async getTransactionSummary(
    userId: string,
    period: 'day' | 'week' | 'month' | 'year' = 'month'
  ): Promise<TransactionSummary> {
    const startDate = this.getStartDateForPeriod(period);

    const { data, error } = await supabase
      .from('points_transactions')
      .select('category, transaction_type, points')
      .eq('user_id', userId)
      .eq('is_reversed', false)
      .gte('created_at', startDate.toISOString());

    if (error) {
      throw new Error(`Failed to fetch transaction summary: ${error.message}`);
    }

    return this.formatTransactionSummary(data || []);
  }

  /**
   * Get transaction by ID with user verification
   */
  async getTransactionById(transactionId: string, userId: string): Promise<any | null> {
    const { data, error } = await supabase
      .from('points_transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', userId)
      .single();

    if (error) {
      return null;
    }

    return data;
  }

  /**
   * Enrich transaction with contextual information
   */
  async enrichTransaction(transaction: any): Promise<EnrichedTransaction> {
    const enriched: EnrichedTransaction = { ...transaction };

    if (!transaction.reference_type || !transaction.reference_id) {
      return enriched;
    }

    try {
      switch (transaction.reference_type) {
        case 'vote':
          const voteContext = await this.getVoteContext(transaction.reference_id);
          enriched.context = voteContext;
          break;

        case 'decision':
          const decisionContext = await this.getDecisionContext(transaction.reference_id);
          enriched.context = decisionContext;
          break;

        case 'thanks':
          const thanksContext = await this.getThanksContext(transaction.reference_id);
          enriched.context = thanksContext;
          break;
      }
    } catch (error) {
      console.error('Error enriching transaction:', error);
      // Don't fail the request if enrichment fails
    }

    return enriched;
  }

  /**
   * Get admin transaction overview for monitoring
   */
  async getAdminOverview(options: {
    period: string;
    suspiciousOnly?: boolean;
    largeAmountsOnly?: boolean;
  }): Promise<any> {
    const startDate = this.getStartDateForPeriod(options.period as any);
    let query = supabase
      .from('points_transactions')
      .select(`
        *,
        profiles:user_id (username, email)
      `)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });

    if (options.largeAmountsOnly) {
      query = query.or('points.gt.10,points.lt.-5');
    }

    const { data, error } = await query.limit(100);

    if (error) {
      throw new Error(`Failed to fetch admin overview: ${error.message}`);
    }

    return {
      transactions: data || [],
      summary: await this.getOverallSummary(options.period)
    };
  }

  /**
   * Reverse a transaction (admin only)
   */
  async reverseTransaction(
    transactionId: string,
    adminUserId: string,
    reason: string
  ): Promise<any> {
    // Get original transaction
    const { data: originalTransaction, error: fetchError } = await supabase
      .from('points_transactions')
      .select('*')
      .eq('id', transactionId)
      .single();

    if (fetchError || !originalTransaction) {
      throw new Error('Transaction not found');
    }

    if (originalTransaction.is_reversed) {
      throw new Error('Transaction already reversed');
    }

    // Create reversal transaction
    const reversalTransaction = await this.logTransaction({
      userId: originalTransaction.user_id,
      points: -originalTransaction.points,
      reason: `Reversal: ${reason}`,
      referenceId: originalTransaction.reference_id,
      referenceType: originalTransaction.reference_type,
      transactionType: TransactionType.REVERSAL,
      category: originalTransaction.category,
      adminUserId,
      adminNote: reason,
      metadata: {
        originalTransactionId: transactionId,
        reversalReason: reason
      }
    });

    // Mark original as reversed
    const { error: updateError } = await supabase
      .from('points_transactions')
      .update({
        is_reversed: true,
        reversed_by: reversalTransaction.id
      })
      .eq('id', transactionId);

    if (updateError) {
      throw new Error(`Failed to mark transaction as reversed: ${updateError.message}`);
    }

    // Get current user points and subtract the original transaction amount
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('points')
      .eq('id', originalTransaction.user_id)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    const newPoints = profile.points - originalTransaction.points;
    
    // Update user points
    const { error: pointsError } = await supabase
      .from('profiles')
      .update({
        points: newPoints,
        updated_at: new Date().toISOString()
      })
      .eq('id', originalTransaction.user_id);

    if (pointsError) {
      console.error('Failed to update user points after reversal:', pointsError);
    }

    return reversalTransaction;
  }

  /**
   * Get weekly point statistics for a user
   */
  async getWeeklyStats(userId: string): Promise<any> {
    const { data, error } = await supabase
      .rpc('get_daily_points_stats', {
        p_user_id: userId,
        p_date: new Date().toISOString().split('T')[0]
      });

    if (error) {
      console.error('Error fetching weekly stats:', error);
      return null;
    }

    return data;
  }

  /**
   * Get user leaderboard position
   */
  async getUserLeaderboardPosition(userId: string, period: string = 'all_time'): Promise<any> {
    const { data, error } = await supabase
      .rpc('get_user_leaderboard_position', {
        p_user_id: userId,
        p_period: period
      });

    if (error) {
      console.error('Error fetching leaderboard position:', error);
      return null;
    }

    return data?.[0] || null;
  }

  // Private helper methods
  private getStartDateForPeriod(period: 'day' | 'week' | 'month' | 'year'): Date {
    const now = new Date();
    switch (period) {
      case 'day':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case 'week':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case 'month':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      case 'year':
        return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      default:
        return new Date(0);
    }
  }

  private formatTransactionSummary(transactions: any[]): TransactionSummary {
    const byCategory: Record<TransactionCategory, { count: number; totalPoints: number; avgPoints: number }> = 
      {} as any;
    const byType: Record<TransactionType, { count: number; totalPoints: number }> = {} as any;

    // Initialize category stats
    Object.values(TransactionCategory).forEach(category => {
      byCategory[category] = { count: 0, totalPoints: 0, avgPoints: 0 };
    });

    // Initialize type stats
    Object.values(TransactionType).forEach(type => {
      byType[type] = { count: 0, totalPoints: 0 };
    });

    let totalTransactions = 0;
    let totalPoints = 0;

    transactions.forEach(transaction => {
      const category = transaction.category as TransactionCategory;
      const type = transaction.transaction_type as TransactionType;
      const points = transaction.points;

      byCategory[category].count++;
      byCategory[category].totalPoints += points;

      byType[type].count++;
      byType[type].totalPoints += points;

      totalTransactions++;
      totalPoints += points;
    });

    // Calculate averages
    Object.values(TransactionCategory).forEach(category => {
      const stats = byCategory[category];
      stats.avgPoints = stats.count > 0 ? stats.totalPoints / stats.count : 0;
    });

    return {
      byCategory,
      byType,
      totalTransactions,
      totalPoints
    };
  }

  private async getVoteContext(voteId: string): Promise<any> {
    const { data, error } = await supabase
      .from('votes')
      .select(`
        *,
        decisions (title, id),
        decision_options (text)
      `)
      .eq('id', voteId)
      .single();

    if (error || !data) return null;

    return {
      decision_title: data.decisions?.title,
      option_text: data.decision_options?.text,
      vote_date: data.created_at
    };
  }

  private async getDecisionContext(decisionId: string): Promise<any> {
    const { data, error } = await supabase
      .from('decisions')
      .select('title, total_votes, created_at')
      .eq('id', decisionId)
      .single();

    if (error || !data) return null;

    return {
      decision_title: data.title,
      total_votes: data.total_votes,
      created_at: data.created_at
    };
  }

  private async getThanksContext(thanksId: string): Promise<any> {
    const { data, error } = await supabase
      .from('thanks')
      .select(`
        *,
        decisions (title),
        profiles!thanks_from_user_id_fkey (username)
      `)
      .eq('id', thanksId)
      .single();

    if (error || !data) return null;

    return {
      decision_title: data.decisions?.title,
      from_user: data.profiles?.username,
      thanked_at: data.created_at
    };
  }

  private async getOverallSummary(period: string): Promise<any> {
    const startDate = this.getStartDateForPeriod(period as any);

    const { data, error } = await supabase
      .from('points_transactions')
      .select('transaction_type, category, points')
      .gte('created_at', startDate.toISOString())
      .eq('is_reversed', false);

    if (error) return null;

    return this.formatTransactionSummary(data || []);
  }
}

// Export singleton instance
export const pointsTransactionService = new PointsTransactionService();