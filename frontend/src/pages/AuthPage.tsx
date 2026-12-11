import { FormEvent, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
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

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode]);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const isLogin = mode === 'login';

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isLogin && name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (!isLogin && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
      navigate('/');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isLogin
            ? 'Unable to sign in. Please try again.'
            : 'Registration failed. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-lg py-section">
      <div className="flex w-full max-w-md flex-col gap-2xl rounded-card border border-border bg-surface p-3xl shadow-sm">
        <div className="flex flex-col items-center gap-sm text-center">
          <div className="inline-flex items-center gap-sm">
            <span className="h-2.5 w-2.5 rounded-pill bg-burgundy" aria-hidden="true" />
            <span className="font-title text-card-title text-ink">Eventful</span>
          </div>
          <h1 className="font-title text-page-title text-ink">
            {isLogin ? 'Welcome back' : 'Create account'}
          </h1>
          <p className="font-body text-body-sm text-muted">
            Sign in to book tickets or manage your events.
          </p>
        </div>

        {/* Segmented Switch: Sign In / Register */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 rounded-pill bg-neutral-soft p-xs"
        >
          <button
            role="tab"
            aria-selected={isLogin}
            type="button"
            onClick={() => switchMode('login')}
            className={
              isLogin
                ? 'rounded-pill bg-surface py-sm font-label text-meta text-ink shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
                : 'rounded-pill py-sm font-label text-meta text-muted transition-all duration-stepper ease-stepper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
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
                ? 'rounded-pill bg-surface py-sm font-label text-meta text-ink shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
                : 'rounded-pill py-sm font-label text-meta text-muted transition-all duration-stepper ease-stepper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
            }
          >
            Register
          </button>
        </div>

        {error && <AlertBanner variant="error" message={error} />}

        <form onSubmit={handleSubmit} className="flex flex-col gap-lg">
          {!isLogin && (
            <label className="animate-fade-up flex flex-col gap-xs">
              <span className="font-label text-label-xs text-muted">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Clara Lin"
                required
                className="min-h-10 w-full rounded-input border border-border bg-canvas px-md py-sm font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
              />
            </label>
          )}

          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-xs text-muted">Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="clara@example.com"
              required
              className="min-h-10 w-full rounded-input border border-border bg-canvas px-md py-sm font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
            />
          </label>

          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-xs text-muted">Password</span>
            <input
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="min-h-10 w-full rounded-input border border-border bg-canvas px-md py-sm font-body text-body-sm text-ink placeholder:text-muted focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full rounded-pill bg-burgundy px-lg py-sm font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-burgundy-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2"
          >
            {submitting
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
