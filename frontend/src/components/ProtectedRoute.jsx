import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({
  children,
  allowedRoles = [],
  onNavigate
}) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '50vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px'
      }}>
        <div className="status-dot online" style={{ width: '16px', height: '16px' }}></div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>Verifying secure session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container" style={{ padding: '80px 24px', textAlign: 'center', maxWidth: '540px' }}>
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-medium)',
          borderRadius: 'var(--radius-lg)',
          padding: '40px 30px',
          boxShadow: 'var(--shadow-lg)'
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '16px' }}>🔒</div>
          <h2 style={{ fontSize: '1.45rem', marginBottom: '12px' }}>Authentication Required</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '24px' }}>
            You need to be logged into your Nivasa Hub account to access this page.
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate && onNavigate('login')}
            >
              Sign In Now
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate && onNavigate('landing')}
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="container" style={{ padding: '80px 24px', textAlign: 'center', maxWidth: '540px' }}>
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: 'var(--radius-lg)',
          padding: '40px 30px',
          boxShadow: 'var(--shadow-lg)'
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '16px' }}>⛔</div>
          <h2 style={{ fontSize: '1.45rem', marginBottom: '12px', color: '#f87171' }}>Access Restricted</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '24px' }}>
            Your account role is <strong>{user.role}</strong>. This dashboard area is restricted to: {allowedRoles.join(', ')}.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate && onNavigate('dashboard')}
          >
            Go to Your Dashboard
          </button>
        </div>
      </div>
    );
  }

  return children;
}
