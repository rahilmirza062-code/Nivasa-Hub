import React, { useState } from 'react';

export default function ContactPage({ onNavigate }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('student');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmittedMessage(`Thank you, ${name}. Your message regarding "${subject || 'General Inquiry'}" has been delivered to the campus support desk. We will respond to ${email} within 24 hours.`);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    }, 600);
  };

  return (
    <div style={{ background: '#F7F9FC', minHeight: 'calc(100vh - 80px)', padding: '40px 0 60px' }}>
      <div className="container" style={{ maxWidth: '1080px', margin: '0 auto', padding: '0 20px' }}>
        {/* Breadcrumbs */}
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
          <span style={{ color: '#101828', fontWeight: 600 }}>Contact Us</span>
        </div>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <span className="badge badge-teal" style={{ marginBottom: '12px' }}>
            Campus Support & Grievance Desk
          </span>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#101828', margin: '0 0 12px 0' }}>
            Get in Touch with the Nivasa Hub Team
          </h1>
          <p style={{ color: '#52627A', fontSize: '1.05rem', maxWidth: '640px', margin: '0 auto', lineHeight: 1.6 }}>
            Have questions about accommodation listings, need help listing your property, or need assistance resolving a stay issue? We are here to help.
          </p>
        </div>

        {/* Main Grid: Contact Cards & Form */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '28px' }}>
          {/* Left Column: Direct Campus Contacts */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>🎓</span>
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#101828' }}>
                  Student & Faculty Support
                </h4>
              </div>
              <p style={{ margin: '0 0 6px 0', fontSize: '0.88rem', color: '#52627A' }}>
                For questions regarding bookings, landlord contact, and campus navigation.
              </p>
              <div style={{ fontSize: '0.9rem', color: '#0FAD9F', fontWeight: 600 }}>
                📧 support@nivasahub.edu
              </div>
            </div>

            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>🏠</span>
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#101828' }}>
                  Room Owner & Host Helpdesk
                </h4>
              </div>
              <p style={{ margin: '0 0 6px 0', fontSize: '0.88rem', color: '#52627A' }}>
                Assistance with listing creation, photo verification, and student enquiry management.
              </p>
              <div style={{ fontSize: '0.9rem', color: '#0FAD9F', fontWeight: 600 }}>
                📧 hosts@nivasahub.edu
              </div>
            </div>

            <div className="saas-card" style={{ padding: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>🛡️</span>
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#101828' }}>
                  Campus Grievance & Safety Officer
                </h4>
              </div>
              <p style={{ margin: '0 0 6px 0', fontSize: '0.88rem', color: '#52627A' }}>
                Formal dispute investigation, misleading listings, and security concerns.
              </p>
              <div style={{ fontSize: '0.9rem', color: '#dc2626', fontWeight: 600 }}>
                📧 grievance@nivasahub.edu
              </div>
            </div>

            <div className="saas-card" style={{ padding: '22px', background: '#FFFFFF' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>📍</span>
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#101828' }}>
                  Campus Liaison Office
                </h4>
              </div>
              <p style={{ margin: '0 0 4px 0', fontSize: '0.88rem', color: '#52627A' }}>
                University Sub-Center, Ganeshkhind Road, Pune, Maharashtra 411007
              </p>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#52627A' }}>
                🕒 Mon - Sat: 9:00 AM - 6:00 PM IST
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Contact Form */}
          <div className="saas-card" style={{ padding: '30px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.3rem', fontWeight: 800, color: '#101828' }}>
              Send an Inquiry to Campus Desk
            </h3>
            <p style={{ color: '#52627A', fontSize: '0.88rem', margin: '0 0 20px 0' }}>
              We review and reply to all campus inquiries within one business day.
            </p>

            {submittedMessage && (
              <div className="auth-alert-success" style={{ marginBottom: '20px' }}>
                <span>✓</span>
                <span>{submittedMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label htmlFor="contact-full-name-input" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                    Your Full Name *
                  </label>
                  <input
                    id="contact-full-name-input"
                    type="text"
                    className="form-control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="contact-email-input" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                    Email Address *
                  </label>
                  <input
                    id="contact-email-input"
                    type="email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. rahul@university.edu"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label htmlFor="contact-role-select" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                    Your Role
                  </label>
                  <select
                    id="contact-role-select"
                    className="form-control"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Faculty / Teacher</option>
                    <option value="room_owner">Room Owner / Host</option>
                    <option value="other">General Inquirer</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="contact-subject-input" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                    Subject
                  </label>
                  <input
                    id="contact-subject-input"
                    type="text"
                    className="form-control"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Help with listing, question about fees..."
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label htmlFor="contact-message-textarea" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Detailed Message *
                </label>
                <textarea
                  id="contact-message-textarea"
                  rows="5"
                  className="form-control"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your inquiry or concern clearly..."
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', height: '44px', fontWeight: 700 }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending Message...' : '✉️ Send Message to Campus Desk'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
