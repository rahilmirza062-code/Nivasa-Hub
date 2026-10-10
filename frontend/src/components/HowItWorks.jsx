import React from 'react';

export default function HowItWorks() {
  const steps = [
    {
      number: '01',
      title: 'Search by College & Distance',
      desc: 'Enter your university or college name. Filter by walking commute time, budget range, and room type (single, sharing, PG, or flat).',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      )
    },
    {
      number: '02',
      title: 'Review Verified Spaces & Rules',
      desc: 'Inspect genuine photos, check wifi speed, verify meal menus, security gates, curfews, and read feedback from verified campus peers.',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="16" y1="13" x2="8" y2="13"></line>
          <line x1="16" y1="17" x2="8" y2="17"></line>
          <polyline points="10 9 9 9 8 9"></polyline>
        </svg>
      )
    },
    {
      number: '03',
      title: 'Direct Connect & Move In',
      desc: 'Message or call room owners directly without paying a single rupee in middleman commissions. Settle in with peace of mind.',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
      )
    }
  ];

  return (
    <section id="how-it-works" className="section section-alt">
      <div className="container">
        <div className="section-header">
          <div className="section-tag">Simple Process</div>
          <h2 className="section-title">How Nivasa Hub Works</h2>
          <p className="section-subtitle">
            A transparent 3-step pathway designed to simplify student and faculty accommodation hunting.
          </p>
        </div>

        <div className="steps-grid">
          {steps.map((st, idx) => (
            <div key={idx} className="step-card">
              <span className="step-number">{st.number}</span>
              <div className="step-icon-wrap">{st.icon}</div>
              <h3 className="step-title">{st.title}</h3>
              <p className="step-desc">{st.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
