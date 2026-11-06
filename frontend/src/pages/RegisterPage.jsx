import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { DEMO_COLLEGES_SUGGESTIONS } from '../utils/demoData';

export default function RegisterPage({ onNavigate, initialRole = 'student' }) {
  const { register, error: authContextError, clearError } = useAuth();

  // Form states with role preselection support
  const [role, setRole] = useState(
    ['student', 'teacher', 'room_owner'].includes(initialRole) ? initialRole : 'student'
  );

  // Sync role if initialRole prop changes dynamically
  React.useEffect(() => {
    if (initialRole && ['student', 'teacher', 'room_owner'].includes(initialRole)) {
      setRole(initialRole);
    }
  }, [initialRole]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Academic role fields
  const [collegeName, setCollegeName] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYearOrDesignation, setAcademicYearOrDesignation] = useState('');

  // Room Owner role fields
  const [businessName, setBusinessName] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');

  const handleRoleChange = (newRole) => {
    // Explicitly enforce that admin cannot be chosen
    if (newRole === 'admin') return;
    setRole(newRole);
    setFormErrors([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormErrors([]);
    setSuccessMessage('');
    clearError();

    const errors = [];

    // Client-side validation checks
    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.push('Full name is required (at least 2 characters).');
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.push('A valid email address is required.');
    }
    if (!password || password.length < 6) {
      errors.push('Password must be at least 6 characters long.');
    }
    if (password !== confirmPassword) {
      errors.push('Passwords do not match.');
    }

    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || undefined,
        password,
        confirm_password: confirmPassword,
        role,
        ...(role === 'student' || role === 'teacher' ? {
          college_name: collegeName.trim() || undefined,
          department: department.trim() || undefined,
          academic_year_or_designation: academicYearOrDesignation.trim() || undefined
        } : {}),
        ...(role === 'room_owner' ? {
          business_name: businessName.trim() || undefined,
          alternate_phone: alternatePhone.trim() || undefined
        } : {})
      };

      const result = await register(payload);

      if (result.success) {
        setSuccessMessage('Account created successfully! Redirecting to your workspace...');
        setTimeout(() => {
          if (onNavigate) {
            if (role === 'room_owner') {
              onNavigate('owner-dashboard');
            } else {
              onNavigate('student-dashboard');
            }
          }
        }, 1200);
      } else {
        const errorList = Array.isArray(result.errors) && result.errors.length > 0
          ? result.errors
          : [result.message || 'Registration failed'];
        setFormErrors(errorList);
      }
    } catch (err) {
      setFormErrors([err.message || 'An unexpected registration error occurred.']);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card auth-card-wide">
        {/* Header */}
        <div className="auth-card-header">
          <div className="brand-icon" style={{ width: '44px', height: '44px', margin: '0 auto 16px' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <h2 className="auth-title">Join Nivasa Hub</h2>
          <p className="auth-subtitle">Create your campus housing account with zero broker middleman fees</p>
        </div>

        {/* Role Selector Tabs */}
        <div className="role-selector-wrap">
          <span className="role-selector-label">I am joining as:</span>
          <div className="role-buttons-grid">
            <button
              type="button"
              className={`role-choice-btn ${role === 'student' ? 'active' : ''}`}
              onClick={() => handleRoleChange('student')}
            >
              <span className="role-choice-icon">🎓</span>
              <span className="role-choice-text">College Student</span>
            </button>
            <button
              type="button"
              className={`role-choice-btn ${role === 'teacher' ? 'active' : ''}`}
              onClick={() => handleRoleChange('teacher')}
            >
              <span className="role-choice-icon">👨‍🏫</span>
              <span className="role-choice-text">Teacher / Faculty</span>
            </button>
            <button
              type="button"
              className={`role-choice-btn ${role === 'room_owner' ? 'active' : ''}`}
              onClick={() => handleRoleChange('room_owner')}
            >
              <span className="role-choice-icon">🏠</span>
              <span className="role-choice-text">Room / PG Owner</span>
            </button>
          </div>
        </div>

        {/* Success or Error Alerts */}
        {successMessage && (
          <div className="auth-alert-success" role="status">
            <span>✅</span>
            <span>{successMessage}</span>
          </div>
        )}

        {formErrors.length > 0 && (
          <div className="auth-alert-error" role="alert">
            <span>⚠️</span>
            <div>
              {formErrors.map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {/* Basic User Details */}
          <div className="form-row-2">
            <div className="auth-field">
              <label htmlFor="reg-name">Full Name *</label>
              <input
                id="reg-name"
                type="text"
                className="search-input"
                placeholder="e.g. Rahul Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="reg-email">Email Address *</label>
              <input
                id="reg-email"
                type="email"
                className="search-input"
                placeholder="name@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="auth-field">
              <label htmlFor="reg-phone">Phone Number (Optional)</label>
              <input
                id="reg-phone"
                type="tel"
                className="search-input"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label>Account Role</label>
              <input
                type="text"
                className="search-input"
                value={role === 'student' ? 'Student' : role === 'teacher' ? 'Teacher / Faculty' : 'Room Owner'}
                disabled
                style={{ opacity: 0.8, cursor: 'not-allowed', background: 'rgba(255,255,255,0.03)' }}
              />
            </div>
          </div>

          {/* Role-Specific Fields */}
          {(role === 'student' || role === 'teacher') && (
            <div className="role-specific-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--teal-400)' }}>
                  Academic Information
                </h4>
                <span className="badge badge-navy">Step 1 Preview (Unverified)</span>
              </div>

              <div className="auth-field" style={{ marginBottom: '14px' }}>
                <label htmlFor="reg-college">College or Campus Name</label>
                <input
                  id="reg-college"
                  type="text"
                  className="search-input"
                  placeholder="e.g. Delhi University North Campus, Pune Tech..."
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  list="colleges-list"
                />
                <datalist id="colleges-list">
                  {DEMO_COLLEGES_SUGGESTIONS.map((c, i) => (
                    <option key={i} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="form-row-2">
                <div className="auth-field">
                  <label htmlFor="reg-dept">Department</label>
                  <input
                    id="reg-dept"
                    type="text"
                    className="search-input"
                    placeholder="e.g. Computer Science, Physics"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="reg-designation">
                    {role === 'student' ? 'Academic Year' : 'Academic Designation'}
                  </label>
                  <input
                    id="reg-designation"
                    type="text"
                    className="search-input"
                    placeholder={role === 'student' ? 'e.g. 2nd Year B.Tech' : 'e.g. Assistant Professor'}
                    value={academicYearOrDesignation}
                    onChange={(e) => setAcademicYearOrDesignation(e.target.value)}
                  />
                </div>
              </div>

              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                ℹ️ Official campus student/teacher ID card verification will be uploaded in Step 3.
                Your initial profile will be labeled as <em>Unverified</em>.
              </p>
            </div>
          )}

          {role === 'room_owner' && (
            <div className="role-specific-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--teal-400)' }}>
                  Host Property Information
                </h4>
                <span className="badge badge-navy">Host Profile (Unverified)</span>
              </div>

              <div className="form-row-2">
                <div className="auth-field">
                  <label htmlFor="reg-biz">Property / Business Name (Optional)</label>
                  <input
                    id="reg-biz"
                    type="text"
                    className="search-input"
                    placeholder="e.g. Greenview Student Living"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="reg-altphone">Alternate Contact Phone</label>
                  <input
                    id="reg-altphone"
                    type="tel"
                    className="search-input"
                    placeholder="+91 98111 22233"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                  />
                </div>
              </div>

              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                ℹ️ Property ownership records and listing approval workflows will be managed by platform admin in Step 3.
              </p>
            </div>
          )}

          {/* Passwords */}
          <div className="form-row-2">
            <div className="auth-field">
              <label htmlFor="reg-pass">Create Password *</label>
              <div className="input-with-icon">
                <span className="input-icon">🔑</span>
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  className="search-input"
                  placeholder="Min 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="reg-conf">Confirm Password *</label>
              <div className="input-with-icon">
                <span className="input-icon">🔑</span>
                <input
                  id="reg-conf"
                  type={showPassword ? 'text' : 'password'}
                  className="search-input"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              id="show-pass-check"
              checked={showPassword}
              onChange={() => setShowPassword(!showPassword)}
            />
            <label htmlFor="show-pass-check" style={{ cursor: 'pointer' }}>Show password text</label>
          </div>

          {formErrors.length > 0 && (
            <div className="auth-alert-error" role="alert" style={{ marginTop: '16px' }}>
              <span>⚠️</span>
              <div>
                {formErrors.map((err, idx) => (
                  <div key={idx}>{err}</div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary auth-submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="status-dot online"></span> Creating Account...
              </span>
            ) : (
              'Complete Registration'
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="auth-card-footer">
          <p>
            Already have an account?{' '}
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => onNavigate && onNavigate('login')}
            >
              Sign In Instead
            </button>
          </p>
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
