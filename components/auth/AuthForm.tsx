'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LoaderCircle, Mail } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { EMAIL_OTP_LENGTH, isCompleteEmailOtp, normalizeEmailOtp } from '@/lib/auth/emailOtp';
import { getFriendlyAuthError } from './authErrors';

type AuthStep = 'signup' | 'signin' | 'verify' | 'success';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const FIELD = 'min-h-[52px] w-full rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-base text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] transition-shadow focus:border-[var(--ux-brand)] focus:outline-none focus:ring-4 focus:ring-[var(--ux-notes-bg)] disabled:opacity-60';
const PRIMARY = `inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--ux-brand)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--ux-brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

/** The browser Supabase client, from env values with stray quotes or whitespace removed (as before). */
function supabaseClient(): { client: ReturnType<typeof createBrowserClient> } | { problem: string } {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/[\s'"\r\n]/g, '');
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').replace(/[\s'"\r\n]/g, '');
  if (!url || !key) return { problem: 'Config Error: Supabase keys are missing from browser memory. Hard restart the dev server.' };
  if (!url.startsWith('http')) return { problem: `Config Error: URL must start with https://. Current value: "${url}"` };
  return { client: createBrowserClient(url, key) };
}

/** Where a signed-in person goes next: first-time accounts finish onboarding, everyone else lands on Home. */
const nextPath = (user: { user_metadata?: { onboarding_complete?: unknown } } | null | undefined) =>
  user?.user_metadata?.onboarding_complete ? '/desk' : '/welcome';

