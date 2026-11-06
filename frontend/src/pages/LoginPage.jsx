import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

// Segmented role configurations
const ROLE_CONFIG = {
  student_teacher: {
    id: 'student_teacher',
    label: 'Student / Teacher',
    badge: 'Student & Faculty',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
        <path d="M6 12v5c3 3 9 3 12 0v-5"/>
      </svg>
    ),
    title: 'Student / Teacher Portal',
    subtitle: 'Sign in to access your bookmarked stays, campus proximity searches, and host contacts',
    emailPlaceholder: 'scholar@university.edu',
    allowedRoles: ['student', 'teacher'],
    mismatchMessage: (actualRole) =>
      `Role Mismatch: This account is registered as a ${actualRole === 'room_owner' ? 'Room Owner' : actualRole === 'admin' ? 'Platform Administrator' : actualRole}. Please switch to the ${actualRole === 'room_owner' ? 'Room Owner' : 'Platform Admin'} tab above to sign in.`
  },
  room_owner: {
    id: 'room_owner',
    label: 'Room Owner',
    badge: 'Property Host',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
    title: 'Room Owner Portal',
    subtitle: 'Sign in to manage your student accommodations, vacancies, pricing, and house rules',
    emailPlaceholder: 'landlord@hostingservice.com',
    allowedRoles: ['room_owner'],
    mismatchMessage: (actualRole) =>
      `Role Mismatch: This account is registered as a ${actualRole === 'admin' ? 'Platform Administrator' : 'Student / Teacher (Faculty)'}. Please switch to the ${actualRole === 'admin' ? 'Platform Admin' : 'Student / Teacher'} tab above to sign in.`
  },
  admin: {
    id: 'admin',
    label: 'Platform Admin',
    badge: 'Platform Governance',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        <path d="m9 12 2 2 4-4"/>
      </svg>
    ),
    title: 'Platform Admin Portal',
    subtitle: 'Restricted administrative access for property moderation, safety audits, and platform governance',
    emailPlaceholder: 'admin@nivasahub.local',
    allowedRoles: ['admin'],
    mismatchMessage: (_actualRole) =>
      'Access Denied: This account does not possess Platform Administrator governance privileges.'
  }
};

export default function LoginPage({ onNavigate }) {
  const { login, logout, error: authContextError, clearError } = useAuth();

  // Selected portal role: 'student_teacher' | 'room_owner' | 'admin'
  const [selectedRole, setSelectedRole] = useState('student_teacher');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const currentConfig = ROLE_CONFIG[selectedRole];

  const handleRoleSelect = (roleKey) => {
    setSelectedRole(roleKey);
    setFormError('');
    if (clearError) clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError('');
    if (clearError) clearError();

    if (!email.trim()) {
      setFormError('Please enter your email address.');
      return;
    }
    if (!password) {
      setFormError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login({ email: email.trim(), password });

      if (result.success && result.user) {
        const userRole = result.user.role;
        const config = ROLE_CONFIG[selectedRole];

        // Strict role validation against selected portal tab
        if (!config.allowedRoles.includes(userRole)) {
          // Immediately log out to clear the session cookie so user is not left in mismatched session
          await logout();
          setFormError(config.mismatchMessage(userRole));
          return;
        }

        // Role verified! Navigate to appropriate role-specific workspace
        if (onNavigate) {
          if (userRole === 'admin') {
            onNavigate('admin-dashboard');
          } else if (userRole === 'room_owner') {
            onNavigate('owner-dashboard');
          } else {
            onNavigate('student-dashboard');
          }
        }
      } else {
        setFormError(result.message || 'Invalid email or password.');
      }
    } catch (err) {
      setFormError(err.message || 'An unexpected authentication error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        {/* Brand Icon & Dynamic Header */}
        <div className="auth-card-header">
          <div className="brand-icon" style={{ width: '44px', height: '44px', margin: '0 auto 16px' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <h2 className="auth-title">{currentConfig.title}</h2>
          <p className="auth-subtitle">{currentConfig.subtitle}</p>
        </div>

        {/* Role Selection Segmented Control */}
        <div className="role-selector-wrap" style={{ marginBottom: '24px' }}>
          <label className="role-selector-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Sign in as:</span>
            <span style={{ fontSize: '0.74rem', color: 'var(--teal-400)', textTransform: 'none', fontWeight: 600 }}>
              {currentConfig.badge}
            </span>
          </label>
          <div className="role-buttons-grid" role="tablist" aria-label="Login role selection">
            {Object.values(ROLE_CONFIG).map((cfg) => {
              const isSelected = selectedRole === cfg.id;
              return (
                <button
                  key={cfg.id}
                  type="button"
                  id={`role-btn-${cfg.id}`}
                  role="tab"
                  aria-selected={isSelected}
                  className={`role-choice-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => handleRoleSelect(cfg.id)}
                  style={{
                    position: 'relative',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    minHeight: '76px',
                    justifyContent: 'center',
                    textAlign: 'center',
                    cursor: 'pointer'
                  }}
                >
                  {isSelected && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '6px',
                        right: '8px',
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--teal-400)',
                        boxShadow: '0 0 6px var(--teal-400)'
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="role-choice-icon" style={{ color: isSelected ? 'var(--teal-300)' : 'var(--text-muted)' }}>
                    {cfg.icon}
                  </span>
                  <span className="role-choice-text" style={{ color: isSelected ? '#ffffff' : 'var(--text-secondary)', lineHeight: 1.25, fontWeight: isSelected ? 700 : 600 }}>
                    {cfg.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error notification */}
        {(formError || authContextError) && (
          <div className="auth-alert-error" role="alert" style={{ marginBottom: '18px' }}>
            <span>⚠️</span>
            <span>{formError || authContextError}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="login-email">Email Address</label>
            <div className="input-with-icon">
              <span className="input-icon">✉️</span>
              <input
                id="login-email"
                type="email"
                className="search-input"
                placeholder={currentConfig.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="login-password">Password</label>
            </div>
            <div className="input-with-icon">
              <span className="input-icon">🔑</span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="search-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary auth-submit-btn"
            disabled={isSubmitting}
            style={{ marginTop: '8px' }}
          >
            {isSubmitting ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="status-dot online"></span> Authenticating...
              </span>
            ) : (
              `Sign In as ${currentConfig.label}`
            )}
          </button>
        </form>

        {/* Footer Links */}
        <div className="auth-card-footer">
          {selectedRole === 'admin' ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              🛡️ <strong>Platform Administrator Notice:</strong> Admin accounts are provisioned via administrative CLI bootstrap and cannot be created publicly.
            </p>
          ) : (
            <p>
              Don't have an account yet?{' '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => onNavigate && onNavigate('register')}
              >
                Create Account
              </button>
            </p>
          )}
          <div style={{ marginTop: '14px' }}>
            <button
              type="button"
              className="auth-link-btn"
              style={{ color: 'var(--text-muted)' }}
              onClick={() => onNavigate && onNavigate('landing')}
            >
              ← Back to Landing Page
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
