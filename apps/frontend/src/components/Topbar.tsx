import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';
import { Avatar } from './Avatar';

export function Topbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { notifyInfo } = useNotification();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function onClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    notifyInfo('Signed out.');
    navigate('/', { replace: true });
  }

  const displayName = user?.displayName || user?.email || 'Account';

  return (
    <header className="topbar">
      <NavLink className="brand" to="/">
        MY<span>ORG</span>
      </NavLink>

      <nav className="topbar-nav" aria-label="Main navigation">
        {isAuthenticated && (
          <Link className="topbar-username" to="/profile">
            {displayName}
          </Link>
        )}

        <div className="user-menu" ref={menuRef}>
          <button
            className="user-icon-button"
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="User menu"
          >
            {isAuthenticated ? (
              <Avatar
                src={user?.avatarUrl}
                name={user?.displayName}
                email={user?.email}
                size="sm"
              />
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20a8 8 0 0 1 16 0" />
              </svg>
            )}
          </button>

          {menuOpen && (
            <div className="user-dropdown" role="menu">
              {isAuthenticated ? (
                <>
                  <button
                    className="dropdown-item"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/profile');
                    }}
                  >
                    Profile
                  </button>
                  <button
                    className="dropdown-item dropdown-item-danger"
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <button
                  className="dropdown-item"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/login');
                  }}
                >
                  Log in
                </button>
              )}
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
