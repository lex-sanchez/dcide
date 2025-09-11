import { 
  Decision, 
  Option, 
  Profile, 
  Vote, 
  DecisionWithOptions,
  DecisionWithResults,
  DecisionResults,
  ProfileStats,
  NotificationType,
  Platform
} from './models';

// Base API Response
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// Auth Types
export interface RegisterRequest {
  email: string;
  password: string;
  username: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SocialAuthRequest {
  provider: 'google' | 'apple';
  token: string;
  username?: string; // Required for first-time users
}

export interface AuthResponse {
  user: Profile;
  session: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  };
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface ResetPasswordRequest {
  email: string;
}

// Decision Types
export interface CreateDecisionRequest {
  title: string;
  description?: string;
  options: string[]; // 2-5 options
  timeLimit: '10m' | '30m' | '1h' | '3h' | '6h' | '12h' | '24h';
}

export interface CreateDecisionResponse {
  success: boolean;
  data: {
    decision: Decision;
    options: Option[];
  };
}

export interface GetDecisionForVotingResponse {
  decision: DecisionWithOptions;
  hasVoted: boolean;
  canVote: boolean; // false if rate limited or other restrictions
}

// Specific response format for GET /api/decisions/vote endpoint
export interface VoteDecisionResponse {
  id: string;
  title: string;
  description: string | null;
  expires_at: string;
  time_remaining_minutes: number;
  options: Array<{
    id: string;
    text: string;
    display_order: number;
  }>;
}

export interface GetMyDecisionsResponse {
  success: boolean;
  data: {
    decisions: MyDecisionItem[];
    pagination: {
      total: number;
      limit: number;
      offset: number;
      hasMore: boolean;
    };
  };
}

export interface MyDecisionItem {
  id: string;
  title: string;
  description: string | null;
  expires_at: string;
  is_active: boolean;
  total_votes: number;
  created_at: string;
  closed_at: string | null;
  options: MyDecisionOption[];
  winning_option_id: string | null;
  time_remaining: number;
}

export interface MyDecisionOption {
  id: string;
  text: string;
  vote_count: number;
  percentage: number;
  display_order: number;
}

export interface GetDecisionResultsResponse {
  results: DecisionResults;
}

export interface GetDecisionDetailsResponse {
  success: boolean;
  data: DecisionDetails;
}

export interface DecisionDetails {
  id: string;
  title: string;
  description: string | null;
  created_by: string;
  expires_at: string;
  created_at: string;
  closed_at: string | null;
  is_active: boolean;
  is_owner: boolean;
  total_votes: number | null;
  options: OptionDetail[];
  winning_option_id: string | null;
  user_vote: {
    option_id: string;
    voted_at: string;
  } | null;
  can_view_results: boolean;
  time_remaining: number;
}

export interface OptionDetail {
  id: string;
  text: string;
  vote_count?: number;
  percentage?: number;
  display_order: number;
  created_at: string;
}

export interface CloseDecisionRequest {
  decisionId: string;
}

// Vote Types
export interface SubmitVoteRequest {
  decisionId: string;
  optionId: string;
}

export interface SubmitVoteResponse {
  vote: Vote;
  pointsEarned: number;
  newStreak: number;
  streakBroken: boolean;
}

// Vote submission types for Task 002 implementation
export interface VoteSubmissionRequest {
  decision_id: string;
  option_id: string;
}

export interface VoteSubmissionResponse {
  success: true;
  vote_id: string;
  updated_counts: {
    option_vote_count: number;
    decision_total_votes: number;
  };
  user_stats: {
    points_earned: number;
    current_streak: number;
  };
  milestone_info: {
    creator_points_awarded: number | null;
    message: string | null;
  } | undefined;
}

export interface SkipDecisionRequest {
  decision_id: string;
  reason?: 'not_interested' | 'inappropriate' | 'unclear' | 'other';
}

export interface SkipDecisionResponse {
  success: true;
  skipped_decision_id: string;
  remaining_votes_today: number;
}

export interface GetVotingHistoryResponse {
  votes: Array<{
    vote: Vote;
    decision: Decision;
    selectedOption: Option;
    pointsEarned: number;
  }>;
}

// User Types
export interface UpdateProfileRequest {
  username?: string;
}

export interface GetUserStatsResponse {
  profile: Profile;
  stats: {
    totalDecisions: number;
    totalVotes: number;
    decisionsWithVotes: number;
    averageVotesPerDecision: number;
    currentStreak: number;
    longestStreak: number;
    totalPoints: number;
    rank?: number; // Future feature
  };
}

export interface ThankVotersRequest {
  decisionId: string;
}

export interface ThankVotersResponse {
  thankedCount: number;
  notificationsSent: number;
}

// Notification Types
export interface RegisterPushTokenRequest {
  token: string;
  platform: Platform;
}

export interface NotificationPreferences {
  firstVote: boolean;
  decisionClosed: boolean;
  thankYou: boolean;
  pointsEarned: boolean;
  streakReminder: boolean;
}

export interface UpdateNotificationPreferencesRequest {
  preferences: Partial<NotificationPreferences>;
}

export interface NotificationPayload {
  type: NotificationType;
  title: string;
  body: string;
  data?: {
    decisionId?: string;
    points?: number;
    streak?: number;
  };
}

// Health and System Types
export interface HealthCheckResponse {
  status: 'ok' | 'error';
  timestamp: string;
  environment?: string;
  version?: string;
}

// Error Types
export interface ApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
}

export interface IValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ApiValidationErrorResponse extends ApiResponse {
  success: false;
  error: string;
  validationErrors?: IValidationError[];
}

// Rate Limiting Types
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  resetTime: string;
  retryAfter?: number;
}

export interface RateLimitErrorResponse {
  error: 'RATE_LIMIT_EXCEEDED';
  message: string;
  retry_after_seconds: number;
  limits: {
    per_minute: {
      limit: number;
      remaining: number;
      reset_at: number;
    };
    per_hour: {
      limit: number;
      remaining: number;
      reset_at: number;
    };
  };
}

export interface RateLimitHeaders {
  'X-RateLimit-Limit-Minute': string;
  'X-RateLimit-Remaining-Minute': string;
  'X-RateLimit-Reset-Minute': string;
  'X-RateLimit-Limit-Hour': string;
  'X-RateLimit-Remaining-Hour': string;
  'X-RateLimit-Reset-Hour': string;
}