import { supabase } from './supabase';
import { ProfileService } from './profile';
import { Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { ERROR_MESSAGES } from '@dcide/shared';

// For social auth redirect
WebBrowser.maybeCompleteAuthSession();

interface AuthError {
  message: string;
  code?: string;
}

export class AuthService {
  /**
   * Register a new user with email and password
   */
  static async signUp(email: string, password: string, username: string) {
    try {
      // Check if username is available
      const isAvailable = await ProfileService.isUsernameAvailable(username);
      if (!isAvailable) {
        throw new Error(ERROR_MESSAGES.USERNAME_TAKEN);
      }

      // Create auth user
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
          },
        },
      });

      if (error) throw error;

      // Ensure profile is created (fallback in case trigger fails)
      if (data.user) {
        setTimeout(() => {
          this.ensureProfile(data.user!.id, username);
        }, 1000); // Small delay to let trigger run first
      }

      return { user: data.user, session: data.session };
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign in with email and password
   */
  static async signIn(email: string, password: string) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      return { user: data.user, session: data.session };
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign in with Google
   */
  static async signInWithGoogle() {
    try {
      const redirectUrl = makeRedirectUri({
        scheme: 'dcide',
        path: 'auth/callback',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;

      // Open browser for OAuth flow
      const res = await WebBrowser.openAuthSessionAsync(
        data?.url ?? '',
        redirectUrl
      );

      if (res.type === 'success') {
        const { url } = res;
        await this.handleOAuthCallback(url);
      }
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign in with Apple (iOS only)
   */
  static async signInWithApple(identityToken: string, fullName?: { givenName?: string | null; familyName?: string | null }) {
    try {
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: identityToken,
      });

      if (error) throw error;

      return { user: data.user, session: data.session };
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Handle OAuth callback
   */
  static async handleOAuthCallback(url: string) {
    const params = new URLSearchParams(url.split('#')[1]);
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');

    if (access_token && refresh_token) {
      const { data, error } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (error) throw error;
      return data;
    }
  }

  /**
   * Send password reset email
   */
  static async resetPassword(email: string) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'dcide://reset-password',
      });

      if (error) throw error;
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Update password (after reset)
   */
  static async updatePassword(newPassword: string) {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Sign out current user
   */
  static async signOut() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: any) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Get current session
   */
  static async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  /**
   * Get current user
   */
  static async getCurrentUser() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  }

  /**
   * Ensure profile exists for user (fallback method)
   */
  static async ensureProfile(userId: string, username: string): Promise<void> {
    try {
      // Check if profile exists
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .single();

      if (!profile) {
        // Profile doesn't exist, create it
        await ProfileService.createProfile(userId, username);
      }
    } catch (error: any) {
      console.error('Error ensuring profile exists:', error);
    }
  }

  /**
   * Handle auth errors consistently
   */
  private static handleAuthError(error: AuthError): Error {
    let message: string = ERROR_MESSAGES.NETWORK_ERROR;

    if (error.message) {
      if (error.message.includes('Invalid login credentials')) {
        message = ERROR_MESSAGES.INVALID_CREDENTIALS;
      } else if (error.message.includes('User already registered')) {
        message = 'An account already exists with this email';
      } else if (error.message.includes('Username is already taken')) {
        message = ERROR_MESSAGES.USERNAME_TAKEN;
      } else if (error.message.includes('Username')) {
        message = error.message;
      } else {
        message = error.message;
      }
    }

    return new Error(message);
  }
}