import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ healthData, isHealthLoading, currentView, onNavigate }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    if (onNavigate) onNavigate('landing');
  };

  const getRoleDisplayName = (r) => {
    switch (r) {
      case 'student': return 'Student';
      case 'teacher': return 'Faculty';
      case 'room_owner': return 'Owner';
      case 'admin': return 'Admin';
      default: return r;
    }
  };

  const getDashboardView = () => {
    if (!user) return 'landing';
    if (user.role === 'admin') return 'admin-dashboard';
    if (user.role === 'room_owner') return 'owner-dashboard';
    return 'student-dashboard';
  };

  const isDashboardView = ['dashboard', 'admin-dashboard', 'owner-dashboard', 'student-dashboard'].includes(currentView);

  return (
    <nav className="navbar" role="navigation" aria-label="Main Navigation">
      <div className="container navbar-inner">
        {/* Brand Link */}
        <a
          href="#hero"
          className="brand-link"
          aria-label="Nivasa Hub Home"
          onClick={(e) => {
            e.preventDefault();
            if (onNavigate) onNavigate('landing');
          }}
        >
          <div className="brand-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <div className="brand-text-wrap">
            <span className="brand-name">Nivasa Hub</span>
            <span className="brand-tagline">Campus Housing Network</span>
          </div>
        </a>

        {/* Public Nav Links */}
        <ul className="nav-links">
          <li>
            <button
              type="button"
              className={`nav-link ${currentView === 'landing' ? 'active-link' : ''}`}
              onClick={() => onNavigate && onNavigate('landing')}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              Home
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`nav-link ${currentView === 'find-accommodation' ? 'active-link' : ''}`}
              onClick={() => onNavigate && onNavigate('find-accommodation')}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              Find Accommodation
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`nav-link ${currentView === 'how-it-works' ? 'active-link' : ''}`}
              onClick={() => onNavigate && onNavigate('how-it-works')}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              How It Works
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`nav-link ${currentView === 'about' ? 'active-link' : ''}`}
              onClick={() => onNavigate && onNavigate('about')}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              About Us
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`nav-link ${currentView === 'contact' ? 'active-link' : ''}`}
              onClick={() => onNavigate && onNavigate('contact')}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              Contact
            </button>
          </li>

          {/* Room Owner Host Portal Link */}
          {!isAuthenticated && (
            <li>
              <button
                type="button"
                className="nav-link"
                onClick={() => onNavigate && onNavigate('register', 'room_owner')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, color: '#0FAD9F' }}
                title="Room Owner & Host Accommodation Portal"
              >
                🏠 Owner Portal
              </button>
            </li>
          )}

          {/* Authenticated quick portal link */}
          {isAuthenticated && (
            <li>
              <button
                type="button"
                className={`nav-link ${isDashboardView ? 'active-link' : ''}`}
                onClick={() => onNavigate && onNavigate(getDashboardView())}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, color: '#0FAD9F' }}
              >
                ⚡ {user.role === 'admin' ? 'Admin Console' : user.role === 'room_owner' ? 'Owner Portal' : 'Student Portal'}
              </button>
            </li>
          )}

          <li>
            <div className="status-pill" title={healthData ? `Backend: ${healthData.status} | DB: ${healthData.database?.message}` : 'Connecting to API...'}>
              <span className={`status-dot ${healthData?.status === 'ok' ? 'online' : 'offline'}`}></span>
              <span>
                {isHealthLoading
                  ? 'Checking...'
                  : healthData?.status === 'ok'
                    ? 'API Live'
                    : 'Standalone'}
              </span>
            </div>
          </li>
        </ul>

        {/* Action Buttons */}
        <div className="nav-actions">
          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                className="user-nav-badge"
                onClick={() => onNavigate && onNavigate(getDashboardView())}
                title="Open your operational workspace"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: '#0d9488',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem'
                }}>
                  {user.fullName ? user.fullName[0].toUpperCase() : 'U'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, lineHeight: 1.2 }}>
                    {user.fullName.split(' ')[0]}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#0d9488', fontWeight: 600 }}>
                    {getRoleDisplayName(user.role)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleLogout}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate && onNavigate('login')}
              >
                Sign In
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate && onNavigate('register')}
              >
                Create Account
              </button>
            </>
          )}

          <button
            type="button"
            className="mobile-nav-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="mobile-menu-drawer"
          style={{
            background: '#FFFFFF',
            padding: '18px 24px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.08)'
          }}
        >
          <button
            type="button"
            className="nav-link"
            style={{ textAlign: 'left', background: 'none', border: 'none', color: '#101828', fontWeight: 600 }}
            onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('landing'); }}
          >
            Home
          </button>
          <button
            type="button"
            className="nav-link"
            style={{ textAlign: 'left', background: 'none', border: 'none', color: '#101828', fontWeight: 600 }}
            onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('find-accommodation'); }}
          >
            Find Accommodation
          </button>
          <button
            type="button"
            className="nav-link"
            style={{ textAlign: 'left', background: 'none', border: 'none', color: '#101828', fontWeight: 600 }}
            onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('how-it-works'); }}
          >
            How It Works
          </button>
          <button
            type="button"
            className="nav-link"
            style={{ textAlign: 'left', background: 'none', border: 'none', color: '#101828', fontWeight: 600 }}
            onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('about'); }}
          >
            About Us
          </button>
          <button
            type="button"
            className="nav-link"
            style={{ textAlign: 'left', background: 'none', border: 'none', color: '#101828', fontWeight: 600 }}
            onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('contact'); }}
          >
            Contact
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              className="nav-link"
              style={{ textAlign: 'left', background: 'none', border: 'none', color: '#0FAD9F', fontWeight: 700 }}
              onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('register', 'room_owner'); }}
            >
              🏠 Room Owner Host Portal
            </button>
          )}

          {isAuthenticated ? (
            <>
              <button
                type="button"
                className="nav-link"
                style={{ textAlign: 'left', background: 'none', border: 'none', color: '#0d9488', fontWeight: 700 }}
                onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate(getDashboardView()); }}
              >
                Open Workspace ({user.role})
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => { setMobileMenuOpen(false); handleLogout(); }}
                style={{ alignSelf: 'flex-start' }}
              >
                Sign Out
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('login'); }}
              >
                Sign In
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => { setMobileMenuOpen(false); onNavigate && onNavigate('register'); }}
              >
                Register
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
