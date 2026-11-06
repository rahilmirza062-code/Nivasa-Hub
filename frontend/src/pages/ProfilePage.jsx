import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage({ onNavigate }) {
  const { user, updateProfile, logout } = useAuth();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYearOrDesignation, setAcademicYearOrDesignation] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      if (user.profile) {
        setDepartment(user.profile.department || '');
        setAcademicYearOrDesignation(user.profile.academicYearOrDesignation || '');
        setCollegeName(user.profile.collegeName || '');
        setBusinessName(user.profile.businessName || '');
        setAlternatePhone(user.profile.alternatePhone || '');
      }
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Full name is required (at least 2 characters).');
      return;
    }

    setIsSubmitting(true);

    const payload = {
      full_name: fullName.trim(),
      phone: phone.trim() || null,
      ...(user?.role === 'student' || user?.role === 'teacher' ? {
        department: department.trim() || null,
        academic_year_or_designation: academicYearOrDesignation.trim() || null,
        college_name: collegeName.trim() || null
      } : {}),
      ...(user?.role === 'room_owner' ? {
        business_name: businessName.trim() || null,
        alternate_phone: alternatePhone.trim() || null
      } : {})
    };

    const result = await updateProfile(payload);
    setIsSubmitting(false);

    if (result.success) {
      setSuccessMsg('Your profile has been updated successfully!');
    } else {
      setErrorMsg(result.message || 'Failed to update profile.');
    }
  };

  if (!user) return null;

  const roleLabelMap = {
    student: 'Student',
    teacher: 'Teacher / Faculty',
    room_owner: 'Room Owner / Host',
    admin: 'Administrator'
  };

  return (
    <div className="container" style={{ padding: '48px 24px', maxWidth: '800px' }}>
      {/* Breadcrumb / Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
        <div>
          <button
            type="button"
            className="auth-link-btn"
            style={{ color: 'var(--text-muted)', marginBottom: '8px' }}
            onClick={() => onNavigate && onNavigate('dashboard')}
          >
            ← Back to Dashboard
          </button>
          <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Account Profile</h1>
        </div>

        <span className="badge badge-teal" style={{ padding: '6px 14px', fontSize: '0.85rem' }}>
          Role: {roleLabelMap[user.role] || user.role}
        </span>
      </div>

      {/* Profile Overview Card */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-medium)',
        borderRadius: 'var(--radius-lg)',
        padding: '32px',
        boxShadow: 'var(--shadow-md)',
        marginBottom: '32px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '24px', flexWrap: 'wrap' }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, var(--teal-600) 0%, #0f172a 100%)',
            border: '2px solid var(--teal-400)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.8rem',
            fontWeight: 800,
            color: '#fff'
          }}>
            {user.fullName ? user.fullName[0].toUpperCase() : 'U'}
          </div>

          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>{user.fullName}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{user.email}</p>
          </div>

          <div style={{ marginLeft: 'auto', display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span className="badge badge-demo" title="Document verification will be uploaded in Step 3">
              ⚠️ Status: Unverified
            </span>
          </div>
        </div>

        {/* Informational banner about Step 3 verification */}
        <div style={{
          background: 'rgba(20, 184, 166, 0.08)',
          border: '1px solid rgba(20, 184, 166, 0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '14px 18px',
          fontSize: '0.86rem',
          color: 'var(--teal-300, #5eead4)',
          marginBottom: '28px'
        }}>
          <strong>🛡️ Campus Trust & Verification:</strong> Official campus identity proof or property deed verification
          will be submitted and inspected by administration in Step 3.
        </div>

        {/* Alerts */}
        {successMsg && (
          <div className="auth-alert-success" role="status" style={{ marginBottom: '20px' }}>
            <span>✅</span>
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="auth-alert-error" role="alert" style={{ marginBottom: '20px' }}>
            <span>⚠️</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Edit Profile Form */}
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-row-2">
            <div className="auth-field">
              <label htmlFor="prof-name">Full Name *</label>
              <input
                id="prof-name"
                type="text"
                className="search-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="prof-email">Email Address (Locked)</label>
              <input
                id="prof-email"
                type="email"
                className="search-input"
                value={user.email}
                disabled
                style={{ opacity: 0.7, cursor: 'not-allowed', background: 'rgba(255,255,255,0.03)' }}
                title="Primary email address cannot be changed."
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="auth-field">
              <label htmlFor="prof-phone">Phone Number</label>
              <input
                id="prof-phone"
                type="tel"
                className="search-input"
                value={phone}
                placeholder="+91 98765 43210"
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="prof-role">Account Role (Locked)</label>
              <input
                id="prof-role"
                type="text"
                className="search-input"
                value={roleLabelMap[user.role] || user.role}
                disabled
                style={{ opacity: 0.7, cursor: 'not-allowed', background: 'rgba(255,255,255,0.03)' }}
                title="Security restriction: Users cannot modify their account role."
              />
            </div>
          </div>

          {/* Role specific profile fields */}
          {(user.role === 'student' || user.role === 'teacher') && (
            <div className="role-specific-card">
              <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--teal-400)', marginBottom: '14px' }}>
                Academic Profile Details
              </h4>

              <div className="auth-field" style={{ marginBottom: '14px' }}>
                <label htmlFor="prof-college">College / University Campus</label>
                <input
                  id="prof-college"
                  type="text"
                  className="search-input"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="e.g. Delhi University North Campus"
                />
              </div>

              <div className="form-row-2">
                <div className="auth-field">
                  <label htmlFor="prof-dept">Department</label>
                  <input
                    id="prof-dept"
                    type="text"
                    className="search-input"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Mechanical Engineering"
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="prof-desig">
                    {user.role === 'student' ? 'Academic Year' : 'Academic Designation'}
                  </label>
                  <input
                    id="prof-desig"
                    type="text"
                    className="search-input"
                    value={academicYearOrDesignation}
                    onChange={(e) => setAcademicYearOrDesignation(e.target.value)}
                    placeholder={user.role === 'student' ? 'e.g. 2nd Year B.Tech' : 'e.g. Associate Professor'}
                  />
                </div>
              </div>
            </div>
          )}

          {user.role === 'room_owner' && (
            <div className="role-specific-card">
              <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--teal-400)', marginBottom: '14px' }}>
                Property Host Details
              </h4>

              <div className="form-row-2">
                <div className="auth-field">
                  <label htmlFor="prof-biz">Business / Property Name</label>
                  <input
                    id="prof-biz"
                    type="text"
                    className="search-input"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Royal Scholars Living"
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="prof-altphone">Alternate Contact Phone</label>
                  <input
                    id="prof-altphone"
                    type="tel"
                    className="search-input"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="+91 98111 22334"
                  />
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '14px', marginTop: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving Changes...' : 'Save Profile Changes'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate && onNavigate('dashboard')}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ marginLeft: 'auto', borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171' }}
              onClick={async () => {
                await logout();
                if (onNavigate) onNavigate('landing');
              }}
            >
              Sign Out
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
