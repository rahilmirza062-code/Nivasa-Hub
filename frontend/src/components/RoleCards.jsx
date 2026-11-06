import React from 'react';

export default function RoleCards({ onNavigate }) {
  const handleOwnerClick = (e) => {
    e.preventDefault();
    if (onNavigate) {
      onNavigate('register', 'room_owner');
    } else {
      const el = document.getElementById('featured');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleStudentClick = (e) => {
    e.preventDefault();
    if (onNavigate) {
      onNavigate('find-accommodation');
    } else {
      const el = document.getElementById('search');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAdminClick = (e) => {
    e.preventDefault();
    if (onNavigate) {
      onNavigate('how-it-works');
    } else {
      const el = document.getElementById('how-it-works');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const roles = [
    {
      role: 'Student & Teacher',
      badge: 'Tenant Community',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
          <path d="M6 12v5c3 3 9 3 12 0v-5"/>
        </svg>
      ),
      description: 'Discover peaceful, verified rooms and PG accommodation tailored specifically to academic lifestyles with zero brokerage fees.',
      features: [
        'Search by college name and walking distance',
        'Transparent rent & verified security deposit rules',
        'Direct contact with property owners — no brokers',
        'Authentic peer reviews from fellow students & faculty'
      ],
      actionText: 'Find Accommodation',
      actionHref: '#search',
      buttonClass: 'btn-outline-teal',
      onClick: handleStudentClick
    },
    {
      role: 'Room Owner',
      badge: 'Property Host',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
      ),
      description: 'List your rooms, flats, or PG hostels directly to verified college students and respectful academic faculty without middleman cuts.',
      features: [
        'Free listing submission with high-quality photos',
        'Receive genuine enquiries from college members',
        'Set custom house rules, gate curfews, and meal options',
        'Direct tenant communication & occupancy tracking'
      ],
      actionText: 'List Your Property',
      actionHref: '#register',
      buttonClass: 'btn-primary',
      onClick: handleOwnerClick
    },
    {
      role: 'Platform Admin',
      badge: 'Trust & Governance',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          <path d="m9 12 2 2 4-4"/>
        </svg>
      ),
      description: 'Ensuring absolute trust, safety, and legitimacy through strict property inspections and college identity verification.',
      features: [
        'Review and approve owner listing submissions',
        'Audit campus affiliations and student/faculty ID proofs',
        'Moderate user ratings and community reviews',
        'Investigate grievance reports and remove fraudulent listings'
      ],
      actionText: 'Admin Governance',
      actionHref: '#how-it-works',
      buttonClass: 'btn-secondary',
      onClick: handleAdminClick
    }
  ];

  return (
    <section id="roles" className="section section-alt">
      <div className="container">
        <div className="section-header">
          <div className="section-tag">Role Architecture</div>
          <h2 className="section-title">Built Specifically for the Campus Ecosystem</h2>
          <p className="section-subtitle">
            Nivasa Hub bridges the gap between academic tenants, local accommodation owners,
            and platform administrators for a transparent, fraud-free housing experience.
          </p>
        </div>

        <div className="roles-grid">
          {roles.map((item, idx) => (
            <div key={idx} className="role-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <div className="role-icon-box">{item.icon}</div>
                <span className="badge badge-teal">{item.badge}</span>
              </div>

              <h3 className="role-title">{item.role}</h3>
              <p className="role-desc">{item.description}</p>

              <ul className="role-features">
                {item.features.map((feat, fIdx) => (
                  <li key={fIdx} className="role-feature-item">
                    <span className="check-icon">✓</span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {item.onClick ? (
                <button
                  type="button"
                  className={`btn ${item.buttonClass}`}
                  style={{ width: '100%', marginTop: 'auto' }}
                  onClick={item.onClick}
                >
                  {item.actionText}
                </button>
              ) : (
                <a
                  href={item.actionHref}
                  className={`btn ${item.buttonClass}`}
                  style={{ width: '100%', marginTop: 'auto' }}
                >
                  {item.actionText}
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
