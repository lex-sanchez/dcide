import { Database } from './database';

// Type aliases for easier use
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Decision = Database['public']['Tables']['decisions']['Row'];
export type Option = Database['public']['Tables']['options']['Row'];
export type Vote = Database['public']['Tables']['votes']['Row'];
export type Skip = Database['public']['Tables']['skips']['Row'];
export type Thank = Database['public']['Tables']['thanks']['Row'];
export type PushToken = Database['public']['Tables']['push_tokens']['Row'];

// Insert types
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type DecisionInsert = Database['public']['Tables']['decisions']['Insert'];
export type OptionInsert = Database['public']['Tables']['options']['Insert'];
export type VoteInsert = Database['public']['Tables']['votes']['Insert'];
export type SkipInsert = Database['public']['Tables']['skips']['Insert'];
export type ThankInsert = Database['public']['Tables']['thanks']['Insert'];
export type PushTokenInsert = Database['public']['Tables']['push_tokens']['Insert'];

// Update types
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];
export type DecisionUpdate = Database['public']['Tables']['decisions']['Update'];
export type OptionUpdate = Database['public']['Tables']['options']['Update'];
export type PushTokenUpdate = Database['public']['Tables']['push_tokens']['Update'];

// Extended types with relations
export interface DecisionWithOptions extends Decision {
  options: Option[];
}

export interface DecisionWithResults extends DecisionWithOptions {
  userVote?: Vote;
  hasVoted: boolean;
  winningOption?: Option;
}

export interface ProfileStats extends Profile {
  totalDecisions: number;
  totalVotes: number;
  averageVotesPerDecision: number;
  decisionsWithVotes: number;
}

export interface OptionWithPercentage extends Option {
  percentage: number;
  isWinning: boolean;
}

export interface DecisionResults extends Decision {
  options: OptionWithPercentage[];
  totalVotes: number;
  thanksGiven: boolean;
}

// Enums
export enum DecisionDuration {
  TEN_MINUTES = 10,
  THIRTY_MINUTES = 30,
  ONE_HOUR = 60,
  THREE_HOURS = 180,
  SIX_HOURS = 360,
  TWELVE_HOURS = 720,
  TWENTY_FOUR_HOURS = 1440,
}

export enum VoteAction {
  VOTE = 'vote',
  SKIP = 'skip',
}

export enum NotificationType {
  FIRST_VOTE = 'first_vote',
  DECISION_CLOSED = 'decision_closed',
  THANK_YOU = 'thank_you',
  POINTS_EARNED = 'points_earned',
  STREAK_REMINDER = 'streak_reminder',
}

export enum Platform {
  IOS = 'ios',
  ANDROID = 'android',
}

export enum DecisionStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CLOSED = 'closed',
}

// Utility types
export type DecisionWithStatus = Decision & {
  status: DecisionStatus;
  timeRemaining?: number; // minutes remaining
  isExpired: boolean;
}