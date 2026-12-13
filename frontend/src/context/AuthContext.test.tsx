import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, SESSION_HINT_KEY, useAuth } from './AuthContext';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function AuthConsumer() {
  const { user, loading, login, logout } = useAuth();
  if (loading) return <div>Loading...</div>;
  return (
    <div>
      <div data-testid="auth-state">{user ? user.email : 'anonymous'}</div>
      <button type="button" onClick={() => login('clara@example.com', 'Password123!')}>
        Do Login
      </button>
      <button type="button" onClick={() => logout()}>
        Do Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('skips /api/auth/me on mount when no session hint exists in localStorage', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sets session hint on login, restores user via /api/auth/me when hint exists, and clears on logout', async () => {
    const user = userEvent.setup();
    const mockUser = {
      id: 'u-1',
      email: 'clara@example.com',
      name: 'Clara Lin',
      role: 'USER',
      createdAt: new Date().toISOString(),
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) return jsonResponse({ user: mockUser });
      if (url.endsWith('/auth/me')) return jsonResponse({ user: mockUser });
      if (url.endsWith('/auth/logout')) return jsonResponse({ message: 'Logged out' });
      return jsonResponse({ error: 'Not found' }, 404);
    });

    const { unmount } = render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /do login/i }));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('clara@example.com');
    });
    expect(window.localStorage.getItem(SESSION_HINT_KEY)).toBe('1');

    // Remounting with hint calls /api/auth/me to restore session
    unmount();
    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('clara@example.com');
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    );

    await user.click(screen.getByRole('button', { name: /do logout/i }));
    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    expect(window.localStorage.getItem(SESSION_HINT_KEY)).toBeNull();
  });

  it('clears stale session hint when /api/auth/me responds with 401', async () => {
    window.localStorage.setItem(SESSION_HINT_KEY, '1');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ error: 'Authentication required' }, 401),
    );

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
    expect(window.localStorage.getItem(SESSION_HINT_KEY)).toBeNull();
  });
});
