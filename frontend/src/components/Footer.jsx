import React from 'react';

export default function Footer() {
  return (
    <footer className="footer">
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
              A dedicated academic housing network built to solve student and teacher accommodation discovery near university campuses.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span className="badge badge-teal">React + Vite</span>
              <span className="badge badge-teal">Node.js Express</span>
              <span className="badge badge-teal">MySQL 8.0</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="footer-col-title">Navigation</h4>
            <ul className="footer-links">
              <li><a href="#hero" className="footer-link">Home</a></li>
              <li><a href="#search" className="footer-link">Find Accommodations</a></li>
              <li><a href="#roles" className="footer-link">User Roles</a></li>
              <li><a href="#featured" className="footer-link">Featured Demo PGs</a></li>
              <li><a href="#how-it-works" className="footer-link">How It Works</a></li>
            </ul>
          </div>

          {/* Community & Roles */}
          <div>
            <h4 className="footer-col-title">Platform Roles</h4>
            <ul className="footer-links">
              <li><a href="#roles" className="footer-link">For Students</a></li>
              <li><a href="#roles" className="footer-link">For Teachers & Faculty</a></li>
              <li><a href="#roles" className="footer-link">For Room Owners</a></li>
              <li><a href="#roles" className="footer-link">Campus Coordinators</a></li>
              <li><a href="#roles" className="footer-link">Admin Verification</a></li>
            </ul>
          </div>

          {/* Academic Info & Contact */}
          <div>
            <h4 className="footer-col-title">Academic Project</h4>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '12px', lineHeight: 1.5 }}>
              <strong>Semester Capstone Project:</strong> Nivasa Hub<br />
              <strong>Version:</strong> Step 1 — Project Foundation
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              📧 <strong>Project Contact:</strong> support@nivasahub.local<br />
              🌐 <strong>GitHub Repository:</strong> Nivasa Hub
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Nivasa Hub — Academic Semester Project. All rights reserved.</p>
          <p>
            <span style={{ color: 'var(--amber-400)' }}>Notice:</span> All property listings in this prototype are demonstration samples.
          </p>
        </div>
      </div>
    </footer>
  );
}