function Rule({ met, children }: { met: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex list-none items-center gap-1.5 text-xs transition-colors motion-reduce:transition-none ${met ? 'font-semibold text-emerald-700' : 'text-[var(--ux-muted)]'}`}>
      <span className={`flex h-4 w-4 items-center justify-center rounded-full ${met ? 'bg-emerald-100' : 'bg-[var(--ux-canvas)]'}`}>
        {met ? <Check className="h-3 w-3" aria-hidden="true" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--ux-border)]" aria-hidden="true" />}
      </span>
      {children}
      <span className="sr-only">{met ? '(done)' : '(not yet)'}</span>
    </li>
  );
}

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [authStep, setAuthStep] = useState<AuthStep>(mode === 'login' ? 'signin' : 'signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // One slot per digit, so typing into any box never shifts the others.
  const emptyOtp = () => Array<string>(EMAIL_OTP_LENGTH).fill('');
  const [otp, setOtp] = useState<string[]>(emptyOtp);
  const otpToken = otp.join('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  // Set when sign-in fails because the email was never verified: offer a fresh code instead of a dead end.
  const [unverified, setUnverified] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const { toast } = useToast();
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const verificationInFlightRef = useRef(false);
  const id = useId();

  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const isPasswordValid = hasMinLength && hasNumber && hasSpecial;

  // Cooldown countdown for resending the code.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Coming back from a cancelled or failed Google sign-in (app/auth/callback) explains what happened.
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('error');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after mount
    if (reason === 'google_cancelled') setError('Google sign-in was cancelled. You can try again or use your email.');
    else if (reason === 'google_failed') setError('Google sign-in did not finish. Please try again, or use your email.');
  }, []);

  /** Sends the person to Google; they come back through /auth/callback, which signs them in. */
  const handleGoogle = async () => {
    if (isGoogleLoading) return;
    setError(null);
    const connection = supabaseClient();
    if ('problem' in connection) { setError(connection.problem); return; }
    setIsGoogleLoading(true);
    const { error: oauthError } = await connection.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } },
    });
    // On success the browser is already leaving for Google; only a failure returns here.
    if (oauthError) { setError(getFriendlyAuthError(oauthError, 'signin')); setIsGoogleLoading(false); }
  };

  // The first code box gets focus when the verify step opens.
  useEffect(() => { if (authStep === 'verify') otpRefs.current[0]?.focus(); }, [authStep]);

  // Fills boxes from `index` onward; a whole code (typed, pasted or autofilled into one box) spreads across them.
  const fillOtp = (index: number, raw: string) => {
    const digits = normalizeEmailOtp(raw).slice(0, EMAIL_OTP_LENGTH - index).split('');
    setOtp((current) => current.map((digit, i) => (i >= index && i < index + digits.length ? digits[i - index] : digit)));
    otpRefs.current[Math.min(index + digits.length, EMAIL_OTP_LENGTH - 1)]?.focus();
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value === '') { setOtp((current) => current.map((digit, i) => (i === index ? '' : digit))); return; }
    // A box that already holds a digit receives two characters; keep the newly typed one.
    fillOtp(index, value.length === 2 && otp[index] ? value.replace(otp[index], '') || value : value);
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !otp[index] && index > 0) {
      event.preventDefault();
      setOtp((current) => current.map((digit, i) => (i === index - 1 ? '' : digit)));
      otpRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) otpRefs.current[index - 1]?.focus();
    else if (event.key === 'ArrowRight' && index < EMAIL_OTP_LENGTH - 1) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpPaste = (index: number, event: React.ClipboardEvent) => {
    event.preventDefault();
    fillOtp(index, event.clipboardData.getData('text'));
  };

  const finish = (user: Parameters<typeof nextPath>[0]) => {
    setAuthStep('success');
    setTimeout(() => { window.location.href = nextPath(user); }, 1200);
  };

  const handleAuthSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (authStep === 'verify' && verificationInFlightRef.current) return;
    setError(null);

    const connection = supabaseClient();
    if ('problem' in connection) { setError(connection.problem); return; }
    const supabase = connection.client;
    setIsLoading(true);

    if (authStep === 'signup') {
      if (!email || !password || !fullName) { setError('Please fill in all fields.'); setIsLoading(false); return; }
      if (!isPasswordValid) { setError('Please satisfy all password criteria.'); setIsLoading(false); return; }
      try {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/welcome` },
        });
        if (authError) throw authError;
        if (data?.session) finish(data.user); // email confirmation is off: signed in already
        else { setAuthStep('verify'); toast('Verification email sent! Please check your inbox.', 'success'); }
      } catch (err) {
        console.error('Supabase SignUp Error:', err);
        setError(getFriendlyAuthError(err, 'signup'));
      } finally {
        setIsLoading(false);
      }
    } else if (authStep === 'verify') {
      if (!isCompleteEmailOtp(otpToken)) { setError(`Please enter the ${EMAIL_OTP_LENGTH}-digit verification code.`); setIsLoading(false); return; }
      verificationInFlightRef.current = true;
      try {
        const { data, error: verifyError } = await supabase.auth.verifyOtp({ email, token: otpToken, type: 'email' });
        if (verifyError) throw verifyError;
        toast('Account verified successfully!', 'success');
        finish(data.user);
      } catch (err) {
        console.error('Supabase Verify Error:', err);
        setError(getFriendlyAuthError(err, 'verify'));
      } finally {
        verificationInFlightRef.current = false;
        setIsLoading(false);
      }
    } else if (authStep === 'signin') {
      if (!email || !password) { setError('Please enter your email and password.'); setIsLoading(false); return; }
      try {
        const { data: { user }, error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        window.location.href = nextPath(user);
      } catch (err) {
        console.error('Supabase SignIn Error:', err);
        const detail = `${(err as { code?: unknown })?.code ?? ''} ${(err as Error)?.message ?? ''}`;
        setUnverified(/email_not_confirmed|email not confirmed/i.test(detail));
        setError(getFriendlyAuthError(err, 'signin'));
        setIsLoading(false);
      }
    }
  };

  const handleResendCode = async (): Promise<boolean> => {
    if (isResending || resendCooldown > 0) return false;
    setIsResending(true);
    setError(null);
    try {
      const connection = supabaseClient();
      if ('problem' in connection) throw new Error(connection.problem);
      const { error: resendError } = await connection.client.auth.resend({ type: 'signup', email });
      if (resendError) throw resendError;
      toast('Verification code resent!', 'success');
      setResendCooldown(60);
      return true;
    } catch (err) {
      setError(getFriendlyAuthError(err, 'resend'));
      return false;
    } finally {
      setIsResending(false);
    }
  };

  const isSubmitDisabled = isLoading
    || (authStep === 'signup' && (!isPasswordValid || !email || !fullName))
    || (authStep === 'verify' && !isCompleteEmailOtp(otpToken));

  if (authStep === 'success') {
    return (
      <div role="status" className="flex flex-col items-center py-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Check className="h-8 w-8" aria-hidden="true" /></span>
        <h1 className="m-0 mt-6 text-2xl font-semibold tracking-tight text-[var(--ux-ink)]">You’re in</h1>
        <p className="m-0 mt-2 flex items-center gap-2 text-[var(--ux-muted)]"><LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Taking you to Omnave…</p>
      </div>
    );
  }

  const errorBox = error && (
    <div role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <p className="m-0">{error}</p>
      {authStep === 'signin' && unverified && (
        <button
          type="button"
          disabled={isResending}
          onClick={async () => { if (await handleResendCode()) { setUnverified(false); setError(null); setOtp(emptyOtp()); setAuthStep('verify'); } }}
          className={`mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--ux-surface)] px-4 font-semibold text-[var(--ux-ink)] disabled:opacity-50 ${FOCUS}`}
        >
          <Mail className="h-4 w-4" aria-hidden="true" /> {isResending ? 'Sending…' : 'Send me a code'}
        </button>
      )}
    </div>
  );

  if (authStep === 'verify') {
    const split = EMAIL_OTP_LENGTH % 2 === 0 ? EMAIL_OTP_LENGTH / 2 : -1; // a dash between the two halves, like 123–456
    return (
      <div>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]"><Mail className="h-6 w-6" aria-hidden="true" /></span>
        <h1 className="m-0 mt-5 text-3xl font-semibold tracking-tight text-[var(--ux-ink)]">Check your email</h1>
        <p className="m-0 mt-2 leading-7 text-[var(--ux-muted)]">
          We sent a {EMAIL_OTP_LENGTH}-digit code to <strong className="text-[var(--ux-ink)] [overflow-wrap:anywhere]">{email}</strong>. Enter it below to finish creating your account.
        </p>
        <form onSubmit={handleAuthSubmit} className="mt-8 flex flex-col gap-6" noValidate>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-3 text-sm font-semibold text-[var(--ux-ink)]">Verification code</legend>
            <div className="flex items-center justify-between gap-1.5 sm:gap-2.5">
              {Array.from({ length: EMAIL_OTP_LENGTH }, (_, index) => (
                <React.Fragment key={index}>
                  {index === split && <span aria-hidden="true" className="shrink-0 text-xl font-semibold text-[var(--ux-border)]">–</span>}
                  <input
                    ref={(el) => { otpRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Digit ${index + 1} of ${EMAIL_OTP_LENGTH}`}
                    maxLength={index === 0 ? EMAIL_OTP_LENGTH : 2}
                    value={otp[index]}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={(e) => handleOtpPaste(index, e)}
                    onFocus={(e) => e.currentTarget.select()}
                    disabled={isLoading}
                    className={`h-14 w-full min-w-0 max-w-[60px] rounded-2xl border-2 text-center text-2xl font-semibold tabular-nums text-[var(--ux-ink)] caret-[var(--ux-brand)] transition-colors focus:border-[var(--ux-brand)] focus:outline-none focus:ring-4 focus:ring-[var(--ux-notes-bg)] disabled:opacity-50 motion-reduce:transition-none sm:h-16 ${
                      otp[index] ? 'border-[var(--ux-notes-ink)]/40 bg-[var(--ux-notes-bg)]' : 'border-[var(--ux-border)] bg-[var(--ux-surface)]'
                    }`}
                  />
                </React.Fragment>
              ))}
            </div>
            <p className="m-0 mt-3 text-sm text-[var(--ux-muted)]">Can’t find it? Check your spam or promotions folder, or paste the code into the first box.</p>
          </fieldset>
          {errorBox}
          <button type="submit" disabled={isSubmitDisabled} className={PRIMARY}>
            {isLoading ? <><LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />Checking…</> : 'Verify and continue'}
          </button>
        </form>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ux-border)] pt-5 text-sm">
          <button type="button" onClick={() => { setAuthStep('signup'); setOtp(emptyOtp()); setError(null); }} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-1 font-medium text-[var(--ux-muted)] hover:text-[var(--ux-ink)] ${FOCUS}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Use a different email
          </button>
          <button type="button" disabled={isResending || resendCooldown > 0} onClick={() => void handleResendCode()} className={`inline-flex min-h-[44px] items-center rounded-full px-1 font-semibold text-[var(--ux-brand)] hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60 ${FOCUS}`}>
            {isResending ? 'Sending…' : resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend code'}
          </button>
        </div>
      </div>
    );
  }

  const signingUp = authStep === 'signup';
  return (
    <div>
      <h1 className="m-0 text-3xl font-semibold tracking-tight text-[var(--ux-ink)]">{signingUp ? 'Create your free account' : 'Welcome back'}</h1>
      <p className="m-0 mt-2 leading-7 text-[var(--ux-muted)]">{signingUp ? 'Takes under a minute. Your notes, cards and quizzes stay on your device.' : 'Sign in to pick up where you left off.'}</p>

      <form onSubmit={handleAuthSubmit} className="mt-8 space-y-4" noValidate>
        {signingUp && (
          <div>
            <label htmlFor={`${id}-name`} className="mb-1.5 block text-sm font-semibold text-[var(--ux-ink)]">Full name</label>
            <input id={`${id}-name`} type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Alex Rivera" className={FIELD} />
          </div>
        )}
        <div>
          <label htmlFor={`${id}-email`} className="mb-1.5 block text-sm font-semibold text-[var(--ux-ink)]">Email</label>
          <input id={`${id}-email`} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={FIELD} />
        </div>
        <div>
          <label htmlFor={`${id}-password`} className="mb-1.5 block text-sm font-semibold text-[var(--ux-ink)]">Password</label>
          <div className="relative">
            <input
              id={`${id}-password`}
              type={showPassword ? 'text' : 'password'}
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              aria-describedby={signingUp ? `${id}-rules` : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={signingUp ? 'Create a password' : 'Your password'}
              className={`${FIELD} pr-14`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className={`absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)] ${FOCUS}`}
            >
              {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
          {signingUp && (
            <ul id={`${id}-rules`} aria-label="Password needs" className="m-0 mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 p-0">
              <Rule met={hasMinLength}>8+ characters</Rule>
              <Rule met={hasNumber}>1 number</Rule>
              <Rule met={hasSpecial}>1 special character</Rule>
            </ul>
          )}
        </div>

        {errorBox}

        <button type="submit" disabled={isSubmitDisabled} className={`${PRIMARY} mt-2`}>
          {isLoading
            ? <><LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />{signingUp ? 'Creating account…' : 'Signing in…'}</>
            : <>{signingUp ? 'Create free account' : 'Sign in'} <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs font-medium text-[var(--ux-muted)]">
        <span className="h-px flex-1 bg-[var(--ux-border)]" />or<span className="h-px flex-1 bg-[var(--ux-border)]" />
      </div>
      <button
        type="button"
        onClick={() => void handleGoogle()}
        disabled={isGoogleLoading || isLoading}
        className={`flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 font-semibold text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-canvas)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none ${FOCUS}`}
      >
        {isGoogleLoading ? <LoaderCircle className="h-[18px] w-[18px] animate-spin motion-reduce:animate-none" aria-hidden="true" /> : (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        )}
        {isGoogleLoading ? 'Connecting to Google…' : 'Continue with Google'}
      </button>

      <p className="m-0 mt-8 text-center text-sm text-[var(--ux-muted)]">
        {signingUp ? 'Already have an account? ' : 'New to Omnave? '}
        {signingUp
          ? <Link href="/login" className={`rounded font-semibold text-[var(--ux-brand)] hover:underline ${FOCUS}`}>Sign in</Link>
          : <Link href="/signup" className={`rounded font-semibold text-[var(--ux-brand)] hover:underline ${FOCUS}`}>Create a free account</Link>}
      </p>
    </div>
  );
}
