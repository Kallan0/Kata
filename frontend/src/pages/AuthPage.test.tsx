import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import * as AuthContextModule from '../context/AuthContext';
import { AuthPage } from './AuthPage';

function jsonResponse(body: unknown, status: number, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function renderWithRealAuth() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <AuthPage initialMode="login" />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('AuthPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('switches cleanly between Sign In and Register segmented tabs', async () => {
    const user = userEvent.setup();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthPage initialMode="login" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /register/i }));
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('does not call fetch when client-side form validation fails and surfaces fetch errors', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/auth/me')) {
          return jsonResponse({ error: 'Authentication required' }, 401);
        }
        return jsonResponse({ error: 'Invalid email or password' }, 401);
      });

    renderWithRealAuth();

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    fetchSpy.mockClear();

    // Submit empty login form -> validation fails, fetch must NOT be called
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your email and password/i);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Submit valid login form -> fetch IS called and 401 failure message is rendered
    await user.type(screen.getByLabelText(/email/i), 'clara@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/invalid email or password/i);
  });

  it('locks the login form and stops fetch calls when server responds with 429 rate limit', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/auth/me')) {
          return jsonResponse({ error: 'Authentication required' }, 401);
        }
        return jsonResponse(
          { error: 'Too many login attempts. Please try again later.' },
          429,
          { 'Retry-After': '30' },
        );
      });

    renderWithRealAuth();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    fetchSpy.mockClear();

    await user.type(screen.getByLabelText(/email/i), 'clara@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/too many login attempts/i);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const submitBtn = screen.getByRole('button', { name: /try again in 30s/i });
    expect(submitBtn).toBeDisabled();

    // Clicking disabled button during cooldown must not fire another fetch
    await user.click(submitBtn);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('enforces client-side rate limiting after 5 consecutive failed fetch attempts', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/auth/me')) {
          return jsonResponse({ error: 'Authentication required' }, 401);
        }
        return jsonResponse({ error: 'Invalid email or password' }, 401);
      });

    renderWithRealAuth();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    fetchSpy.mockClear();

    await user.type(screen.getByLabelText(/email/i), 'clara@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass!');

    for (let i = 0; i < 5; i += 1) {
      await user.click(screen.getByRole('button', { name: /sign in/i }));
      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(i + 1));
    }

    expect(screen.getByRole('alert')).toHaveTextContent(/too many failed attempts/i);
    const lockedButton = screen.getByRole('button', { name: /try again in \d+s/i });
    expect(lockedButton).toBeDisabled();

    await user.click(lockedButton);
    expect(fetchSpy).toHaveBeenCalledTimes(5);
  });
});
