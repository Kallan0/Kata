import { FormEvent, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const DEFAULT_COOLDOWN_SECONDS = 30;

interface AuthPageProps {
  initialMode?: 'login' | 'register';
}

function validateAuthInputs(
  isLogin: boolean,
  name: string,
  email: string,
  password: string,
): string | null {
  if (!isLogin && name.trim().length < 2) {
    return 'Name must be at least 2 characters.';
  }
  if (!email.trim() || !password) {
    return 'Please enter your email and password.';
  }
  if (!isLogin && password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          setFailedAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const isLogin = mode === 'login';
  const isRateLimited = cooldownSeconds > 0;

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const handleAuthError = (err: unknown) => {
    if (err instanceof ApiError && err.status === 429) {
      setCooldownSeconds(err.retryAfterSeconds ?? DEFAULT_COOLDOWN_SECONDS);
      setError(err.message);
      return;
    }

    if (isLogin) {
      const nextAttempts = failedAttempts + 1;
      if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
        setCooldownSeconds(DEFAULT_COOLDOWN_SECONDS);
        setFailedAttempts(0);
        setError(
          `Too many failed attempts. Please wait ${DEFAULT_COOLDOWN_SECONDS}s before trying again.`,
        );
        return;
      }
      setFailedAttempts(nextAttempts);
    }

    setError(
      err instanceof ApiError
        ? err.message
        : isLogin
          ? 'Unable to sign in. Please try again.'
          : 'Registration failed. Please try again.',
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isRateLimited || submitting) return;

    const validationError = validateAuthInputs(isLogin, name, email, password);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
      setFailedAttempts(0);
      navigate('/');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-card border border-border bg-surface p-8 shadow-sm">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-pill bg-burgundy" aria-hidden="true" />
            <span className="font-title text-card-title text-ink">Eventful</span>
          </div>
          <h1 className="font-title text-page-title text-ink">Welcome back</h1>
          <p className="font-body text-body-sm text-muted">
            Sign in to book tickets or manage your events.
          </p>
        </div>

        {/* Segmented Switch: Sign In / Register */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 rounded-pill bg-neutral-soft p-1"
        >
          <button
            role="tab"
            aria-selected={isLogin}
            type="button"
            onClick={() => switchMode('login')}
            className={
              isLogin
                ? 'rounded-pill bg-surface py-2 font-label text-meta text-ink shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
                : 'rounded-pill py-2 font-label text-meta text-muted transition-all duration-stepper ease-stepper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
            }
          >
            Sign In
          </button>
          <button
            role="tab"
            aria-selected={!isLogin}
            type="button"
            onClick={() => switchMode('register')}
            className={
              !isLogin
                ? 'rounded-pill bg-surface py-2 font-label text-meta text-ink shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
                : 'rounded-pill py-2 font-label text-meta text-muted transition-all duration-stepper ease-stepper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
            }
          >
            Register
          </button>
        </div>

        {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          {!isLogin && (
            <label className="animate-fade-up flex flex-col gap-1">
              <span className="font-label text-label-xs text-muted">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Clara Lin"
                required
                className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-xs text-muted">Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="clara@example.com"
              required
              className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-xs text-muted">Password</span>
            <input
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="min-h-10 w-full rounded-input border border-border bg-canvas px-3 py-2 font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
            />
          </label>

          <button
            type="submit"
            disabled={submitting || isRateLimited}
            className="min-h-11 w-full rounded-pill bg-burgundy px-4 py-2 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2"
          >
            {isRateLimited
              ? `Try again in ${cooldownSeconds}s`
              : submitting
                ? isLogin
                  ? 'Signing in...'
                  : 'Creating account...'
                : isLogin
                  ? 'Sign In'
                  : 'Create Account'}
          </button>
        </form>
      </div>
    </main>
  );
}
