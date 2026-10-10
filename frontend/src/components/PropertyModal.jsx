import React from 'react';

export default function PropertyModal({ property, onClose }) {
  if (!property) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="modal-prop-title">
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-demo" style={{ marginBottom: '6px' }}>
              ⚠️ Prototype Sample Listing
            </span>
            <h3 id="modal-prop-title" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              {property.title}
            </h3>
          </div>
          <button 
            type="button" 
            className="modal-close" 
            onClick={onClose}
            aria-label="Close details"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div style={{ height: '240px', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: '20px' }}>
            <img 
              src={property.imageUrl} 
              alt={property.title} 
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <div style={{
            background: 'var(--amber-bg)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: 'var(--radius-md)',
            padding: '12px 16px',
            fontSize: '0.82rem',
            color: 'var(--amber-400)',
            marginBottom: '20px',
            lineHeight: 1.5
          }}>
            <strong>Important Demonstration Notice:</strong> This accommodation is mock preview data. 
            Real contact information, actual landlord details, and real-time room availability will be integrated 
            in future steps with admin background verification.
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Monthly Rent</span>
              <p style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--teal-400)' }}>
                ₹{property.rentMonthly.toLocaleString('en-IN')}
              </p>
            </div>
            <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Security Deposit</span>
              <p style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                ₹{property.depositAmount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Proximity & Location</h4>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              🎓 <strong>College:</strong> {property.collegeName}<br />
              📍 <strong>Neighborhood:</strong> {property.locationArea}<br />
              🚶‍♂️ <strong>Distance:</strong> {property.distanceToCollege}
            </p>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Overview</h4>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {property.sampleDescription}
            </p>
          </div>

          <div style={{ marginBottom: '22px' }}>
            <h4 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>Amenities & Facilities</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {property.amenities.map((item, idx) => (
                <span key={idx} className="badge badge-teal">
                  ✓ {item}
                </span>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => alert('Direct student-to-owner messaging and enquiries will be unlocked in Step 5.')}
            >
              Contact Owner (Demo)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
