import React, { useState } from 'react';
import { submitReport } from '../services/api';

const REASON_OPTIONS = [
  { value: '', label: '— Select a reason —' },
  { value: 'misleading_listing',   label: 'Misleading Listing' },
  { value: 'inappropriate_content', label: 'Inappropriate Content' },
  { value: 'scam_or_fraud',        label: 'Scam or Fraud' },
  { value: 'incorrect_pricing',    label: 'Incorrect Pricing' },
  { value: 'unsafe_conditions',    label: 'Unsafe Conditions' },
  { value: 'harassment',           label: 'Harassment' },
  { value: 'property_unavailable', label: 'Property No Longer Available' },
  { value: 'other',                label: 'Other' }
];

/**
 * ReportModal – Stage 13
 * Allows authenticated students and teachers to submit a grievance report.
 *
 * Props:
 *   property    – optional property object { id, title } pre-filled from PropertyModal
 *   onClose     – function to close the modal
 */
export default function ReportModal({ property = null, onClose }) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [errors, setErrors] = useState([]);
  const [submitted, setSubmitted] = useState(false);

  const descLength = description.trim().length;

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg(null);
    setErrors([]);

    // Client-side validation mirrors backend
    const clientErrors = [];
    if (!reason) clientErrors.push('Please select a report reason.');
    if (description.trim().length > 0 && description.trim().length < 10) {
      clientErrors.push('Description must be at least 10 characters if provided.');
    }
    if (description.trim().length > 2000) {
      clientErrors.push('Description cannot exceed 2000 characters.');
    }
    if (clientErrors.length > 0) {
      setErrors(clientErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = { reason };
      if (description.trim()) payload.description = description.trim();
      if (property?.id) payload.property_id = property.id;

      const res = await submitReport(payload);
      if (res.success) {
        setSubmitted(true);
      } else {
        if (Array.isArray(res.errors) && res.errors.length > 0) {
          setErrors(res.errors);
        } else {
          setErrorMsg(res.message || 'Failed to submit report. Please try again.');
        }
      }
    } catch (err) {
      setErrorMsg('Network error. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Success screen ──────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 2200,
          background: 'rgba(10, 25, 47, 0.75)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '1rem'
        }}
        role="dialog" aria-modal="true" aria-label="Report submitted"
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div style={{
          background: '#fff', borderRadius: '14px', padding: '2.5rem 2rem',
          maxWidth: '480px', width: '100%', textAlign: 'center',
          boxShadow: '0 20px 60px rgba(0,0,0,0.25)'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✅</div>
          <h2 style={{ color: '#0a192f', fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.75rem' }}>
            Report Submitted
          </h2>
          <p style={{ color: '#4a5568', marginBottom: '0.5rem' }}>
            Thank you for helping keep Nivasa Hub safe. Our team will review your report and take appropriate action.
          </p>
          {property && (
            <p style={{ color: '#718096', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
              Property: <strong>{property.title}</strong>
            </p>
          )}
          <button
            onClick={onClose}
            style={{
              background: '#0d9488', color: '#fff', border: 'none',
              padding: '0.75rem 2rem', borderRadius: '8px',
              fontWeight: 600, fontSize: '0.95rem', cursor: 'pointer'
            }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // ── Report form ─────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 2200,
        background: 'rgba(10, 25, 47, 0.75)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1rem'
      }}
      role="dialog" aria-modal="true" aria-labelledby="report-modal-title"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: '#fff', borderRadius: '14px',
        maxWidth: '520px', width: '100%',
        boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
        maxHeight: '90vh', overflowY: 'auto'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #e2e8f0'
        }}>
          <div>
            <h2 id="report-modal-title" style={{ color: '#0a192f', fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>
              🚩 Report a Problem
            </h2>
            {property && (
              <p style={{ color: '#718096', fontSize: '0.8rem', margin: '0.25rem 0 0' }}>
                {property.title}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'none', border: 'none', fontSize: '1.5rem',
              color: '#a0aec0', cursor: 'pointer', lineHeight: 1, padding: '0.25rem'
            }}
          >×</button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
          {/* Error banner */}
          {errorMsg && (
            <div style={{
              background: '#fff5f5', border: '1px solid #feb2b2',
              borderRadius: '8px', padding: '0.75rem 1rem',
              color: '#c53030', fontSize: '0.9rem', marginBottom: '1rem'
            }}>
              {errorMsg}
            </div>
          )}
          {errors.length > 0 && (
            <div style={{
              background: '#fff5f5', border: '1px solid #feb2b2',
              borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem'
            }}>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: '#c53030', fontSize: '0.875rem' }}>
                {errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}

          {/* Info box */}
          <div style={{
            background: '#f0fdf4', border: '1px solid #bbf7d0',
            borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.25rem',
            fontSize: '0.85rem', color: '#166534'
          }}>
            <strong>Your report is anonymous</strong> to other users. Our moderation team reviews every submission seriously.
          </div>

          {/* Reason */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontWeight: 600, color: '#0a192f', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              Reason <span style={{ color: '#e53e3e' }}>*</span>
            </label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              required
              style={{
                width: '100%', padding: '0.6rem 0.75rem',
                border: '1px solid #cbd5e0', borderRadius: '8px',
                fontSize: '0.9rem', background: '#fff', color: '#0a192f',
                outline: 'none', cursor: 'pointer'
              }}
            >
              {REASON_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value} disabled={opt.value === ''}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontWeight: 600, color: '#0a192f', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              Description <span style={{ color: '#718096', fontWeight: 400 }}>(optional)</span>
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Please provide additional details to help our team investigate this report…"
              rows={4}
              maxLength={2000}
              style={{
                width: '100%', padding: '0.6rem 0.75rem',
                border: '1px solid #cbd5e0', borderRadius: '8px',
                fontSize: '0.875rem', resize: 'vertical',
                outline: 'none', color: '#0a192f',
                boxSizing: 'border-box'
              }}
            />
            <div style={{ textAlign: 'right', fontSize: '0.75rem', color: descLength > 1800 ? '#e53e3e' : '#a0aec0', marginTop: '0.25rem' }}>
              {descLength}/2000
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                padding: '0.65rem 1.25rem', borderRadius: '8px',
                border: '1px solid #cbd5e0', background: '#fff',
                color: '#4a5568', fontWeight: 600, fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !reason}
              style={{
                padding: '0.65rem 1.5rem', borderRadius: '8px',
                background: isSubmitting || !reason ? '#a0aec0' : '#dc2626',
                color: '#fff', border: 'none',
                fontWeight: 600, fontSize: '0.9rem',
                cursor: isSubmitting || !reason ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', gap: '0.5rem'
              }}
            >
              {isSubmitting ? (
                <>
                  <span style={{ display: 'inline-block', width: '14px', height: '14px', border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                  Submitting…
                </>
              ) : '🚩 Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
