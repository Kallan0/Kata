import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../lib/format';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navPillClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'px-lg py-xs rounded-pill bg-surface text-ink font-label text-meta shadow-sm transition-all duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy'
      : 'px-lg py-xs rounded-pill text-ink hover:text-burgundy font-label text-meta transition-colors duration-stepper ease-stepper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy';

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-lg px-lg md:px-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-sm rounded-pill text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2"
        >
          <span className="h-2.5 w-2.5 rounded-pill bg-burgundy" aria-hidden="true" />
          <span className="font-title text-card-title tracking-tight text-ink">Eventful</span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-xs rounded-pill bg-neutral-soft p-xs sm:flex"
        >
          <NavLink to="/" end className={navPillClass}>
            Explore
          </NavLink>
          <NavLink to="/bookings" className={navPillClass}>
            My Bookings
          </NavLink>
          {user.role === 'ADMIN' && (
            <NavLink to="/admin" className={navPillClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-sm">
          <div className="inline-flex items-center gap-sm rounded-pill border border-border bg-surface py-xs pl-xs pr-md">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-burgundy font-label text-label-xs text-on-accent">
              {getInitials(user.name)}
            </span>
            <span className="hidden font-label text-meta text-ink md:inline">{user.name}</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-pill px-md py-xs font-label text-meta text-muted transition-colors duration-stepper ease-stepper hover:bg-neutral-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Compact mobile nav bar matching pill aesthetic */}
      <nav
        aria-label="Mobile"
        className="flex items-center justify-center gap-xs border-t border-border bg-neutral-soft/80 px-lg py-xs sm:hidden"
      >
        <NavLink to="/" end className={navPillClass}>
          Explore
        </NavLink>
        <NavLink to="/bookings" className={navPillClass}>
          My Bookings
        </NavLink>
        {user.role === 'ADMIN' && (
          <NavLink to="/admin" className={navPillClass}>
            Admin
          </NavLink>
        )}
      </nav>
    </header>
  );
}
