import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface AuthActionResult {
  error: string | null;
  requiresEmailConfirmation?: boolean;
  needsEmailVerification?: boolean;
  alreadyRegistered?: boolean;
  email?: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  isVerified: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (email: string, password: string, fullName: string) => Promise<AuthActionResult>;
  resendConfirmationEmail: (email: string) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getAuthCallbackUrl(): string {
  return `${window.location.origin}/auth/callback`;
}

export function isUserEmailVerified(user: User | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

function formatAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('user not found') || lower.includes('no user')) {
    return 'Account not found. Please sign up first.';
  }
  if (lower.includes('invalid login credentials') || lower.includes('invalid email or password')) {
    return 'Invalid email or password.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address first by clicking the confirmation link sent to your inbox.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in or resending the confirmation email.';
  }
  if (lower.includes('error sending confirmation email')) {
    return 'Supabase could not send the confirmation email. Please wait a moment or check your Supabase Auth/SMTP settings.';
  }
  if (lower.includes('over_email_send_rate_limit') || lower.includes('email rate limit')) {
    return 'Email sending limit reached for Supabase\'s built-in mail service. Please wait before requesting another confirmation email.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 8 characters long.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('security purposes')) {
    return 'Too many attempts. Please wait a minute before trying again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Unable to reach Supabase authentication service. Check your connection and VITE_SUPABASE_URL.';
  }
  return message || 'Authentication failed. Please try again.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    const applySession = async (nextSession: Session | null) => {
      if (!mounted) return;
      if (nextSession?.user && !isUserEmailVerified(nextSession.user)) {
        // Never allow an unverified user session into the dashboard
        await supabase?.auth.signOut();
        if (!mounted) return;
        setSession(null);
        setUser(null);
        return;
      }
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
    };

    // Restore existing verified session on page refresh
    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.error('Supabase getSession error:', error.message);
          setSession(null);
          setUser(null);
        } else {
          await applySession(data.session ?? null);
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    // Track live auth state changes (sign in, confirmation callback, sign out, refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      void applySession(nextSession).finally(() => {
        if (mounted) setIsLoading(false);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  /**
   * Login ONLY calls signInWithPassword() — NEVER calls signUp().
   * Unverified users are strictly blocked from entering the dashboard.
   */
  const signIn = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to root .env.',
      };
    }

    const trimmedEmail = email.trim();
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const lower = error.message.toLowerCase();
        const needsEmailVerification = lower.includes('email not confirmed');
        return {
          error: formatAuthError(error.message),
          needsEmailVerification,
          email: trimmedEmail,
        };
      }

      if (!isUserEmailVerified(data.user)) {
        await supabase.auth.signOut();
        setSession(null);
        setUser(null);
        return {
          error:
            'Please verify your email address first by clicking the confirmation link sent to your inbox.',
          needsEmailVerification: true,
          email: trimmedEmail,
        };
      }

      setSession(data.session ?? null);
      setUser(data.user ?? null);
      return { error: null };
    } catch (err) {
      return {
        error: formatAuthError(err instanceof Error ? err.message : 'Unable to sign in.'),
      };
    }
  }, []);

  /**
   * Signup ONLY calls signUp() with emailRedirectTo pointing to /auth/callback.
   */
  const signUp = useCallback(
    async (email: string, password: string, fullName: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to root .env.',
        };
      }

      const trimmedEmail = email.trim();
      const trimmedName = fullName.trim();

      try {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName,
            },
            emailRedirectTo: getAuthCallbackUrl(),
          },
        });

        if (error) {
          const lower = error.message.toLowerCase();
          return {
            error: formatAuthError(error.message),
            alreadyRegistered: lower.includes('user already registered'),
            email: trimmedEmail,
          };
        }

        // Duplicate account while Confirm email is enabled returns identities: []
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          return {
            error:
              'An account with this email already exists. Try signing in or resending your confirmation email.',
            alreadyRegistered: true,
            email: trimmedEmail,
          };
        }

        // Guard in case Confirm email is accidentally disabled in Supabase
        if (data.session && !isUserEmailVerified(data.user)) {
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          return {
            error:
              'Email confirmation is disabled in your Supabase project. Enable "Confirm email" in Supabase Authentication settings.',
          };
        }

        return {
          error: null,
          requiresEmailConfirmation: true,
          email: trimmedEmail,
        };
      } catch (err) {
        return {
          error: formatAuthError(err instanceof Error ? err.message : 'Unable to create account.'),
        };
      }
    },
    []
  );

  /**
   * Resend standard signup email confirmation link via supabase.auth.resend({ type: 'signup', email }).
   */
  const resendConfirmationEmail = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to root .env.',
      };
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return { error: 'Please enter your email address first.' };
    }

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: trimmedEmail,
        options: {
          emailRedirectTo: getAuthCallbackUrl(),
        },
      });

      if (error) {
        return { error: formatAuthError(error.message) };
      }

      return { error: null, email: trimmedEmail };
    } catch (err) {
      return {
        error: formatAuthError(
          err instanceof Error ? err.message : 'Unable to resend confirmation email.'
        ),
      };
    }
  }, []);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      setSession(null);
      setUser(null);
      return { error: null };
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: formatAuthError(error.message) };
      }
      setSession(null);
      setUser(null);
      return { error: null };
    } catch (err) {
      return {
        error: formatAuthError(err instanceof Error ? err.message : 'Unable to sign out.'),
      };
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isConfigured: isSupabaseConfigured,
        isVerified: isUserEmailVerified(user),
        signIn,
        signUp,
        resendConfirmationEmail,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
