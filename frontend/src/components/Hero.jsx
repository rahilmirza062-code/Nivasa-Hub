import React from 'react';

export default function Hero() {
  return (
    <section id="hero" className="hero">
      <div className="container">
        <div className="hero-content">
          <div className="hero-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <span>Direct Campus Connect • Zero Brokerage • Verified Stays</span>
          </div>

          <h1 className="hero-title">
            Find Peaceful Rooms & PGs <br />
            <span className="text-gradient">Near Your College Campus</span>
          </h1>

          <p className="hero-description">
            Say goodbye to fake property listings, exorbitant broker commissions, and daily commuting stress. 
            Nivasa Hub connects verified college students and faculty members with trusted local room owners 
            and hostels within walking distance of campus.
          </p>

          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <a href="#search" className="btn btn-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              Explore Accommodations
            </a>
            <a href="#how-it-works" className="btn btn-secondary">
              How Platform Works
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
