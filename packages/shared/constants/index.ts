// App Constants
export const APP_NAME = 'Dcide';
export const APP_VERSION = '1.0.0';

// Limits and Constraints
export const LIMITS = {
  DECISION_TITLE_MIN: 1,
  DECISION_TITLE_MAX: 100,
  DECISION_DESCRIPTION_MAX: 500,
  OPTION_TEXT_MIN: 1,
  OPTION_TEXT_MAX: 50,
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 5,
  MAX_ACTIVE_DECISIONS_PER_USER: 10,
  USERNAME_MIN: 3,
  USERNAME_MAX: 20,
  
  // Rate Limiting
  VOTES_PER_MINUTE_LIMIT: 10,
  COOLDOWN_DURATION_SECONDS: 15,
  MAX_REQUESTS_PER_MINUTE: 100,
  
  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;

// Time Durations (in minutes)
export const DURATION_OPTIONS = [
  { label: '10 minutes', value: 10, shortLabel: '10m' },
  { label: '30 minutes', value: 30, shortLabel: '30m' },
  { label: '1 hour', value: 60, shortLabel: '1h' },
  { label: '3 hours', value: 180, shortLabel: '3h' },
  { label: '6 hours', value: 360, shortLabel: '6h' },
  { label: '12 hours', value: 720, shortLabel: '12h' },
  { label: '24 hours', value: 1440, shortLabel: '24h' },
] as const;

// Points System
export const POINTS = {
  VOTE_WITH_MAJORITY: 1,
  VOTE_WITH_MINORITY: 0,
  SKIP_PENALTY: 0,
  DAILY_STREAK_BONUS: 0, // Future feature
} as const;

// Streak System
export const STREAKS = {
  RESET_HOUR: 0, // Midnight UTC
  REMINDER_HOUR: 20, // 8 PM local time
  MAX_STREAK_DAYS: 365,
} as const;

// UI Constants
export const UI = {
  ANIMATION_DURATION: 300,
  SWIPE_THRESHOLD: 100,
  CARD_SNAP_THRESHOLD: 0.5,
  TOAST_DURATION: 3000,
  LOADING_DEBOUNCE: 300,
} as const;

// Colors (can be used for theming)
export const COLORS = {
  PRIMARY: '#007AFF',
  SECONDARY: '#5856D6',
  SUCCESS: '#34C759',
  WARNING: '#FF9500',
  ERROR: '#FF3B30',
  GRAY: '#8E8E93',
  LIGHT_GRAY: '#F2F2F7',
  DARK_GRAY: '#1C1C1E',
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  // Network and Server
  NETWORK_ERROR: 'Network error. Please check your connection.',
  SERVER_ERROR: 'Server error. Please try again later.',
  TIMEOUT_ERROR: 'Request timeout. Please try again.',
  
  // Authentication
  AUTH_REQUIRED: 'Authentication required.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  USERNAME_TAKEN: 'Username is already taken.',
  WEAK_PASSWORD: 'Password must be at least 8 characters long.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  SESSION_EXPIRED: 'Your session has expired. Please log in again.',
  
  // Decisions
  DECISION_NOT_FOUND: 'Decision not found.',
  DECISION_EXPIRED: 'This decision has already expired.',
  DECISION_CLOSED: 'This decision has been closed.',
  TITLE_TOO_LONG: `Decision title must be ${LIMITS.DECISION_TITLE_MAX} characters or less.`,
  TITLE_REQUIRED: 'Decision title is required.',
  DESCRIPTION_TOO_LONG: `Description must be ${LIMITS.DECISION_DESCRIPTION_MAX} characters or less.`,
  NOT_ENOUGH_OPTIONS: `You must provide at least ${LIMITS.MIN_OPTIONS} options.`,
  TOO_MANY_OPTIONS: `You can provide at most ${LIMITS.MAX_OPTIONS} options.`,
  OPTION_TOO_LONG: `Each option must be ${LIMITS.OPTION_TEXT_MAX} characters or less.`,
  OPTION_REQUIRED: 'Option text is required.',
  MAX_ACTIVE_DECISIONS: `You can have at most ${LIMITS.MAX_ACTIVE_DECISIONS_PER_USER} active decisions.`,
  
  // Voting
  ALREADY_VOTED: 'You have already voted on this decision.',
  CANNOT_VOTE_OWN: 'You cannot vote on your own decision.',
  VOTE_NOT_FOUND: 'Vote not found.',
  OPTION_NOT_FOUND: 'Option not found.',
  
  // Rate Limiting
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please slow down.',
  COOLDOWN_ACTIVE: 'Please wait before making another action.',
  
  // Profile
  INVALID_USERNAME: 'Username must be 3-20 characters and contain only letters, numbers, and underscores.',
  PROFILE_NOT_FOUND: 'User profile not found.',
  
  // General Validation
  INVALID_INPUT: 'Invalid input. Please check your data.',
  REQUIRED_FIELD: 'This field is required.',
  INVALID_FORMAT: 'Invalid format.',
  
  // Permissions
  UNAUTHORIZED: 'You are not authorized to perform this action.',
  FORBIDDEN: 'Access denied.',
  
  // Notifications
  PUSH_TOKEN_REQUIRED: 'Push token is required.',
  INVALID_PLATFORM: 'Invalid platform specified.',
} as const;

// Success Messages
export const SUCCESS_MESSAGES = {
  // Authentication
  LOGIN_SUCCESS: 'Successfully logged in!',
  LOGOUT_SUCCESS: 'Successfully logged out!',
  REGISTRATION_SUCCESS: 'Account created successfully!',
  PASSWORD_RESET_SENT: 'Password reset email sent!',
  
  // Decisions
  DECISION_CREATED: 'Decision created successfully!',
  DECISION_CLOSED: 'Decision closed successfully!',
  DECISION_DELETED: 'Decision deleted successfully!',
  
  // Voting
  VOTE_SUBMITTED: 'Vote submitted successfully!',
  DECISION_SKIPPED: 'Decision skipped.',
  
  // Profile
  PROFILE_UPDATED: 'Profile updated successfully!',
  
  // Notifications
  NOTIFICATIONS_ENABLED: 'Notifications enabled!',
  NOTIFICATIONS_DISABLED: 'Notifications disabled.',
  PREFERENCES_UPDATED: 'Notification preferences updated!',
  
  // Social
  VOTERS_THANKED: 'Thank you message sent to voters!',
} as const;

// API Endpoints (relative paths)
export const API_ENDPOINTS = {
  // Auth
  REGISTER: '/auth/register',
  LOGIN: '/auth/login',
  LOGOUT: '/auth/logout',
  REFRESH: '/auth/refresh',
  SOCIAL_AUTH: '/auth/social',
  RESET_PASSWORD: '/auth/reset-password',
  
  // Decisions
  GET_DECISION_FOR_VOTING: '/decisions/vote',
  CREATE_DECISION: '/decisions',
  GET_MY_DECISIONS: '/decisions/mine',
  GET_DECISION_RESULTS: '/decisions/:id/results',
  CLOSE_DECISION: '/decisions/:id/close',
  DELETE_DECISION: '/decisions/:id',
  
  // Votes
  SUBMIT_VOTE: '/votes',
  SKIP_DECISION: '/votes/skip',
  GET_VOTING_HISTORY: '/votes/history',
  
  // Users
  GET_PROFILE: '/users/profile',
  UPDATE_PROFILE: '/users/profile',
  GET_USER_STATS: '/users/stats',
  THANK_VOTERS: '/users/thanks/:id',
  
  // Notifications
  REGISTER_PUSH_TOKEN: '/notifications/token',
  REMOVE_PUSH_TOKEN: '/notifications/token',
  GET_NOTIFICATION_PREFS: '/notifications/preferences',
  UPDATE_NOTIFICATION_PREFS: '/notifications/preferences',
  
  // System
  HEALTH: '/health',
} as const;

// Local Storage Keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'dcide_auth_token',
  REFRESH_TOKEN: 'dcide_refresh_token',
  USER_PROFILE: 'dcide_user_profile',
  NOTIFICATION_PREFS: 'dcide_notification_prefs',
  ONBOARDING_COMPLETED: 'dcide_onboarding_completed',
  THEME_PREFERENCE: 'dcide_theme',
} as const;