import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { isUserEmailVerified } from '@/context/AuthContext';
import { YippieLogo } from '@/components/brand/YippieLogo';
import { Button } from '@/components/ui/Button';

type CallbackStatus = 'verifying' | 'verified' | 'error';

const PENDING_CONFIRM_EMAIL_KEY = 'yippie_pending_confirm_email';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<CallbackStatus>('verifying');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [verifiedEmail, setVerifiedEmail] = useState<string>('');
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const completeVerification = async () => {
      if (!supabase || !isSupabaseConfigured) {
        setStatus('error');
        setErrorMessage('Supabase is not configured. Check your root .env file.');
        return;
      }

      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

      const urlError =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');

      if (urlError) {
        setStatus('error');
        setErrorMessage(decodeURIComponent(urlError.replace(/\+/g, ' ')));
        return;
      }

      try {
        // 1. Handle PKCE flow (?code=...)
        const code = searchParams.get('code');
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setStatus('error');
            setErrorMessage(error.message || 'The confirmation link is invalid or has expired.');
            return;
          }
          if (data.session?.user && isUserEmailVerified(data.session.user)) {
            try {
              window.sessionStorage.removeItem(PENDING_CONFIRM_EMAIL_KEY);
            } catch {
              // Ignore
            }
            setVerifiedEmail(data.session.user.email ?? '');
            setStatus('verified');
            return;
          }
        }

        // 2. Handle implicit / token-hash callback session already parsed by supabase-js
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          setStatus('error');
          setErrorMessage(sessionError.message);
          return;
        }

        if (sessionData.session?.user && isUserEmailVerified(sessionData.session.user)) {
          try {
            window.sessionStorage.removeItem(PENDING_CONFIRM_EMAIL_KEY);
          } catch {
            // Ignore
          }
          setVerifiedEmail(sessionData.session.user.email ?? '');
          setStatus('verified');
          return;
        }

        // 3. Fallback: handle token_hash + type directly if present
        const tokenHash = searchParams.get('token_hash');
        const typeParam = searchParams.get('type');
        if (tokenHash && typeParam === 'signup') {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'signup',
          });
          if (error) {
            setStatus('error');
            setErrorMessage(error.message || 'The confirmation link is invalid or has expired.');
            return;
          }
          if (data.session?.user && isUserEmailVerified(data.session.user)) {
            try {
              window.sessionStorage.removeItem(PENDING_CONFIRM_EMAIL_KEY);
            } catch {
              // Ignore
            }
            setVerifiedEmail(data.session.user.email ?? '');
            setStatus('verified');
            return;
          }
        }

        setStatus('error');
        setErrorMessage(
          'No active verification session was found. Your link may have expired or already been used. Try signing in or requesting a new confirmation email.'
        );
      } catch (err) {
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to complete email verification. Please try again.'
        );
      }
    };

    void completeVerification();
  }, []);

  return (
    <div className="flex h-[100dvh] w-full flex-col items-center justify-center px-4 py-8 yippie-ambient-bg text-[#F4F3EE]">
      <div className="w-full max-w-[420px] animate-fade-in-up text-center">
        <div className="mb-8 flex justify-center">
          <YippieLogo variant="full" />
        </div>

        <div className="rounded-2xl border border-white/[0.09] bg-[#111114] p-7 shadow-[0_12px_36px_rgba(0,0,0,0.4)] space-y-5">
          {status === 'verifying' && (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03]">
                <Loader2 className="h-5 w-5 animate-spin text-[#EBB43B]" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-[#F4F3EE]">
                  Confirming your email…
                </h1>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Please wait while we verify your Supabase confirmation link.
                </p>
              </div>
            </>
          )}

          {status === 'verified' && (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-[#F4F3EE]">
                  Email verified successfully!
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {verifiedEmail ? (
                    <>
                      Your account <strong className="text-zinc-200">{verifiedEmail}</strong> is now
                      verified and ready to use.
                    </>
                  ) : (
                    'Your email address has been verified. You can now enter your workspace.'
                  )}
                </p>
              </div>
              <Button
                variant="primary"
                size="lg"
                onClick={() => navigate('/', { replace: true })}
                className="w-full h-10"
              >
                <span>Enter Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-400">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-[#F4F3EE]">
                  Verification link issue
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{errorMessage}</p>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => navigate('/login', { replace: true })}
                  className="w-full h-10"
                >
                  Back to Sign In
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => navigate('/check-email', { replace: true })}
                  className="w-full"
                >
                  Resend Confirmation Email
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
