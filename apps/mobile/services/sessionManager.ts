import { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { SecureStorage } from './secureStorage';
import { useAuthStore } from '../store/authStore';

export class SessionManager {
  private static refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private static readonly REFRESH_BUFFER_TIME = 5 * 60 * 1000; // 5 minutes before expiry

  /**
   * Initialize session management
   */
  static async initialize(): Promise<Session | null> {
    try {
      // First, try to get session from Supabase (in-memory)
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      
      if (currentSession) {
        this.scheduleTokenRefresh(currentSession);
        return currentSession;
      }

      // If no current session, try to restore from secure storage
      const storedSession = await SecureStorage.getSession();
      if (storedSession) {
        try {
          // Attempt to restore the session
          const { data, error } = await supabase.auth.setSession({
            access_token: storedSession.access_token,
            refresh_token: storedSession.refresh_token,
          });

          if (error) throw error;
          
          if (data.session) {
            this.scheduleTokenRefresh(data.session);
            return data.session;
          }
        } catch (error) {
          console.error('Failed to restore session:', error);
          // Clear corrupted session data
          await this.clearSession();
        }
      }

      return null;
    } catch (error) {
      console.error('Error initializing session:', error);
      await this.clearSession();
      return null;
    }
  }

  /**
   * Save session to secure storage
   */
  static async saveSession(session: Session): Promise<void> {
    try {
      console.log('[SessionManager] Saving session with expiry:', session.expires_at);
      await SecureStorage.storeSession(session);
      await SecureStorage.storeUser(session.user);
      this.scheduleTokenRefresh(session);
      
      // Verify session was saved correctly to Supabase
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      console.log('[SessionManager] Supabase session after save:', {
        hasSession: !!currentSession,
        expiresAt: currentSession?.expires_at
      });
    } catch (error) {
      console.error('Error saving session:', error);
    }
  }

  /**
   * Schedule automatic token refresh
   */
  private static scheduleTokenRefresh(session: Session): void {
    // Clear existing timer
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    const expiresAt = session.expires_at ? session.expires_at * 1000 : Date.now() + (60 * 60 * 1000);
    const refreshAt = expiresAt - this.REFRESH_BUFFER_TIME;
    const timeUntilRefresh = refreshAt - Date.now();

    if (timeUntilRefresh > 0) {
      this.refreshTimer = setTimeout(async () => {
        try {
          await this.refreshSession();
        } catch (error) {
          console.error('Automatic token refresh failed:', error);
        }
      }, timeUntilRefresh);
    }
  }

  /**
   * Manually refresh the session
   */
  static async refreshSession(): Promise<Session | null> {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      
      if (error) throw error;
      
      if (data.session) {
        await this.saveSession(data.session);
        return data.session;
      }
      
      return null;
    } catch (error) {
      console.error('Session refresh failed:', error);
      // If refresh fails, clear session and require re-login
      await this.clearSession();
      useAuthStore.getState().reset();
      throw error;
    }
  }

  /**
   * Check if session is valid and not expired
   */
  static isSessionValid(session: Session | null): boolean {
    if (!session) return false;
    
    const expiresAt = session.expires_at ? session.expires_at * 1000 : 0;
    const now = Date.now();
    
    // Consider session invalid if it expires within the next minute
    return expiresAt > (now + 60 * 1000);
  }

  /**
   * Clear session and cleanup
   */
  static async clearSession(): Promise<void> {
    try {
      // Clear timer
      if (this.refreshTimer) {
        clearTimeout(this.refreshTimer);
        this.refreshTimer = null;
      }

      // Clear stored data
      await SecureStorage.clearSession();
      
      // Sign out from Supabase
      await supabase.auth.signOut();
      
      // Reset auth store
      useAuthStore.getState().reset();
    } catch (error) {
      console.error('Error clearing session:', error);
    }
  }

  /**
   * Handle session expiry
   */
  static async handleSessionExpiry(): Promise<void> {
    console.log('Session expired, clearing data...');
    await this.clearSession();
  }
}