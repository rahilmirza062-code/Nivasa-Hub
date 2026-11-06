import React, { useState } from 'react';

export default function HowItWorksPage({ onNavigate }) {
  // Active workflow tab: 'students' | 'owners' | 'admins'
  const [activeWorkflow, setActiveWorkflow] = useState('students');

  const studentSteps = [
    {
      step: '01',
      icon: '🔍',
      title: 'Search Near Your Campus',
      desc: 'Filter accommodations by room type, budget limit, furnishing status, and student/faculty preferences. No broker spam or fake phone numbers.'
    },
    {
      step: '02',
      icon: '📷',
      title: 'Inspect Verified Listings',
      desc: 'Browse real photos with verified image signatures, review transparent monthly rent, security deposit terms, and exact distances to university gates.'
    },
    {
      step: '03',
      icon: '💬',
      title: 'Direct Enquiry to Host',
      desc: 'Connect directly with room owners. Specify your preferred move-in dates and ask questions with zero middleman or brokerage fees.'
    },
    {
      step: '04',
      icon: '⭐',
      title: 'Read Genuine Reviews',
      desc: 'Consult ratings and candid feedback written by verified students and faculty members who have stayed at the property.'
    },
    {
      step: '05',
      icon: '🚩',
      title: 'Protected Grievance Resolution',
      desc: 'Encounter a misleading listing or unfair landlord behavior? File an official grievance for administrative investigation within 48 hours.'
    }
  ];

  const ownerSteps = [
    {
      step: '01',
      icon: '👤',
      title: 'Register as Verified Host',
      desc: 'Create your room owner profile with business name, legal representative name, and verified phone contact numbers.'
    },
    {
      step: '02',
      icon: '🏠',
      title: 'Post Detailed Accommodation Details',
      desc: 'List single rooms, shared spaces, independent flats, or PG hostels. Define monthly rent, deposit terms, furnishing, and campus proximity.'
    },
    {
      step: '03',
      icon: '📷',
      title: 'Upload Real Photos',
      desc: 'Upload up to 10 high-resolution photos per property. Our platform verifies file signatures to protect student safety and enhance trust.'
    },
    {
      step: '04',
      icon: '💬',
      title: 'Manage Student Enquiries',
      desc: 'Receive direct inquiry threads from verified students, review their requested move-in dates, and reply instantly through your host portal.'
    },
    {
      step: '05',
      icon: '📈',
      title: 'Track Occupancy & Build Trust',
      desc: 'Pause listings when occupied, toggle availability anytime, and build reputation through student reviews.'
    }
  ];

  const adminSteps = [
    {
      step: '01',
      icon: '🛡️',
      title: 'Strict Listing Moderation',
      desc: 'Every accommodation listing submitted by room owners enters a moderation queue for inspection before public appearance.'
    },
    {
      step: '02',
      icon: '👥',
      title: 'Campus Account Governance',
      desc: 'Directory management for students, faculty, and room owners. Administrators can suspend non-compliant or fraudulent accounts.'
    },
    {
      step: '03',
      icon: '⭐',
      title: 'Community Review Moderation',
      desc: 'Transparent reviews with administrative powers to hide defamatory or spam ratings to maintain high community trust.'
    },
    {
      step: '04',
      icon: '🚩',
      title: 'Grievance Desk Investigation',
      desc: 'Campus reports regarding harassment, scams, or unsafe conditions trigger administrative investigations and formal resolution notes.'
    },
    {
      step: '05',
      icon: '📊',
      title: 'Operational Telemetry',
      desc: 'Real-time metrics on occupancy, enquiry response rates, active disputes, and platform health across campus neighborhoods.'
    }
  ];

  const faqs = [
    {
      q: 'Is there any brokerage or commission on Nivasa Hub?',
      a: 'No. Nivasa Hub operates on a 100% zero-brokerage model. Students and faculty contact room owners directly, and hosts keep 100% of their rental income.'
    },
    {
      q: 'How are accommodations verified?',
      a: 'All listings are reviewed by administrators for accurate pricing, proper descriptions, and valid image signatures. In Stage 15, on-site physical inspection will be added.'
    },
    {
      q: 'Who can list properties on Nivasa Hub?',
      a: 'Verified property owners, PG operators, and hostel managers who have accommodation spaces in proximity to university campuses.'
    },
    {
      q: 'What if an accommodation is misrepresented or unsafe?',
      a: 'Students can immediately use the "Report Listing" button to file an official grievance. Platform administrators investigate reports and take corrective action.'
    }
  ];

  const currentSteps = activeWorkflow === 'students' ? studentSteps : activeWorkflow === 'owners' ? ownerSteps : adminSteps;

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
          <span style={{ color: '#101828', fontWeight: 600 }}>How It Works</span>
        </div>

        {/* Hero Header */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <span className="badge badge-teal" style={{ marginBottom: '12px' }}>
            Campus Housing Network Workflow
          </span>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#101828', margin: '0 0 12px 0' }}>
            How Nivasa Hub Powers Safe Campus Living
          </h1>
          <p style={{ color: '#52627A', fontSize: '1.05rem', maxWidth: '640px', margin: '0 auto', lineHeight: 1.6 }}>
            A transparent, multi-role ecosystem connecting university scholars, verified room owners, and campus administrators without middleman fees.
          </p>
        </div>

        {/* Role Workflow Switcher Tabs */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginBottom: '36px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setActiveWorkflow('students')}
            className={`workflow-tab-btn ${activeWorkflow === 'students' ? 'active' : ''}`}
            style={{
              padding: '12px 24px',
              fontSize: '0.92rem',
              borderRadius: '30px',
              border: activeWorkflow === 'students' ? '1px solid #0D9488' : '1px solid #E2E8F0',
              background: activeWorkflow === 'students' ? '#0FAD9F' : '#FFFFFF',
              color: activeWorkflow === 'students' ? '#FFFFFF' : '#101828',
              fontWeight: activeWorkflow === 'students' ? 700 : 600,
              boxShadow: activeWorkflow === 'students' ? '0 4px 14px rgba(15, 173, 159, 0.3)' : '0 1px 3px rgba(0, 0, 0, 0.05)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            🎓 For Students & Faculty
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkflow('owners')}
            className={`workflow-tab-btn ${activeWorkflow === 'owners' ? 'active' : ''}`}
            style={{
              padding: '12px 24px',
              fontSize: '0.92rem',
              borderRadius: '30px',
              border: activeWorkflow === 'owners' ? '1px solid #0D9488' : '1px solid #E2E8F0',
              background: activeWorkflow === 'owners' ? '#0FAD9F' : '#FFFFFF',
              color: activeWorkflow === 'owners' ? '#FFFFFF' : '#101828',
              fontWeight: activeWorkflow === 'owners' ? 700 : 600,
              boxShadow: activeWorkflow === 'owners' ? '0 4px 14px rgba(15, 173, 159, 0.3)' : '0 1px 3px rgba(0, 0, 0, 0.05)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            🏠 For Room Owners & Hosts
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkflow('admins')}
            className={`workflow-tab-btn ${activeWorkflow === 'admins' ? 'active' : ''}`}
            style={{
              padding: '12px 24px',
              fontSize: '0.92rem',
              borderRadius: '30px',
              border: activeWorkflow === 'admins' ? '1px solid #0D9488' : '1px solid #E2E8F0',
              background: activeWorkflow === 'admins' ? '#0FAD9F' : '#FFFFFF',
              color: activeWorkflow === 'admins' ? '#FFFFFF' : '#101828',
              fontWeight: activeWorkflow === 'admins' ? 700 : 600,
              boxShadow: activeWorkflow === 'admins' ? '0 4px 14px rgba(15, 173, 159, 0.3)' : '0 1px 3px rgba(0, 0, 0, 0.05)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            🛡️ For Platform Administrators
          </button>
        </div>

        {/* Steps Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '50px' }}>
          {currentSteps.map((item, idx) => (
            <div
              key={item.step}
              className="saas-card"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '20px',
                padding: '24px',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
            >
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'rgba(15, 173, 159, 0.1)',
                color: '#0FAD9F',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem',
                flexShrink: 0
              }}>
                {item.icon}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0FAD9F', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Step {item.step}
                  </span>
                </div>
                <h3 style={{ margin: '0 0 6px 0', fontSize: '1.15rem', fontWeight: 700, color: '#101828' }}>
                  {item.title}
                </h3>
                <p style={{ margin: 0, color: '#52627A', fontSize: '0.92rem', lineHeight: 1.6 }}>
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Call to Action Banner */}
        <div className="saas-card" style={{
          background: 'linear-gradient(135deg, #0FAD9F 0%, #0B1220 100%)',
          border: '1px solid rgba(15, 173, 159, 0.3)',
          padding: '36px',
          textAlign: 'center',
          marginBottom: '50px',
          boxShadow: '0 10px 25px -5px rgba(11, 18, 32, 0.25)'
        }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#ffffff', margin: '0 0 10px 0' }}>
            Ready to Experience Transparent Campus Housing?
          </h2>
          <p style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 24px', lineHeight: 1.6 }}>
            Whether you are a scholar searching for a quiet study space or a host with rooms near university grounds, Nivasa Hub welcomes you.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate && onNavigate('find-accommodation')}
            >
              🔍 Find Accommodation
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate && onNavigate('register', 'room_owner')}
            >
              🏠 List Your Property
            </button>
          </div>
        </div>

        {/* FAQ Accordion Section */}
        <div style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#101828', textAlign: 'center', marginBottom: '24px' }}>
            Frequently Asked Questions
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
            {faqs.map((f, idx) => (
              <div key={idx} className="saas-card" style={{ padding: '20px' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '0.98rem', fontWeight: 700, color: '#101828' }}>
                  {f.q}
                </h4>
                <p style={{ margin: 0, color: '#52627A', fontSize: '0.88rem', lineHeight: 1.6 }}>
                  {f.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
