import React, { useState, useEffect, useCallback } from 'react';
import { fetchMyReports, submitReport } from '../services/api';

const REASON_LABELS = {
  misleading_listing:    'Misleading Listing',
  inappropriate_content: 'Inappropriate Content',
  scam_or_fraud:         'Scam or Fraud',
  incorrect_pricing:     'Incorrect Pricing',
  unsafe_conditions:     'Unsafe Conditions',
  harassment:            'Harassment',
  property_unavailable:  'Property No Longer Available',
  other:                 'Other'
};

const STATUS_STYLES = {
  pending:       { color: '#92400e', background: '#fef3c7', label: 'Pending' },
  investigating: { color: '#1e40af', background: '#dbeafe', label: 'Investigating' },
  resolved:      { color: '#065f46', background: '#d1fae5', label: 'Resolved' },
  dismissed:     { color: '#374151', background: '#f3f4f6', label: 'Dismissed' }
};

function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || { color: '#374151', background: '#f3f4f6', label: status };
  return (
    <span style={{
      display: 'inline-block',
      padding: '0.2rem 0.65rem',
      borderRadius: '999px',
      fontSize: '0.75rem',
      fontWeight: 700,
      color: style.color,
      background: style.background,
      textTransform: 'capitalize'
    }}>
      {style.label}
    </span>
  );
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

/**
 * MyReports – Stage 13
 * Shows own submitted reports to authenticated students/teachers.
 * Standalone page (can also be embedded in a dashboard tab).
 */
