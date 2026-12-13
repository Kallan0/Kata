import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../lib/format';
import { ConfirmDialog } from './ConfirmDialog';

function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const navPillClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'px-4 py-1 rounded-pill bg-surface text-ink font-label text-meta shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
      : 'px-4 py-1 rounded-pill text-ink hover:text-burgundy font-label text-meta transition-colors duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy';

  return (
    <>
      <NavLink to="/" end className={navPillClass}>
        Explore
      </NavLink>
      <NavLink to="/bookings" className={navPillClass}>
        My Bookings
      </NavLink>
      {isAdmin && (
        <NavLink to="/admin" className={navPillClass}>
          Admin
        </NavLink>
      )}
    </>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) {
    return null;
  }

  const isAdmin = user.role === 'ADMIN';

  const handleConfirmLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      setConfirmOpen(false);
      navigate('/login');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-pill text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2"
          >
            <span className="h-2.5 w-2.5 rounded-pill bg-burgundy" aria-hidden="true" />
            <span className="font-title text-card-title tracking-tight text-ink">Eventful</span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 rounded-pill bg-neutral-soft p-1 sm:flex"
          >
            <NavLinks isAdmin={isAdmin} />
          </nav>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface py-1 pl-1 pr-3">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-burgundy font-label text-label-xs text-on-accent">
                {getInitials(user.name)}
              </span>
              <span className="hidden font-label text-meta text-ink md:inline">{user.name}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="rounded-pill bg-black px-3.5 py-1.5 font-label text-meta text-on-accent transition-colors duration-stepper ease-stepper hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
            >
              Sign Out
            </button>
          </div>
        </div>

        <nav
          aria-label="Mobile"
          className="flex items-center justify-center gap-1 border-t border-border bg-neutral-soft/80 px-4 py-1 sm:hidden"
        >
          <NavLinks isAdmin={isAdmin} />
        </nav>
      </header>

      <ConfirmDialog
        open={confirmOpen}
        title="Sign Out?"
        description="You will be signed out of your current Eventful session."
        cancelLabel="Stay Signed In"
        confirmLabel="Confirm Sign Out"
        confirmingLabel="Signing out..."
        confirmVariant="black"
        busy={signingOut}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </>
  );
}
