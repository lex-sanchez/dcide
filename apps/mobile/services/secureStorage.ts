import * as SecureStore from 'expo-secure-store';

export class SecureStorage {
  private static readonly ACCESS_TOKEN_KEY = 'supabase_access_token';
  private static readonly REFRESH_TOKEN_KEY = 'supabase_refresh_token';
  private static readonly USER_KEY = 'supabase_user';
  private static readonly SESSION_KEY = 'supabase_session';

  /**
   * Store authentication tokens securely
   */
  static async storeTokens(accessToken: string, refreshToken: string): Promise<void> {
    try {
      await Promise.all([
        SecureStore.setItemAsync(this.ACCESS_TOKEN_KEY, accessToken),
        SecureStore.setItemAsync(this.REFRESH_TOKEN_KEY, refreshToken),
      ]);
    } catch (error) {
      console.error('Error storing tokens:', error);
      throw new Error('Failed to store authentication tokens');
    }
  }

  /**
   * Retrieve authentication tokens
   */
  static async getTokens(): Promise<{ accessToken: string; refreshToken: string } | null> {
    try {
      const [accessToken, refreshToken] = await Promise.all([
        SecureStore.getItemAsync(this.ACCESS_TOKEN_KEY),
        SecureStore.getItemAsync(this.REFRESH_TOKEN_KEY),
      ]);

      if (accessToken && refreshToken) {
        return { accessToken, refreshToken };
      }
      return null;
    } catch (error) {
      console.error('Error retrieving tokens:', error);
      return null;
    }
  }

  /**
   * Store complete session data
   */
  static async storeSession(session: any): Promise<void> {
    try {
      await SecureStore.setItemAsync(this.SESSION_KEY, JSON.stringify(session));
      
      if (session.access_token && session.refresh_token) {
        await this.storeTokens(session.access_token, session.refresh_token);
      }
    } catch (error) {
      console.error('Error storing session:', error);
      throw new Error('Failed to store session');
    }
  }

  /**
   * Retrieve complete session data
   */
  static async getSession(): Promise<any | null> {
    try {
      const sessionData = await SecureStore.getItemAsync(this.SESSION_KEY);
      return sessionData ? JSON.parse(sessionData) : null;
    } catch (error) {
      console.error('Error retrieving session:', error);
      // Try to recover from corrupted data
      await this.clearSession();
      return null;
    }
  }

  /**
   * Store user data
   */
  static async storeUser(user: any): Promise<void> {
    try {
      await SecureStore.setItemAsync(this.USER_KEY, JSON.stringify(user));
    } catch (error) {
      console.error('Error storing user:', error);
    }
  }

  /**
   * Retrieve user data
   */
  static async getUser(): Promise<any | null> {
    try {
      const userData = await SecureStore.getItemAsync(this.USER_KEY);
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error retrieving user:', error);
      return null;
    }
  }

  /**
   * Clear all stored authentication data
   */
  static async clearSession(): Promise<void> {
    try {
      await Promise.all([
        SecureStore.deleteItemAsync(this.ACCESS_TOKEN_KEY),
        SecureStore.deleteItemAsync(this.REFRESH_TOKEN_KEY),
        SecureStore.deleteItemAsync(this.USER_KEY),
        SecureStore.deleteItemAsync(this.SESSION_KEY),
      ]);
    } catch (error) {
      console.error('Error clearing session:', error);
    }
  }

  /**
   * Check if we have valid tokens
   */
  static async hasValidSession(): Promise<boolean> {
    const tokens = await this.getTokens();
    return tokens !== null;
  }
}