import React from 'react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer-grid">
          {/* Brand Col */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div className="brand-icon" style={{ width: '32px', height: '32px' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </div>
              <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>Nivasa Hub</span>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.6 }}>
              A dedicated academic housing network built to eliminate brokerages and connect students and faculty directly with verified room hosts near university campuses.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span className="badge badge-teal">Zero Brokerage</span>
              <span className="badge badge-teal">Verified Hosts</span>
              <span className="badge badge-teal">Grievance Redressal</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="footer-col-title">Navigation</h4>
            <ul className="footer-links">
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('landing')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('find-accommodation')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  Find Accommodations
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('how-it-works')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('about')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('contact')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  Contact Desk
                </button>
              </li>
            </ul>
          </div>

          {/* Platform Workspaces */}
          <div>
            <h4 className="footer-col-title">Workspaces</h4>
            <ul className="footer-links">
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('login')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  Student & Faculty Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('register', 'room_owner')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  Room Owner Host Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => onNavigate && onNavigate('login')}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                  Platform Admin Console
                </button>
              </li>
            </ul>
          </div>

          {/* Campus Support & Grievance */}
          <div>
            <h4 className="footer-col-title">Campus Grievance Desk</h4>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '10px', lineHeight: 1.5 }}>
              Have an issue with a listing or host conduct? Submit an official grievance.
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              📧 <strong>Support:</strong> support@nivasahub.edu<br />
              🛡️ <strong>Grievances:</strong> grievance@nivasahub.edu
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Nivasa Hub — Campus Accommodation Network. All rights reserved.</p>
          <p style={{ color: 'var(--teal-400)' }}>
            100% Zero-Brokerage Campus Housing Platform
          </p>
        </div>
      </div>
    </footer>
  );
}
