import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import './AuthNav.css';

export const AuthNav = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMenuOpen(false);
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  if (user) {
    return (
      <div className="auth-nav">
        <button className="mobile-menu-toggle" onClick={toggleMenu} aria-label="Toggle menu">
          <span className={`hamburger ${isMenuOpen ? 'open' : ''}`}>
            <span></span>
            <span></span>
            <span></span>
          </span>
        </button>
        <div className={`auth-nav-content ${isMenuOpen ? 'open' : ''}`}>
          <span className="user-info">
            {user.name} {user.role === 'admin' && <span className="admin-badge">Admin</span>}
          </span>
          <Link to="/cart" className="nav-link" onClick={() => setIsMenuOpen(false)}>
            Cart
          </Link>
          <Link to="/wishlist" className="nav-link" onClick={() => setIsMenuOpen(false)}>
            Wishlist
          </Link>
          <Link to="/orders" className="nav-link" onClick={() => setIsMenuOpen(false)}>
            Orders
          </Link>
          {user.role === 'admin' && (
            <Link to="/admin" className="admin-link" onClick={() => setIsMenuOpen(false)}>
              Admin Panel
            </Link>
          )}
          <button onClick={handleLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-nav">
      <button className="mobile-menu-toggle" onClick={toggleMenu} aria-label="Toggle menu">
        <span className={`hamburger ${isMenuOpen ? 'open' : ''}`}>
          <span></span>
          <span></span>
          <span></span>
        </span>
      </button>
      <div className={`auth-nav-content ${isMenuOpen ? 'open' : ''}`}>
        <Link to="/login" className="login-link" onClick={() => setIsMenuOpen(false)}>
          Login
        </Link>
        <Link to="/login?mode=register" className="register-link" onClick={() => setIsMenuOpen(false)}>
          Register
        </Link>
      </div>
    </div>
  );
};

