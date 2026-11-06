import React from 'react';

export default function AboutPage({ onNavigate }) {
  return (
    <div style={{ background: '#F7F9FC', minHeight: 'calc(100vh - 80px)', padding: '40px 0 60px' }}>
      <div className="container" style={{ maxWidth: '1080px', margin: '0 auto', padding: '0 20px' }}>
        {/* Breadcrumb Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: '#52627A', marginBottom: '16px' }}>
          <button
            type="button"
            className="auth-link-btn"
            onClick={() => onNavigate && onNavigate('landing')}
            style={{ color: '#0FAD9F', fontWeight: 600, padding: 0 }}
          >
            Home
          </button>
          <span>/</span>
          <span style={{ color: '#101828', fontWeight: 600 }}>About Us</span>
        </div>

        {/* Hero Section */}
        <div style={{ textAlign: 'center', marginBottom: '44px' }}>
          <span className="badge badge-teal" style={{ marginBottom: '12px' }}>
            Our Mission & Campus Commitment
          </span>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#101828', margin: '0 0 14px 0' }}>
            Empowering Campus Life with Trusted Accommodations
          </h1>
          <p style={{ color: '#52627A', fontSize: '1.08rem', maxWidth: '680px', margin: '0 auto', lineHeight: 1.6 }}>
            Nivasa Hub was built to eliminate the exploitation, inflated brokerages, and safety uncertainties that students and faculty face when relocating for higher education.
          </p>
        </div>

        {/* Mission & Problem Statement Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '40px' }}>
          <div className="saas-card" style={{ padding: '28px' }}>
            <div style={{ fontSize: '2rem', marginBottom: '12px' }}>🎯</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#101828', margin: '0 0 10px 0' }}>
              The Challenge We Address
            </h3>
            <p style={{ color: '#52627A', fontSize: '0.92rem', lineHeight: 1.7, margin: 0 }}>
              Every semester, thousands of scholars relocate to unfamiliar cities for university programs. They frequently face predatory real-estate brokers demanding exorbitant commissions, fake photo listings, inflated security deposits, and unresponsive landlords when maintenance issues arise.
            </p>
          </div>

          <div className="saas-card" style={{ padding: '28px' }}>
            <div style={{ fontSize: '2rem', marginBottom: '12px' }}>🛡️</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#101828', margin: '0 0 10px 0' }}>
              Our Campus Solution
            </h3>
            <p style={{ color: '#52627A', fontSize: '0.92rem', lineHeight: 1.7, margin: 0 }}>
              Nivasa Hub creates an open, verified digital accommodation bridge directly between academic scholars and reputable local room owners. With zero brokerage, verified image signatures, direct host chat, and a formal administrative grievance desk, students find a peaceful study haven with confidence.
            </p>
          </div>
        </div>

        {/* Core Pillars */}
        <div style={{ marginBottom: '44px' }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#101828', textAlign: 'center', marginBottom: '28px' }}>
            The Four Pillars of Nivasa Hub
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ fontSize: '1.6rem', marginBottom: '10px' }}>💸</div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#101828' }}>100% Zero Brokerage</h4>
              <p style={{ margin: 0, color: '#52627A', fontSize: '0.85rem', lineHeight: 1.6 }}>
                Direct landlord-to-student connection. Neither party ever pays broker commissions or connection fees.
              </p>
            </div>

            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ fontSize: '1.6rem', marginBottom: '10px' }}>🔐</div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#101828' }}>Verified Listings</h4>
              <p style={{ margin: 0, color: '#52627A', fontSize: '0.85rem', lineHeight: 1.6 }}>
                Every room listing is reviewed by administrators with real file-signature checks on all uploaded photos.
              </p>
            </div>

            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ fontSize: '1.6rem', marginBottom: '10px' }}>🎓</div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#101828' }}>Campus Proximity</h4>
              <p style={{ margin: 0, color: '#52627A', fontSize: '0.85rem', lineHeight: 1.6 }}>
                Verified distances from university department gates and library centers for safe daily commuting.
              </p>
            </div>

            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ fontSize: '1.6rem', marginBottom: '10px' }}>🚩</div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#101828' }}>Grievance Redressal</h4>
              <p style={{ margin: 0, color: '#52627A', fontSize: '0.85rem', lineHeight: 1.6 }}>
                Official dispute and scam report tracking investigated by platform administrators with transparent resolution notes.
              </p>
            </div>
          </div>
        </div>

        {/* Student Safety Pledge Card */}
        <div className="saas-card" style={{
          background: 'linear-gradient(135deg, rgba(15, 173, 159, 0.08) 0%, rgba(255, 255, 255, 0.95) 100%)',
          border: '1px solid rgba(15, 173, 159, 0.25)',
          padding: '32px',
          marginBottom: '40px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
            <span style={{ fontSize: '1.6rem' }}>📜</span>
            <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#101828', margin: 0 }}>
              The Nivasa Hub Student Safety Pledge
            </h3>
          </div>
          <p style={{ color: '#52627A', fontSize: '0.94rem', lineHeight: 1.7, margin: '0 0 16px 0' }}>
            We pledge that every student and teacher using Nivasa Hub has the right to safe, sanitary, and dignified living conditions. We commit to actively removing fraudulent hosts, swiftly resolving student grievances, and protecting user privacy.
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate && onNavigate('find-accommodation')}
            >
              🔍 Browse Stays
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate && onNavigate('contact')}
            >
              📞 Contact Grievance Desk
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