export default function MyReports({ onNavigate }) {
  const [reports, setReports] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [showSubmitForm, setShowSubmitForm] = useState(false);

  const loadReports = useCallback(async (overrides = {}) => {
    setIsLoading(true);
    setError(null);
    const page = overrides.page !== undefined ? overrides.page : currentPage;
    const status = overrides.status !== undefined ? overrides.status : statusFilter;

    try {
      const res = await fetchMyReports({ page, limit: 20, status });
      if (res.success) {
        setReports(res.data || []);
        if (res.pagination) setPagination(res.pagination);
      } else {
        setError(res.message || 'Failed to load reports.');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, statusFilter]);

  useEffect(() => { loadReports(); }, [loadReports]);

  function handleStatusFilter(val) {
    setStatusFilter(val);
    setCurrentPage(1);
    loadReports({ status: val, page: 1 });
  }

  function handlePage(newPage) {
    setCurrentPage(newPage);
    loadReports({ page: newPage });
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '1.5rem 1rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ color: '#0a192f', fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>
            🚩 My Reports & Grievances
          </h1>
          <p style={{ color: '#718096', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            Track your submitted grievance reports and admin resolutions.
          </p>
        </div>
        <button
          onClick={() => setShowSubmitForm(true)}
          style={{
            background: '#dc2626', color: '#fff', border: 'none',
            padding: '0.65rem 1.25rem', borderRadius: '8px',
            fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer'
          }}
        >
          + New Report
        </button>
      </div>

      {/* New Report inline form */}
      {showSubmitForm && (
        <InlineReportForm
          onSubmitted={() => { setShowSubmitForm(false); loadReports({ page: 1 }); setCurrentPage(1); }}
          onCancel={() => setShowSubmitForm(false)}
        />
      )}

      {/* Filter */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {['all', 'pending', 'investigating', 'resolved', 'dismissed'].map(val => (
          <button
            key={val}
            onClick={() => handleStatusFilter(val)}
            style={{
              padding: '0.4rem 0.9rem', borderRadius: '999px',
              border: '1px solid',
              borderColor: statusFilter === val ? '#0a192f' : '#cbd5e0',
              background: statusFilter === val ? '#0a192f' : '#fff',
              color: statusFilter === val ? '#fff' : '#4a5568',
              fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer',
              textTransform: 'capitalize'
            }}
          >
            {val === 'all' ? 'All' : STATUS_STYLES[val]?.label || val}
          </button>
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <div style={{ textAlign: 'center', color: '#718096', padding: '3rem 0' }}>
          Loading your reports…
        </div>
      )}

      {/* Error */}
      {!isLoading && error && (
        <div style={{
          background: '#fff5f5', border: '1px solid #fed7d7',
          borderRadius: '10px', padding: '1rem 1.25rem', color: '#c53030'
        }}>
          {error}
        </div>
      )}

      {/* Empty */}
      {!isLoading && !error && reports.length === 0 && (
        <div style={{
          textAlign: 'center', padding: '4rem 1rem',
          background: '#f7fafc', borderRadius: '12px',
          border: '1px dashed #cbd5e0'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📋</div>
          <h3 style={{ color: '#0a192f', fontWeight: 700, marginBottom: '0.5rem' }}>No Reports Yet</h3>
          <p style={{ color: '#718096', fontSize: '0.9rem' }}>
            {statusFilter === 'all'
              ? 'You have not submitted any reports. Use the Report Listing button in a property to flag a problem.'
              : `No reports with status "${statusFilter}".`}
          </p>
        </div>
      )}

      {/* Reports list */}
      {!isLoading && !error && reports.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {reports.map(r => (
            <ReportCard key={r.id} report={r} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && pagination.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button
            onClick={() => handlePage(currentPage - 1)}
            disabled={!pagination.hasPrevPage}
            style={{ ...pageBtnStyle, opacity: pagination.hasPrevPage ? 1 : 0.4 }}
          >← Prev</button>
          <span style={{ padding: '0.5rem 0.75rem', color: '#4a5568', fontSize: '0.875rem' }}>
            Page {currentPage} of {pagination.totalPages}
          </span>
          <button
            onClick={() => handlePage(currentPage + 1)}
            disabled={!pagination.hasNextPage}
            style={{ ...pageBtnStyle, opacity: pagination.hasNextPage ? 1 : 0.4 }}
          >Next →</button>
        </div>
      )}
    </div>
  );
}

// ── Individual report card ────────────────────────────────────────────────────

function ReportCard({ report }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{
      background: '#fff', border: '1px solid #e2e8f0',
      borderRadius: '12px', overflow: 'hidden',
      boxShadow: '0 1px 4px rgba(0,0,0,0.05)'
    }}>
      <div
        style={{ padding: '1rem 1.25rem', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}
        onClick={() => setExpanded(v => !v)}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
            <span style={{ fontWeight: 700, color: '#0a192f', fontSize: '0.9rem' }}>
              #{report.id} — {REASON_LABELS[report.reason] || report.reason}
            </span>
            <StatusBadge status={report.status} />
          </div>
          <div style={{ color: '#718096', fontSize: '0.8rem' }}>
            {report.propertyTitle
              ? <>Property: <strong>{report.propertyTitle}</strong> · </>
              : <><span style={{ color: '#a0aec0' }}>General grievance</span> · </>}
            Submitted {formatDate(report.createdAt)}
          </div>
        </div>
        <span style={{ color: '#a0aec0', fontSize: '1rem', flexShrink: 0 }}>
          {expanded ? '▲' : '▼'}
        </span>
      </div>

      {expanded && (
        <div style={{ padding: '0 1.25rem 1rem', borderTop: '1px solid #f0f4f8' }}>
          {report.description && (
            <div style={{ marginTop: '0.75rem' }}>
              <span style={{ fontWeight: 600, color: '#4a5568', fontSize: '0.8rem' }}>Your report:</span>
              <p style={{ color: '#374151', fontSize: '0.875rem', marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>
                {report.description}
              </p>
            </div>
          )}
          {report.resolutionNotes && (
            <div style={{
              marginTop: '0.75rem', background: '#f0fdf4',
              border: '1px solid #bbf7d0', borderRadius: '8px',
              padding: '0.75rem 1rem'
            }}>
              <span style={{ fontWeight: 700, color: '#065f46', fontSize: '0.8rem' }}>Admin Response:</span>
              <p style={{ color: '#065f46', fontSize: '0.875rem', marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>
                {report.resolutionNotes}
              </p>
            </div>
          )}
          {!report.resolutionNotes && report.status !== 'pending' && (
            <div style={{ marginTop: '0.75rem', color: '#a0aec0', fontSize: '0.8rem', fontStyle: 'italic' }}>
              No resolution notes added yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Inline quick-submit form ──────────────────────────────────────────────────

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

function InlineReportForm({ onSubmitted, onCancel }) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors([]);
    const errs = [];
    if (!reason) errs.push('Please select a reason.');
    if (description.trim().length > 0 && description.trim().length < 10) errs.push('Description must be at least 10 characters.');
    if (errs.length) { setErrors(errs); return; }

    setIsSubmitting(true);
    try {
      const payload = { reason };
      if (description.trim()) payload.description = description.trim();
      const res = await submitReport(payload);
      if (res.success) {
        onSubmitted();
      } else {
        setErrors(res.errors || [res.message || 'Failed to submit.']);
      }
    } catch (err) {
      setErrors(['Network error. Please try again.']);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{
      background: '#fff', border: '1px solid #e2e8f0',
      borderRadius: '12px', padding: '1.25rem',
      marginBottom: '1.5rem', boxShadow: '0 1px 4px rgba(0,0,0,0.05)'
    }}>
      <h3 style={{ color: '#0a192f', fontWeight: 700, marginBottom: '1rem', fontSize: '1rem' }}>
        Submit a New Report
      </h3>
      {errors.length > 0 && (
        <div style={{ background: '#fff5f5', border: '1px solid #feb2b2', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem' }}>
          <ul style={{ margin: 0, paddingLeft: '1.25rem', color: '#c53030', fontSize: '0.85rem' }}>
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <select
          value={reason}
          onChange={e => setReason(e.target.value)}
          style={{ flex: '1 1 200px', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e0', fontSize: '0.875rem' }}
        >
          {REASON_OPTIONS.map(o => <option key={o.value} value={o.value} disabled={!o.value}>{o.label}</option>)}
        </select>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Optional: Describe the issue in more detail…"
          rows={2}
          maxLength={2000}
          style={{ flex: '2 1 300px', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e0', fontSize: '0.875rem', resize: 'vertical' }}
        />
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
        <button type="button" onClick={onCancel} disabled={isSubmitting}
          style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e0', background: '#fff', color: '#4a5568', fontWeight: 600, cursor: 'pointer', fontSize: '0.875rem' }}>
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting || !reason}
          style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: 'none', background: !reason || isSubmitting ? '#a0aec0' : '#dc2626', color: '#fff', fontWeight: 700, cursor: !reason || isSubmitting ? 'not-allowed' : 'pointer', fontSize: '0.875rem' }}>
          {isSubmitting ? 'Submitting…' : 'Submit Report'}
        </button>
      </div>
    </form>
  );
}

const pageBtnStyle = {
  padding: '0.4rem 0.9rem', borderRadius: '8px',
  border: '1px solid #cbd5e0', background: '#fff',
  color: '#4a5568', fontWeight: 600, fontSize: '0.85rem',
  cursor: 'pointer'
};
