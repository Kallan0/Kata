import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as AuthContextModule from '../context/AuthContext';
import { Navbar } from './Navbar';

describe('Navbar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('styles Sign Out in black and requires confirmation before calling logout', async () => {
    const user = userEvent.setup();
    const logoutMock = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u-1',
        email: 'clara@example.com',
        name: 'Clara Lin',
        role: 'USER',
        createdAt: new Date().toISOString(),
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: logoutMock,
      refreshUser: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Navbar />
        <Routes>
          <Route path="/" element={<div>Explore Page</div>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const signOutBtn = screen.getByRole('button', { name: /sign out/i });
    expect(signOutBtn.className).toContain('bg-black');

    // Clicking Sign Out opens confirmation dialog without logging out yet
    await user.click(signOutBtn);
    expect(screen.getByRole('dialog')).toHaveTextContent(/sign out\?/i);
    expect(logoutMock).not.toHaveBeenCalled();

    // Dismissing keeps user signed in
    await user.click(screen.getByRole('button', { name: /stay signed in/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(logoutMock).not.toHaveBeenCalled();

    // Confirming calls logout and redirects to /login
    await user.click(screen.getByRole('button', { name: /^sign out$/i }));
    const confirmSignOutBtn = screen.getByRole('button', { name: /confirm sign out/i });
    expect(confirmSignOutBtn.className).toContain('bg-black');
    await user.click(confirmSignOutBtn);

    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
  });
});
