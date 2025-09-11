export type PointReferenceType = 'vote' | 'decision' | 'streak' | 'thanks' | 'milestone';

export type DecisionEventType = 'created' | 'first_vote' | 'votes_10' | 'votes_50';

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

export interface PointsTransaction {
  id: string;
  user_id: string;
  points: number;
  reason: string;
  reference_id?: string;
  reference_type?: PointReferenceType;
  event_type?: DecisionEventType;
  transaction_type: TransactionType;
  category: TransactionCategory;
  metadata?: Record<string, any>;
  user_agent?: string;
  ip_address?: string;
  reversed_by?: string;
  is_reversed: boolean;
  batch_id?: string;
  admin_user_id?: string;
  admin_note?: string;
  created_at: string;
}

export interface EnrichedTransaction extends PointsTransaction {
  context?: {
    decision_title?: string;
    option_text?: string;
    vote_date?: string;
    total_votes?: number;
    from_user?: string;
    thanked_at?: string;
  };
}

export interface PointsAwardResult {
  success: boolean;
  points_awarded: number;
  new_total_points: number;
  transaction_id: string;
  message?: string;
}

export interface PointsHistory {
  transactions: PointsTransaction[];
  total_earned: number;
  current_balance: number;
}

export interface TransactionHistoryResponse {
  transactions: EnrichedTransaction[];
  total_count: number;
  has_more: boolean;
  summary?: TransactionSummary;
}

export interface TransactionSummary {
  by_category: Record<TransactionCategory, {
    count: number;
    total_points: number;
    avg_points: number;
  }>;
  by_type: Record<TransactionType, {
    count: number;
    total_points: number;
  }>;
  total_transactions: number;
  total_points: number;
}

export interface UserPointsResponse {
  current_points: number;
  recent_transactions: PointsTransaction[];
  total_earned_today: number;
  total_earned_this_week: number;
}

export interface AwardPointsRequest {
  user_id: string;
  points: number;
  reason: string;
  reference_id?: string;
  reference_type?: PointReferenceType;
}

export interface AwardPointsResponse {
  success: boolean;
  new_balance: number;
  transaction_id: string;
}

export interface AdminAdjustPointsRequest {
  user_id: string;
  points: number;
  reason: string;
  admin_note?: string;
}

export interface LeaderboardEntry {
  user_id: string;
  username: string;
  points: number;
  rank: number;
}

export interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
  user_rank?: number;
  user_points?: number;
}

export interface StreakInfo {
  current_streak: number;
  longest_streak: number;
  last_vote_date: string | null;
  streak_bonus_earned: boolean;
}

export interface PointsCalculation {
  base_points: number;
  bonus_points: number;
  total_points: number;
  reason: string;
}

export interface IPointsService {
  // Core point calculation
  calculateVotePoints(userId: string, isStreakBonus?: boolean): Promise<PointsCalculation>;
  calculateDecisionPoints(decisionId: string, eventType: DecisionEventType): Promise<PointsCalculation>;
  calculateStreakBonus(currentStreak: number): number;
  
  // Point awarding
  awardPoints(userId: string, points: number, reason: string, referenceId?: string, referenceType?: PointReferenceType, eventType?: DecisionEventType): Promise<PointsAwardResult>;
  awardVotePoints(userId: string, voteId: string, decisionId: string): Promise<PointsAwardResult>;
  awardDecisionPoints(userId: string, decisionId: string, eventType: DecisionEventType): Promise<PointsAwardResult>;
  awardThanksPoints(userId: string, decisionId: string, fromUserId: string): Promise<PointsAwardResult>;
  
  // Validation
  validatePointsAward(userId: string, points: number): Promise<boolean>;
  checkDuplicateAward(userId: string, referenceId: string, referenceType: PointReferenceType, eventType?: DecisionEventType): Promise<boolean>;
  
  // Utilities
  getUserCurrentPoints(userId: string): Promise<number>;
  getPointsHistory(userId: string, limit?: number): Promise<PointsHistory>;
  getStreakInfo(userId: string): Promise<StreakInfo>;
  
  // Milestone checking
  checkDecisionMilestone(decisionId: string): Promise<DecisionEventType | null>;
}

// Point values configuration
export const POINTS_CONFIG = {
  // Voting actions
  VOTE_CAST: 1,
  VOTE_STREAK_DAILY_MAX: 7,
  VOTE_ON_POPULAR_DECISION: 2, // Decision with 10+ votes
  FIRST_VOTER_BONUS: 1,
  
  // Decision creation actions
  CREATE_DECISION: 2,
  DECISION_FIRST_VOTE: 3,
  DECISION_VOTES_10: 5,
  DECISION_VOTES_50: 10,
  
  // Social actions
  RECEIVE_THANKS: 5,
  
  // Streak bonuses
  DAILY_STREAK: 1,
  WEEKLY_STREAK_BONUS: 5,  // 7 days
  MONTHLY_STREAK_BONUS: 25, // 30 days
} as const;

// Milestone thresholds
export const MILESTONE_THRESHOLDS = {
  FIRST_VOTE: 1,
  VOTES_10: 10,
  VOTES_50: 50,
} as const;