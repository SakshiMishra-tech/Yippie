import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  RefreshCw,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { YippieLogo } from '@/components/brand/YippieLogo';
import { Button } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';

type AuthMode = 'login' | 'signup' | 'check-email';

interface AuthPageProps {
  mode: AuthMode;
}

interface LocationState {
  from?: { pathname?: string };
  email?: string;
}

const PENDING_CONFIRM_EMAIL_KEY = 'yippie_pending_confirm_email';
const RESEND_COOLDOWN_SECONDS = 60;

export function AuthPage({ mode }: AuthPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    session,
    isVerified,
    isLoading: sessionLoading,
    isConfigured,
    signIn,
    signUp,
    resendConfirmationEmail,
  } = useAuth();

  // Independent state for Login form (never shared with Signup)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [unverifiedLoginEmail, setUnverifiedLoginEmail] = useState<string | null>(null);

  // Independent state for Signup form (never shared with Login)
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [existingSignupEmail, setExistingSignupEmail] = useState<string | null>(null);

  // Pending email confirmation state
  const [pendingEmail, setPendingEmail] = useState<string>(() => {
    const stateEmail = (location.state as LocationState | null)?.email;
    if (stateEmail) return stateEmail;
    try {
      return window.sessionStorage.getItem(PENDING_CONFIRM_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  useEffect(() => {
    const stateEmail = (location.state as LocationState | null)?.email;
    if (stateEmail) {
      setPendingEmail(stateEmail);
      try {
        window.sessionStorage.setItem(PENDING_CONFIRM_EMAIL_KEY, stateEmail);
      } catch {
        // Ignore storage errors
      }
    }
  }, [location.state]);

  useEffect(() => {
    setError(null);
    setSuccessMessage(null);
    setUnverifiedLoginEmail(null);
    setExistingSignupEmail(null);
  }, [mode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  // Redirect ONLY verified authenticated users into the dashboard
  useEffect(() => {
    if (!sessionLoading && session && isVerified) {
      try {
        window.sessionStorage.removeItem(PENDING_CONFIRM_EMAIL_KEY);
      } catch {
        // Ignore
      }
      const target = (location.state as LocationState | null)?.from?.pathname;
      const safeTarget =
        target &&
        target !== '/login' &&
        target !== '/signup' &&
        target !== '/check-email'
          ? target
          : '/';
      navigate(safeTarget, { replace: true });
    }
  }, [session, isVerified, sessionLoading, navigate, location.state]);

  const navigateToMode = (nextMode: AuthMode, emailForConfirm?: string) => {
    if (submitting || resending || submitLockRef.current) return;
    setError(null);
    setSuccessMessage(null);
    if (nextMode === 'check-email') {
      const targetEmail = (emailForConfirm ?? pendingEmail).trim();
      if (targetEmail) {
        setPendingEmail(targetEmail);
        try {
          window.sessionStorage.setItem(PENDING_CONFIRM_EMAIL_KEY, targetEmail);
        } catch {
          // Ignore
        }
      }
      navigate('/check-email', { replace: true, state: { email: targetEmail } });
      return;
    }
    navigate(nextMode === 'signup' ? '/signup' : '/login', { replace: true });
  };

  /**
   * Independent Login submit handler.
   * ONLY calls signInWithPassword() — NEVER calls signUp().
   */
  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    setError(null);
    setSuccessMessage(null);
    setUnverifiedLoginEmail(null);

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const result = await signIn(trimmedEmail, loginPassword);
      if (result.error) {
        setError(result.error);
        if (result.needsEmailVerification && result.email) {
          setUnverifiedLoginEmail(result.email);
        }
        return;
      }

      const target = (location.state as LocationState | null)?.from?.pathname;
      navigate(
        target &&
          target !== '/login' &&
          target !== '/signup' &&
          target !== '/check-email'
          ? target
          : '/',
        { replace: true }
      );
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  /**
   * Independent Signup submit handler.
   * Calls supabase.auth.signUp() -> opens dedicated "Check Your Email" screen.
   */
  const handleSignupSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    setError(null);
    setSuccessMessage(null);
    setExistingSignupEmail(null);

    const trimmedName = signupName.trim();
    const trimmedEmail = signupEmail.trim();

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (signupPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const result = await signUp(trimmedEmail, signupPassword, trimmedName);
      if (result.error) {
        setError(result.error);
        if (result.alreadyRegistered && result.email) {
          setExistingSignupEmail(result.email);
        }
        return;
      }

      if (result.requiresEmailConfirmation) {
        try {
          window.sessionStorage.setItem(PENDING_CONFIRM_EMAIL_KEY, trimmedEmail);
        } catch {
          // Ignore
        }
        setPendingEmail(trimmedEmail);
        setSignupPassword('');
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        navigate('/check-email', {
          replace: true,
          state: { email: trimmedEmail },
        });
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleResendConfirmation = async (overrideEmail?: string) => {
    if (resending || submitting || resendCooldown > 0) return;

    const targetEmail = (overrideEmail ?? pendingEmail).trim();
    if (!targetEmail) {
      setError('Please enter your email address to resend the confirmation email.');
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setResending(true);
    try {
      const result = await resendConfirmationEmail(targetEmail);
      if (result.error) {
        setError(result.error);
        return;
      }

      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      if (mode !== 'check-email') {
        try {
          window.sessionStorage.setItem(PENDING_CONFIRM_EMAIL_KEY, targetEmail);
        } catch {
          // Ignore
        }
        setPendingEmail(targetEmail);
        navigate('/check-email', { replace: true, state: { email: targetEmail } });
      }
      setSuccessMessage(`A fresh confirmation link has been sent to ${targetEmail}.`);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col items-center justify-center overflow-y-auto px-4 py-8 yippie-ambient-bg text-[#F4F3EE]">
      <div className="w-full max-w-[420px] animate-fade-in-up">
        {/* Brand header */}
        <div className="mb-8 flex flex-col items-center text-center">
          <YippieLogo variant="full" />
          <h1 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-[#F4F3EE]">
            {mode === 'login'
              ? 'Welcome back'
              : mode === 'signup'
              ? 'Create your account'
              : 'Check Your Email'}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            {mode === 'login'
              ? 'Sign in with a verified account to open your workspace.'
              : mode === 'signup'
              ? 'Create an account to receive an email confirmation link.'
              : 'Almost there — confirm your email address to activate your account.'}
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-white/[0.09] bg-[#111114] p-6 shadow-[0_12px_36px_rgba(0,0,0,0.4)]">
          {/* Segmented Mode Switcher */}
          {mode !== 'check-email' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-white/[0.07] bg-white/[0.02] p-1">
              <button
                type="button"
                disabled={submitting || resending}
                onClick={() => navigateToMode('login')}
                className={cn(
                  'rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50',
                  mode === 'login'
                    ? 'bg-[#F4F3EE] text-[#0A0A0B]'
                    : 'text-zinc-400 hover:text-zinc-100'
                )}
              >
                Sign In
              </button>
              <button
                type="button"
                disabled={submitting || resending}
                onClick={() => navigateToMode('signup')}
                className={cn(
                  'rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50',
                  mode === 'signup'
                    ? 'bg-[#F4F3EE] text-[#0A0A0B]'
                    : 'text-zinc-400 hover:text-zinc-100'
                )}
              >
                Sign Up
              </button>
            </div>
          )}

          {!isConfigured && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#EBB43B]/25 bg-[#EBB43B]/[0.08] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#EBB43B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Supabase is not configured. Add <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> to root <code>.env</code> and restart Vite.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 space-y-2 rounded-lg border border-red-500/25 bg-red-500/[0.08] px-3 py-2.5 text-[11.5px] leading-relaxed text-red-300"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>

              {(unverifiedLoginEmail || existingSignupEmail) && (
                <div className="pl-6 pt-0.5">
                  <button
                    type="button"
                    disabled={resending || resendCooldown > 0}
                    onClick={() =>
                      void handleResendConfirmation(
                        unverifiedLoginEmail ?? existingSignupEmail ?? undefined
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-red-400/30 bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-100 hover:bg-red-500/25 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={cn('h-3 w-3', resending && 'animate-spin')} />
                    {resending
                      ? 'Sending confirmation email…'
                      : resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : 'Resend Confirmation Email'}
                  </button>
                </div>
              )}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.08] px-3 py-2.5 text-[11.5px] leading-relaxed text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* SEPARATE LOGIN FORM */}
          {mode === 'login' && (
            <form
              key="login-form"
              onSubmit={(e) => void handleLoginSubmit(e)}
              className="space-y-4"
            >
              <div>
                <label htmlFor="login-email" className="text-[11.5px] font-medium text-zinc-400">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={submitting}
                    className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] pl-9 pr-3 text-xs text-[#F4F3EE] placeholder:text-zinc-600 focus:border-white/[0.28] focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="text-[11.5px] font-medium text-zinc-400">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    disabled={submitting}
                    className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] pl-9 pr-10 text-xs text-[#F4F3EE] placeholder:text-zinc-600 focus:border-white/[0.28] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  >
                    {showLoginPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting || !isConfigured}
                className="w-full h-10 mt-1"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          {/* SEPARATE SIGNUP FORM */}
          {mode === 'signup' && (
            <form
              key="signup-form"
              onSubmit={(e) => void handleSignupSubmit(e)}
              className="space-y-4"
            >
              <div>
                <label htmlFor="signup-name" className="text-[11.5px] font-medium text-zinc-400">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="signup-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Your full name"
                    disabled={submitting}
                    className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] pl-9 pr-3 text-xs text-[#F4F3EE] placeholder:text-zinc-600 focus:border-white/[0.28] focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-email" className="text-[11.5px] font-medium text-zinc-400">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="signup-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={submitting}
                    className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] pl-9 pr-3 text-xs text-[#F4F3EE] placeholder:text-zinc-600 focus:border-white/[0.28] focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-password" className="text-[11.5px] font-medium text-zinc-400">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="signup-password"
                    type={showSignupPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    disabled={submitting}
                    className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] pl-9 pr-10 text-xs text-[#F4F3EE] placeholder:text-zinc-600 focus:border-white/[0.28] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                    aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                  >
                    {showSignupPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting || !isConfigured}
                className="w-full h-10 mt-1"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending confirmation email…</span>
                  </>
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          {/* DEDICATED EMAIL CONFIRMATION LINK SCREEN */}
          {mode === 'check-email' && (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#EBB43B]/25 bg-[#EBB43B]/[0.08] text-[#EBB43B]">
                <MailCheck className="h-6 w-6" />
              </div>

              <div className="space-y-2.5">
                <h2 className="font-display text-lg font-semibold text-[#F4F3EE]">
                  Check Your Email
                </h2>
                <p className="text-xs leading-relaxed text-zinc-300">
                  We&apos;ve sent a confirmation link to your email address. Please open your inbox
                  and click &lsquo;Confirm your email&rsquo; to verify your account.
                </p>
                {pendingEmail && (
                  <p className="inline-block rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                    {pendingEmail}
                  </p>
                )}
                <p className="text-[11.5px] leading-relaxed text-zinc-500">
                  Didn&apos;t receive the email? Check your spam folder or resend the confirmation
                  email.
                </p>
              </div>

              {!pendingEmail && (
                <div className="text-left">
                  <label htmlFor="confirm-email-input" className="text-[11.5px] font-medium text-zinc-400">
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      id="confirm-email-input"
                      type="email"
                      value={pendingEmail}
                      onChange={(e) => setPendingEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] pl-9 pr-3 text-xs text-[#F4F3EE] placeholder:text-zinc-600 focus:border-white/[0.28] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={resending || resendCooldown > 0 || !isConfigured}
                onClick={() => void handleResendConfirmation()}
                className="w-full h-10"
              >
                {resending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Resending…</span>
                  </>
                ) : resendCooldown > 0 ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Resend Confirmation Email ({resendCooldown}s)</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Resend Confirmation Email</span>
                  </>
                )}
              </Button>

              <div className="pt-1">
                <button
                  type="button"
                  disabled={resending}
                  onClick={() => navigateToMode('login')}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-[#F4F3EE] disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sign In
                </button>
              </div>
            </div>
          )}
        </div>

        {mode !== 'check-email' && (
          <p className="mt-5 text-center text-[11px] text-zinc-500">
            Secured with Supabase Authentication ·{' '}
            <button
              type="button"
              disabled={submitting || resending}
              onClick={() => navigateToMode(mode === 'login' ? 'signup' : 'login')}
              className="text-zinc-300 underline underline-offset-2 hover:text-[#F4F3EE] disabled:opacity-50 cursor-pointer"
            >
              {mode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
