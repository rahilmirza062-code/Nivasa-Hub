import React, { useState } from 'react';

export default function Navbar({ healthData, isHealthLoading }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="navbar" role="navigation" aria-label="Main Navigation">
      <div className="container navbar-inner">
        <a href="#hero" className="brand-link" aria-label="Nivasa Hub Home">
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

        <ul className="nav-links">
          <li><a href="#search" className="nav-link">Find Rooms</a></li>
          <li><a href="#roles" className="nav-link">Roles</a></li>
          <li><a href="#featured" className="nav-link">Featured PGs</a></li>
          <li><a href="#how-it-works" className="nav-link">How It Works</a></li>
          <li>
            <div className="status-pill" title={healthData ? `Backend: ${healthData.status} | DB: ${healthData.database?.message}` : 'Connecting to API...'}>
              <span className={`status-dot ${healthData?.status === 'ok' ? 'online' : 'offline'}`}></span>
              <span>
                {isHealthLoading 
                  ? 'API: Checking...' 
                  : healthData?.status === 'ok' 
                    ? 'Backend API Live' 
                    : 'Backend Standalone'}
              </span>
            </div>
          </li>
        </ul>

        <div className="nav-actions">
          <button 
            type="button" 
            className="btn btn-secondary btn-sm"
            onClick={() => alert('Authentication will be fully integrated in Step 2. You will be able to sign in as Student, Teacher, Room Owner, or Admin.')}
          >
            Sign In
          </button>
          <a href="#roles" className="btn btn-primary btn-sm">
            List a Room
          </a>
          <button 
            type="button" 
            className="mobile-nav-toggle"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div style={{
          background: 'var(--bg-card)',
          padding: '16px 24px',
          borderBottom: '1px solid var(--border-medium)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <a href="#search" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Find Rooms</a>
          <a href="#roles" className="nav-link" onClick={() => setMobileMenuOpen(false)}>User Roles</a>
          <a href="#featured" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Featured Demo Listings</a>
          <a href="#how-it-works" className="nav-link" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
          <div className="status-pill" style={{ alignSelf: 'flex-start' }}>
            <span className={`status-dot ${healthData?.status === 'ok' ? 'online' : 'offline'}`}></span>
            <span>API: {healthData?.status === 'ok' ? 'Online' : 'Offline / Detached'}</span>
          </div>
        </div>
      )}
    </nav>
  );
}
