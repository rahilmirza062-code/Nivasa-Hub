import React, { useState, useEffect } from 'react';
import { fetchPropertyById, createEnquiry, fetchReviewsByProperty, createReview, updateReview, deleteReview, getImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ReportModal from './ReportModal';

const PROPERTY_TYPE_LABELS = {
  single_room: 'Single Private Room',
  shared_room: 'Shared Room',
  flat: 'Independent Flat / Apartment',
  pg_hostel: 'PG Hostel'
};

const FURNISHING_LABELS = {
  fully_furnished: 'Fully Furnished',
  semi_furnished: 'Semi-Furnished',
  unfurnished: 'Unfurnished'
};

const TARGET_TENANT_LABELS = {
  student_only: 'Students Only',
  teacher_only: 'Faculty & Researchers Only',
  any: 'Open to All (Students or Faculty)'
};

export default function PropertyModal({ property, onClose, onNavigate }) {
  const { user } = useAuth();
  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showContactDialog, setShowContactDialog] = useState(false);

  // In-app Enquiry states
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [enquiryPhone, setEnquiryPhone] = useState('');
  const [isSubmittingEnquiry, setIsSubmittingEnquiry] = useState(false);
  const [enquiryError, setEnquiryError] = useState(null);
  const [enquirySuccess, setEnquirySuccess] = useState(false);

  // Property Reviews & Ratings states (Stage 7 & Stage 11)
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({ averageRating: null, reviewsCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [newRating, setNewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState(null);

  // Report / Grievance state (Stage 13)
  const [showReportModal, setShowReportModal] = useState(false);

  // Keyboard accessibility: Close subdialog or modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showReviewModal) {
          setShowReviewModal(false);
        } else if (showEnquiryModal) {
          setShowEnquiryModal(false);
        } else if (showContactDialog) {
          setShowContactDialog(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showContactDialog, showEnquiryModal, showReviewModal]);

  // Fetch full details and reviews when modal opens with a property
  useEffect(() => {
    if (!property?.id) {
      setDetails(null);
      setShowContactDialog(false);
      setShowEnquiryModal(false);
      setEnquiryMessage('');
      setEnquiryPhone('');
      setEnquiryError(null);
      setEnquirySuccess(false);
      setReviews([]);
      setReviewStats({ averageRating: null, reviewsCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
      setShowReviewModal(false);
      setNewRating(5);
      setHoverRating(0);
      setNewComment('');
      setReviewError(null);
      setReviewSuccess(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setErrorMessage(null);
    setActiveImageIndex(0);
    setShowContactDialog(false);
    setShowEnquiryModal(false);
    setEnquiryMessage('');
    setEnquiryError(null);
    setEnquirySuccess(false);
    setReviews([]);
    setReviewStats({
      averageRating: property.averageRating !== undefined ? property.averageRating : null,
      reviewsCount: property.reviewsCount !== undefined ? property.reviewsCount : 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    });
    setShowReviewModal(false);
    setNewRating(5);
    setHoverRating(0);
    setNewComment('');
    setReviewError(null);
    setReviewSuccess(false);

    async function loadData() {
      try {
        const [propRes, revRes] = await Promise.all([
          fetchPropertyById(property.id),
          fetchReviewsByProperty(property.id)
        ]);

        if (isMounted) {
          if (propRes.success && propRes.data?.property) {
            setDetails(propRes.data.property);
          } else {
            setErrorMessage(propRes.message || 'Unable to load property details.');
          }

          if (revRes.success && Array.isArray(revRes.data)) {
            setReviews(revRes.data);
            if (revRes.stats) {
              setReviewStats(revRes.stats);
            }
          }
        }
      } catch (err) {
        if (isMounted) {
          setErrorMessage(err.message || 'Connection error loading listing.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [property?.id]);

  if (!property) return null;

  // Use full details if loaded, otherwise fall back to the summary property object
  const data = details || property;
  const images = (details?.images && details.images.length > 0)
    ? details.images
    : (data.primaryImageUrl ? [{ imageUrl: data.primaryImageUrl, caption: data.title }] : []);

  const activeImage = images[activeImageIndex] || images[0];

  const typeLabel = PROPERTY_TYPE_LABELS[data.propertyType] || data.propertyType;
  const furnishingLabel = FURNISHING_LABELS[data.furnishing] || data.furnishing;
  const tenantLabel = TARGET_TENANT_LABELS[data.targetTenant] || data.targetTenant;

  const handleSendEnquiry = async (e) => {
    if (e) e.preventDefault();
    if (isSubmittingEnquiry) return;

    const trimmed = enquiryMessage.trim();
    if (trimmed.length < 10) {
      setEnquiryError('Enquiry message must be at least 10 characters long.');
      return;
    }

    setIsSubmittingEnquiry(true);
    setEnquiryError(null);

    try {
      const res = await createEnquiry({
        propertyId: data.id,
        message: trimmed,
        contactPhone: enquiryPhone.trim() || undefined
      });

      if (res.success) {
        setEnquirySuccess(true);
      } else {
        setEnquiryError(res.message || 'Failed to submit enquiry.');
      }
    } catch (err) {
      setEnquiryError(err.message || 'Network error sending enquiry.');
    } finally {
      setIsSubmittingEnquiry(false);
    }
  };

  const handleOpenReviewModal = (existingReview = null) => {
    if (!user) {
      if (onNavigate) {
        onClose();
        onNavigate('login');
      }
      return;
    }
    const isOwner = (data.ownerId && data.ownerId === user.id) || (data.owner?.id && data.owner.id === user.id);
    if (isOwner) {
      alert('Property hosts are not permitted to review their own listings.');
      return;
    }

    const targetReview = existingReview || (user ? reviews.find(r => r.userId === user.id) : null);
    if (targetReview) {
      setEditingReviewId(targetReview.id);
      setNewRating(targetReview.rating || 5);
      setNewComment(targetReview.comment || '');
    } else {
      setEditingReviewId(null);
      setNewRating(5);
      setNewComment('');
    }

    setShowReviewModal(true);
    setReviewError(null);
    setReviewSuccess(false);
  };

  const handleSubmitReview = async (e) => {
    if (e) e.preventDefault();
    if (isSubmittingReview) return;

    const trimmed = newComment.trim();
    if (trimmed.length < 10) {
      setReviewError('Review comment must be at least 10 characters long.');
      return;
    }
    if (trimmed.length > 2000) {
      setReviewError('Review comment cannot exceed 2000 characters.');
      return;
    }

    setIsSubmittingReview(true);
    setReviewError(null);

    try {
      let res;
      if (editingReviewId) {
        res = await updateReview(editingReviewId, {
          rating: newRating,
          comment: trimmed
        });
      } else {
        res = await createReview({
          propertyId: data.id,
          rating: newRating,
          comment: trimmed
        });
      }

      if (res.success) {
        setReviewSuccess(true);
        // Reload reviews and rating stats
        const revRes = await fetchReviewsByProperty(data.id);
        if (revRes.success && Array.isArray(revRes.data)) {
          setReviews(revRes.data);
          if (revRes.stats) {
            setReviewStats(revRes.stats);
          }
        }
      } else {
        setReviewError(res.message || 'Failed to submit review.');
      }
    } catch (err) {
      setReviewError(err.message || 'Network error submitting review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (deletingReviewId) return;
    const confirmDelete = window.confirm('Are you sure you want to delete your review?');
    if (!confirmDelete) return;

    setDeletingReviewId(reviewId);
    try {
      const res = await deleteReview(reviewId);
      if (res.success) {
        const revRes = await fetchReviewsByProperty(data.id);
        if (revRes.success && Array.isArray(revRes.data)) {
          setReviews(revRes.data);
          if (revRes.stats) {
            setReviewStats(revRes.stats);
          }
        }
      }
    } catch (_) {}
    finally {
      setDeletingReviewId(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="modal-prop-title">
      <div
        className="modal-dialog"
        style={{ maxWidth: '780px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
              {data.status === 'pending' ? (
                <span className="badge badge-demo">
                  ⏳ Pending Admin Review
                </span>
              ) : data.status === 'rejected' ? (
                <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)' }}>
                  ✕ Rejected
                </span>
              ) : data.status === 'unavailable' ? (
                <span className="badge badge-navy">
                  ⏸ Unavailable
                </span>
              ) : /^\[DEMO\]/i.test(data.title || '') ? (
                <span className="badge badge-demo">
                  Sample Demo Listing
                </span>
              ) : (
                <span className="badge badge-teal">
                  ✓ Verified Accommodation
                </span>
              )}
              <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-secondary)' }}>
                {typeLabel}
              </span>
              {reviewStats.reviewsCount > 0 ? (
                <span className="badge" style={{ background: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24', borderColor: 'rgba(251, 191, 36, 0.4)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span>★</span>
                  <strong>{Number(reviewStats.averageRating).toFixed(1)}</strong>
                  <span>({reviewStats.reviewsCount} {reviewStats.reviewsCount === 1 ? 'review' : 'reviews'})</span>
                </span>
              ) : (
                <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-muted)' }}>
                  ★ New Listing
                </span>
              )}
            </div>
            <h3 id="modal-prop-title" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
              {data.title}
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

        {/* Modal Scrollable Body */}
        <div className="modal-body" style={{ overflowY: 'auto', paddingRight: '12px' }}>
          {/* Loading Indicator */}
          {isLoading && !details && (
            <div style={{ padding: '40px 20px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Loading verified property details...</p>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="auth-alert-error" role="alert">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Gallery View */}
          {activeImage ? (
            <div style={{ marginBottom: '20px' }}>
              <div style={{
                height: '320px',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                background: 'var(--bg-card-subtle)',
                position: 'relative'
              }}>
                <img
                  key={activeImageIndex}
                  src={getImageUrl(activeImage.imageUrl)}
                  alt={activeImage.caption || data.title}
                  className="modal-gallery-image"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                  }}
                />
                {activeImage.caption && (
                  <div style={{
                    position: 'absolute',
                    bottom: '0',
                    left: '0',
                    right: '0',
                    background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
                    padding: '16px 18px',
                    color: '#fff',
                    fontSize: '0.86rem'
                  }}>
                    {activeImage.caption}
                  </div>
                )}
              </div>

              {/* Thumbnails row */}
              {images.length > 1 && (
                <div style={{
                  display: 'flex',
                  gap: '10px',
                  marginTop: '10px',
                  overflowX: 'auto',
                  paddingBottom: '4px'
                }}>
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      style={{
                        width: '74px',
                        height: '52px',
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                        border: idx === activeImageIndex ? '2px solid var(--teal-400)' : '1px solid var(--border-medium)',
                        opacity: idx === activeImageIndex ? 1 : 0.65,
                        cursor: 'pointer',
                        padding: 0,
                        background: 'none',
                        flexShrink: 0
                      }}
                    >
                      <img
                        src={getImageUrl(img.imageUrl)}
                        alt={`Thumbnail ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                        }}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{
              height: '160px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-card-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-subtle)',
              marginBottom: '20px'
            }}>
              <span style={{ fontSize: '2rem', marginRight: '8px' }}>🏠</span>
              <span>No gallery photos uploaded</span>
            </div>
          )}

          {/* Key Figures: Rent & Deposit */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '14px',
            marginBottom: '22px'
          }}>
            <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-subtle)', padding: '14px 18px', borderRadius: 'var(--radius-md)' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Monthly Rent</span>
              <p style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--teal-400)', margin: '4px 0 0' }}>
                ₹{Number(data.rentMonthly).toLocaleString('en-IN')}
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}> / month</span>
              </p>
            </div>

            <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-subtle)', padding: '14px 18px', borderRadius: 'var(--radius-md)' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Security Deposit</span>
              <p style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0 0' }}>
                {data.depositAmount > 0 ? `₹${Number(data.depositAmount).toLocaleString('en-IN')}` : 'Nil'}
              </p>
            </div>

            <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-subtle)', padding: '14px 18px', borderRadius: 'var(--radius-md)' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Furnishing Status</span>
              <p style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
                {furnishingLabel}
              </p>
            </div>
          </div>

          {/* Campus Proximity & Location */}
          <div style={{
            background: 'rgba(20, 184, 166, 0.04)',
            border: '1px solid rgba(20, 184, 166, 0.2)',
            borderRadius: 'var(--radius-md)',
            padding: '16px 20px',
            marginBottom: '20px'
          }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--teal-300)', marginBottom: '8px' }}>
              📍 Location & Campus Proximity
            </h4>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: '6px' }}>
              <strong>Address:</strong> {data.address}, {data.city}, {data.state} {data.postalCode ? `(PIN: ${data.postalCode})` : ''}
            </p>
            {data.collegeName && (
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                🎓 <strong>Associated Campus:</strong> {data.collegeName} {data.collegeCity ? `(${data.collegeCity})` : ''}
                {data.collegeAddress ? ` • ${data.collegeAddress}` : ''}
              </p>
            )}
            {data.distanceToCollegeKm !== null && data.distanceToCollegeKm !== undefined && (
              <p style={{ fontSize: '0.9rem', color: 'var(--teal-400)' }}>
                🚶‍♂️ <strong>Distance to Campus:</strong> {data.distanceToCollegeKm} km
              </p>
            )}
          </div>

          {/* Accommodation Specifications (Honest Schema Fields + Fallback) */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
            marginBottom: '20px',
            fontSize: '0.88rem',
            padding: '14px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--border-subtle)'
          }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Suitable For: </span>
              <strong>{tenantLabel}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Sharing / Room Type: </span>
              <strong>{typeLabel}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Available Move-in: </span>
              <strong>{data.availableFrom ? String(data.availableFrom).substring(0, 10) : 'Not specified'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Bedrooms / Bathrooms: </span>
              <strong>{data.bedrooms || data.bathrooms ? `${data.bedrooms || 'Not specified'} / ${data.bathrooms || 'Not specified'}` : 'Not specified'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Food Availability: </span>
              <strong>
                {data.foodAvailable !== undefined
                  ? (data.foodAvailable ? 'Available' : 'Not included')
                  : (/(meal|food|tiffin|mess)/i.test(`${data.description || ''} ${data.rulesAndRestrictions || ''}`)
                      ? 'Meals / Food mentioned'
                      : 'Not specified')}
              </strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Gender Preference: </span>
              <strong>{data.genderPreference || 'Not specified'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Listing Status: </span>
              <strong style={{ textTransform: 'capitalize' }}>{data.status || 'approved'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Listed / Updated: </span>
              <strong>
                {data.createdAt ? new Date(data.createdAt).toLocaleDateString('en-IN') : 'Not specified'}
                {data.updatedAt ? ` / ${new Date(data.updatedAt).toLocaleDateString('en-IN')}` : ''}
              </strong>
            </div>
          </div>

          {/* Overview & Description */}
          <div style={{ marginBottom: '22px' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Accommodation Overview
            </h4>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.65, whiteSpace: 'pre-line' }}>
              {data.description || 'Not specified'}
            </p>
          </div>

          {/* House Rules & Facilities */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-md)',
            padding: '16px 20px',
            marginBottom: '22px'
          }}>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--amber-400)', marginBottom: '6px' }}>
              📋 Facilities, Amenities & House Rules
            </h4>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {data.rulesAndRestrictions || 'Not specified'}
            </p>
          </div>

          {/* Host Contact Information (Public) */}
          {data.owner && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(20, 184, 166, 0.1) 0%, rgba(15, 23, 42, 0.6) 100%)',
              border: '1px solid rgba(20, 184, 166, 0.3)',
              borderRadius: 'var(--radius-md)',
              padding: '18px 22px',
              marginBottom: '22px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--teal-300)', margin: 0 }}>
                  👤 Verified Host Information
                </h4>
                <button
                  type="button"
                  className="btn btn-outline-teal btn-sm"
                  style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                  onClick={() => setShowContactDialog(true)}
                >
                  View Contact Card
                </button>
              </div>
              <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', marginBottom: '6px' }}>
                <strong>Host:</strong> {data.owner.name || 'Verified Property Host'}
                {data.owner.businessName ? ` • ${data.owner.businessName}` : ''}
              </p>
              {data.owner.phone && typeof data.owner.phone === 'string' && data.owner.phone.trim().length > 0 ? (
                <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                  📞 <strong>Contact Phone:</strong>{' '}
                  <a
                    href={`tel:${data.owner.phone.trim()}`}
                    style={{ color: 'var(--teal-400)', fontWeight: 600, textDecoration: 'none' }}
                  >
                    {data.owner.phone.trim()}
                  </a>
                </p>
              ) : (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  🔒 Host telephone is privacy-safeguarded. Click "Contact Host" below for guided connection.
                </p>
              )}
              {data.owner.email && typeof data.owner.email === 'string' && data.owner.email.trim().length > 0 && (
                <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  ✉️ <strong>Host Email:</strong>{' '}
                  <a
                    href={`mailto:${data.owner.email.trim()}`}
                    style={{ color: 'var(--teal-400)', fontWeight: 600, textDecoration: 'none' }}
                  >
                    {data.owner.email.trim()}
                  </a>
                </p>
              )}
            </div>
          )}

          {/* Property Reviews & Ratings Section (Stage 7) */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.7) 0%, rgba(30, 41, 59, 0.4) 100%)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-md)',
            padding: '20px 22px',
            marginBottom: '22px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
              <div>
                <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>⭐</span> Resident Reviews & Ratings
                </h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0' }}>
                  Authentic feedback from verified students and faculty members.
                </p>
              </div>

              {/* Write Review Action */}
              {user && reviews.some(r => r.userId === user.id) ? (
                <button
                  type="button"
                  className="btn btn-outline-teal btn-sm"
                  onClick={() => handleOpenReviewModal()}
                  id="open-review-dialog-btn"
                  style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                >
                  ✏️ Edit Your Review
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-outline-teal btn-sm"
                  onClick={() => handleOpenReviewModal()}
                  id="open-review-dialog-btn"
                  style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                >
                  ✍️ Write a Review
                </button>
              )}
            </div>

            {/* Rating Summary Bar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '20px',
              padding: '14px 18px',
              background: 'rgba(255, 255, 255, 0.02)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              marginBottom: '18px',
              flexWrap: 'wrap'
            }}>
              <div style={{ textAlign: 'center', minWidth: '90px' }}>
                <div style={{ fontSize: '2.2rem', fontWeight: 800, color: reviewStats.reviewsCount > 0 ? '#fbbf24' : 'var(--text-subtle)', lineHeight: 1 }}>
                  {reviewStats.reviewsCount > 0 ? Number(reviewStats.averageRating).toFixed(1) : '—'}
                </div>
                <div style={{ color: '#fbbf24', fontSize: '1rem', margin: '4px 0 2px' }}>
                  {'★'.repeat(Math.round(reviewStats.averageRating || 0)) + '☆'.repeat(5 - Math.round(reviewStats.averageRating || 0))}
                </div>
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {reviewStats.reviewsCount} {reviewStats.reviewsCount === 1 ? 'review' : 'reviews'}
                </span>
              </div>

              <div style={{ flex: 1, minWidth: '180px', fontSize: '0.82rem' }}>
                <p style={{ color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                  {reviewStats.reviewsCount > 0
                    ? `Based on ${reviewStats.reviewsCount} verified community review${reviewStats.reviewsCount === 1 ? '' : 's'}. Ratings are submitted by registered campus residents.`
                    : 'No reviews yet for this listing. Have you inspected or lived at this accommodation? Be the first to share your thoughts!'}
                </p>
              </div>
            </div>

            {/* Individual Reviews List */}
            {isLoadingReviews ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <div className="status-dot online" style={{ width: '12px', height: '12px', margin: '0 auto 8px' }}></div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>Loading community reviews...</p>
              </div>
            ) : reviews.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '24px 16px',
                background: 'rgba(255, 255, 255, 0.01)',
                border: '1px dashed var(--border-subtle)',
                borderRadius: 'var(--radius-sm)'
              }}>
                <span style={{ fontSize: '1.6rem', display: 'block', marginBottom: '6px' }}>📝</span>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', fontWeight: 600, margin: '0 0 4px' }}>
                  No reviews submitted yet
                </p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: '0 0 12px' }}>
                  Help fellow students choose safe and verified accommodation.
                </p>
                <button
                  type="button"
                  className="btn btn-outline-teal btn-sm"
                  onClick={handleOpenReviewModal}
                  style={{ fontSize: '0.8rem' }}
                >
                  Be the First to Review
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '14px 16px',
                      transition: 'border-color 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          background: 'rgba(20, 184, 166, 0.2)',
                          color: 'var(--teal-300)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.85rem',
                          fontWeight: 700
                        }}>
                          {r.reviewerName ? r.reviewerName.charAt(0) : 'U'}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                              {r.reviewerName}
                            </strong>
                            <span className="badge" style={{ fontSize: '0.68rem', padding: '1px 6px', background: 'rgba(20, 184, 166, 0.1)', color: 'var(--teal-300)' }}>
                              {r.reviewerRole === 'teacher' ? 'Faculty' : 'Student'}
                            </span>
                            {r.hasEnquiry && (
                              <span className="badge badge-teal" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                                ✓ Verified Inquirer
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>
                            {r.department ? `${r.department} • ` : ''}
                            {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ color: '#fbbf24', fontSize: '0.95rem' }} aria-label={`${r.rating} stars out of 5`}>
                          {'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}
                        </div>

                        {/* Allow author to edit their own review */}
                        {user && user.id === r.userId && (
                          <button
                            type="button"
                            onClick={() => handleOpenReviewModal(r)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--teal-300)',
                              cursor: 'pointer',
                              fontSize: '0.74rem',
                              padding: '2px 6px',
                              borderRadius: '4px'
                            }}
                            title="Edit this review"
                          >
                            ✏️ Edit
                          </button>
                        )}

                        {/* Allow author or admin to delete review */}
                        {user && (user.id === r.userId || user.role === 'admin') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(r.id)}
                            disabled={deletingReviewId === r.id}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-subtle)',
                              cursor: 'pointer',
                              fontSize: '0.74rem',
                              padding: '2px 6px',
                              borderRadius: '4px'
                            }}
                            title="Delete this review"
                          >
                            {deletingReviewId === r.id ? '...' : '🗑️ Delete'}
                          </button>
                        )}
                      </div>
                    </div>

                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0, whiteSpace: 'pre-line' }}>
                      {r.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div style={{
          display: 'flex',
          gap: '12px',
          justifyContent: 'flex-end',
          alignItems: 'center',
          padding: '16px 24px',
          borderTop: '1px solid var(--border-subtle)',
          background: 'var(--bg-card)',
          flexWrap: 'wrap'
        }}>
          {/* Rate & Review Action */}
          <button
            type="button"
            className="btn btn-outline-teal btn-sm"
            onClick={handleOpenReviewModal}
            id="footer-open-review-btn"
          >
            ⭐ Rate & Review
          </button>
          {/* Send In-App Enquiry Action */}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowEnquiryModal(true)}
            id="open-enquiry-dialog-btn"
            style={{
              background: 'linear-gradient(135deg, var(--teal-500) 0%, var(--teal-600) 100%)',
              borderColor: 'var(--teal-500)',
              color: '#042f2e',
              fontWeight: 700,
              boxShadow: '0 2px 8px rgba(20, 184, 166, 0.3)'
            }}
          >
            📩 Send Enquiry
          </button>

          {/* Professional Contact Host Action */}
          <button
            type="button"
            className="btn btn-outline-teal btn-sm"
            onClick={() => setShowContactDialog(true)}
            id="open-contact-dialog-btn"
          >
            💬 Contact Details
          </button>

          {data.owner?.phone && typeof data.owner.phone === 'string' && data.owner.phone.trim().length > 0 && (
            <a
              href={`tel:${data.owner.phone.trim()}`}
              className="btn btn-outline-teal btn-sm"
              style={{ textDecoration: 'none' }}
            >
              📞 Call ({data.owner.phone.trim()})
            </a>
          )}

          {data.owner?.email && typeof data.owner.email === 'string' && data.owner.email.trim().length > 0 && (
            <a
              href={`mailto:${data.owner.email.trim()}`}
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              ✉️ Email
            </a>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
          >
            Close
          </button>

          {/* Report Listing – visible to authenticated students and teachers only */}
          {user && ['student', 'teacher'].includes(user.role) && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowReportModal(true)}
              title="Report a problem with this listing"
              style={{
                background: 'none',
                border: '1px solid #fed7d7',
                color: '#c53030',
                padding: '0.4rem 0.9rem',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              🚩 Report Listing
            </button>
          )}
        </div>
      </div>

      {/* Professional In-App Host Contact Dialog */}
      {showContactDialog && (
        <div
          className="modal-backdrop"
          style={{
            zIndex: 1200,
            background: 'rgba(5, 10, 24, 0.85)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setShowContactDialog(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-dialog-title"
        >
          <div
            className="modal-dialog"
            style={{
              maxWidth: '500px',
              width: '100%',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-medium)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg), 0 0 35px rgba(20, 184, 166, 0.15)',
              overflow: 'hidden',
              animation: 'fadeInUp 0.25s ease'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dialog Header */}
            <div className="modal-header" style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(20, 184, 166, 0.15)',
                  border: '1px solid rgba(20, 184, 166, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.2rem',
                  color: 'var(--teal-400)'
                }}>
                  👤
                </div>
                <div>
                  <h3 id="contact-dialog-title" style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                    Host Contact Details
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Listing #{data.id} · {data.title}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowContactDialog(false)}
                aria-label="Close contact dialog"
              >
                ✕
              </button>
            </div>

            {/* Dialog Body */}
            <div className="modal-body" style={{ padding: '22px' }}>
              {/* Host Summary Card */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(20, 184, 166, 0.08) 0%, rgba(15, 23, 42, 0.7) 100%)',
                border: '1px solid rgba(20, 184, 166, 0.25)',
                borderRadius: 'var(--radius-md)',
                padding: '16px 18px',
                marginBottom: '18px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                  <h4 style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    {data.owner?.name || 'Verified Property Host'}
                  </h4>
                  <span className="badge badge-teal" style={{ fontSize: '0.72rem' }}>Verified Host</span>
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                  🏢 {data.owner?.businessName || 'Independent Landlord'} · Campus Partner
                </p>
              </div>

              {/* Contact Channels */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
                {data.owner?.phone && typeof data.owner.phone === 'string' && data.owner.phone.trim().length > 0 ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid var(--border-medium)',
                    borderRadius: 'var(--radius-md)'
                  }}>
                    <div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Telephone Number
                      </span>
                      <strong style={{ fontSize: '0.98rem', color: 'var(--teal-300)' }}>{data.owner.phone.trim()}</strong>
                    </div>
                    <a
                      href={`tel:${data.owner.phone.trim()}`}
                      className="btn btn-primary btn-sm"
                      style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <span>📞</span> Call Host
                    </a>
                  </div>
                ) : null}

                {data.owner?.email && typeof data.owner.email === 'string' && data.owner.email.trim().length > 0 ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid var(--border-medium)',
                    borderRadius: 'var(--radius-md)'
                  }}>
                    <div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Email Address
                      </span>
                      <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{data.owner.email.trim()}</strong>
                    </div>
                    <a
                      href={`mailto:${data.owner.email.trim()}`}
                      className="btn btn-secondary btn-sm"
                      style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <span>✉️</span> Email Host
                    </a>
                  </div>
                ) : null}

                {/* If no telephone or email is available */}
                {(!data.owner?.phone || data.owner.phone.trim().length === 0) && (!data.owner?.email || data.owner.email.trim().length === 0) && (
                  <div style={{
                    padding: '16px 18px',
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--amber-300)',
                    lineHeight: 1.6
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', fontWeight: 700 }}>
                      <span style={{ fontSize: '1.2rem' }}>🔒</span>
                      <span>Direct Contact Details Safeguarded</span>
                    </div>
                    <p style={{ margin: '0 0 8px 0', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      The host of <strong>"{data.title}"</strong> has opted for privacy-protected accommodation management.
                    </p>
                    <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      To arrange a physical room viewing or request tenancy details, please contact your university student housing coordinator or reference <strong>Listing #{data.id}</strong>.
                    </p>
                  </div>
                )}
              </div>

              {/* Safety Guidance */}
              <div style={{
                fontSize: '0.76rem',
                color: 'var(--text-subtle)',
                lineHeight: 1.5,
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '12px'
              }}>
                🛡️ <strong>Tenant Safety Policy:</strong> Always inspect accommodation premises in person before paying deposits or advance rent.
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowContactDialog(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Professional In-App Send Enquiry Dialog */}
      {showEnquiryModal && (
        <div
          className="modal-backdrop"
          style={{
            zIndex: 1200,
            background: 'rgba(5, 10, 24, 0.85)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setShowEnquiryModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="enquiry-dialog-title"
        >
          <div
            className="modal-dialog"
            style={{
              maxWidth: '540px',
              width: '100%',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-medium)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg), 0 0 35px rgba(20, 184, 166, 0.15)',
              overflow: 'hidden',
              animation: 'fadeInUp 0.25s ease'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dialog Header */}
            <div className="modal-header" style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(20, 184, 166, 0.15)',
                  border: '1px solid rgba(20, 184, 166, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.2rem',
                  color: 'var(--teal-400)'
                }}>
                  📩
                </div>
                <div>
                  <h3 id="enquiry-dialog-title" style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                    Send Accommodation Enquiry
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Listing #{data.id} · {data.title}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowEnquiryModal(false)}
                aria-label="Close enquiry dialog"
              >
                ✕
              </button>
            </div>

            {/* Dialog Body */}
            <div className="modal-body" style={{ padding: '22px' }}>
              {/* Case 1: Success message */}
              {enquirySuccess ? (
                <div style={{ textAlign: 'center', padding: '16px 8px' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🎉</div>
                  <h4 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--teal-400)', marginBottom: '8px' }}>
                    Enquiry Delivered Successfully!
                  </h4>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '22px', lineHeight: 1.6 }}>
                    Your message has been sent to <strong>{data.owner?.name || 'the host'}</strong>.
                    You can track replies and manage conversations under <strong>My Enquiries</strong> on your dashboard.
                  </p>
                  <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setShowEnquiryModal(false);
                        onClose();
                        if (onNavigate) onNavigate('dashboard');
                      }}
                    >
                      📋 View My Enquiries
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowEnquiryModal(false)}
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : !user ? (
                /* Case 2: Not authenticated */
                <div style={{ textAlign: 'center', padding: '16px 8px' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔒</div>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '8px' }}>
                    Authentication Required
                  </h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '20px', lineHeight: 1.5 }}>
                    Please sign in as a student or faculty member to send enquiries directly to verified accommodation hosts.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setShowEnquiryModal(false);
                      onClose();
                      if (onNavigate) onNavigate('login');
                    }}
                  >
                    🔑 Sign In to Nivasa Hub
                  </button>
                </div>
              ) : (user.role !== 'student' && user.role !== 'teacher') ? (
                /* Case 3: Logged in as room_owner or admin */
                <div style={{
                  padding: '16px 18px',
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  borderRadius: 'var(--radius-md)',
                  color: '#f87171'
                }}>
                  <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                    ⚠️ Role Restriction
                  </div>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    You are signed in as a <strong>{user.role === 'room_owner' ? 'Room Owner' : 'Administrator'}</strong>.
                    In-app enquiries can only be submitted from verified Student or Faculty accounts.
                  </p>
                </div>
              ) : data.status && data.status !== 'approved' ? (
                /* Case 4: Property not approved */
                <div style={{
                  padding: '16px 18px',
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--amber-300)'
                }}>
                  <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                    ⚠️ Listing Unavailable
                  </div>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    This accommodation is currently <strong>{data.status}</strong> and is not accepting new enquiries.
                  </p>
                </div>
              ) : (
                /* Case 5: Authenticated student/teacher enquiry form */
                <form onSubmit={handleSendEnquiry}>
                  {/* Sender Profile Summary */}
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(20, 184, 166, 0.08) 0%, rgba(15, 23, 42, 0.7) 100%)',
                    border: '1px solid rgba(20, 184, 166, 0.25)',
                    borderRadius: 'var(--radius-md)',
                    padding: '14px 16px',
                    marginBottom: '16px',
                    fontSize: '0.84rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Sending from:</span>
                      <strong style={{ color: 'var(--teal-300)' }}>{user.fullName}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Registered Email:</span>
                      <span style={{ color: 'var(--text-primary)' }}>{user.email}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Academic Affiliation:</span>
                      <span style={{ color: 'var(--text-primary)' }}>
                        {user.role === 'teacher' ? 'Faculty / Researcher' : 'Student / Scholar'}
                      </span>
                    </div>
                  </div>

                  {/* Error Notification */}
                  {enquiryError && (
                    <div style={{
                      padding: '10px 14px',
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: 'var(--radius-md)',
                      color: '#f87171',
                      fontSize: '0.84rem',
                      marginBottom: '14px'
                    }}>
                      ⚠️ {enquiryError}
                    </div>
                  )}

                  {/* Contact Phone Input */}
                  <div style={{ marginBottom: '14px' }}>
                    <label
                      htmlFor="enquiry-phone-input"
                      style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}
                    >
                      Your Contact / WhatsApp Number (Optional)
                    </label>
                    <input
                      type="tel"
                      id="enquiry-phone-input"
                      className="form-control"
                      value={enquiryPhone}
                      onChange={(e) => setEnquiryPhone(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      maxLength={20}
                      disabled={isSubmittingEnquiry}
                      style={{
                        width: '100%',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--border-medium)',
                        borderRadius: 'var(--radius-md)',
                        padding: '10px 12px',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem'
                      }}
                    />
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '4px' }}>
                      Host will use this number to phone or WhatsApp you regarding availability.
                    </div>
                  </div>

                  {/* Message Input */}
                  <div style={{ marginBottom: '14px' }}>
                    <label
                      htmlFor="enquiry-message-input"
                      style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}
                    >
                      Enquiry Message *
                    </label>
                    <textarea
                      id="enquiry-message-input"
                      className="form-control"
                      rows={5}
                      value={enquiryMessage}
                      onChange={(e) => setEnquiryMessage(e.target.value)}
                      placeholder="e.g. Hello, I am interested in renting this accommodation for the upcoming semester. Could you please share more details regarding utility costs and room viewing times?"
                      maxLength={2000}
                      disabled={isSubmittingEnquiry}
                      style={{
                        width: '100%',
                        resize: 'vertical',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--border-medium)',
                        borderRadius: 'var(--radius-md)',
                        padding: '10px 12px',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        lineHeight: 1.5
                      }}
                      required
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '4px' }}>
                      <span>Minimum 10 characters</span>
                      <span>{enquiryMessage.length} / 2000</span>
                    </div>
                  </div>

                  {/* Safety Note */}
                  <div style={{
                    fontSize: '0.74rem',
                    color: 'var(--text-subtle)',
                    marginBottom: '18px',
                    lineHeight: 1.4
                  }}>
                    🛡️ Your enquiry will be securely delivered to the verified landlord. Never transfer security deposits or advance rent without an in-person viewing.
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowEnquiryModal(false)}
                      disabled={isSubmittingEnquiry}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={isSubmittingEnquiry || enquiryMessage.trim().length < 10}
                      style={{ minWidth: '120px' }}
                    >
                      {isSubmittingEnquiry ? 'Sending...' : 'Send Enquiry'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Review Submission Modal Dialog (Stage 7) */}
      {showReviewModal && (
        <div
          className="modal-backdrop"
          style={{
            zIndex: 1300,
            background: 'rgba(5, 10, 24, 0.85)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setShowReviewModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-dialog-title"
        >
          <div
            className="modal-dialog"
            style={{
              maxWidth: '520px',
              width: '100%',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-medium)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg), 0 0 35px rgba(251, 191, 36, 0.15)',
              overflow: 'hidden',
              animation: 'fadeInUp 0.25s ease'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="modal-header" style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(251, 191, 36, 0.15)',
                  border: '1px solid rgba(251, 191, 36, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.2rem',
                  color: '#fbbf24'
                }}>
                  ⭐
                </div>
                <div>
                  <h3 id="review-dialog-title" style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                    {editingReviewId ? 'Edit Your Property Review' : 'Write a Property Review'}
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {data.title}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowReviewModal(false)}
                aria-label="Close review dialog"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="modal-body" style={{ padding: '22px' }}>
              {reviewSuccess ? (
                <div style={{ textAlign: 'center', padding: '24px 10px' }}>
                  <div style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    background: 'rgba(16, 185, 129, 0.15)',
                    border: '1px solid #10b981',
                    color: '#34d399',
                    fontSize: '1.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px'
                  }}>
                    ✓
                  </div>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '8px' }}>
                    {editingReviewId ? 'Review Updated Successfully!' : 'Review Submitted Successfully!'}
                  </h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: '20px' }}>
                    Thank you for sharing your experience. Your rating helps maintain trust and transparency across our campus community.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowReviewModal(false)}
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview}>
                  {reviewError && (
                    <div className="auth-alert-error" role="alert" style={{ marginBottom: '16px' }}>
                      <span>⚠️</span>
                      <span>{reviewError}</span>
                    </div>
                  )}

                  {/* Star Rating Selector */}
                  <div style={{ marginBottom: '18px' }}>
                    <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>
                      Overall Rating <span style={{ color: 'var(--teal-400)' }}>*</span>
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '2rem',
                            color: (hoverRating || newRating) >= star ? '#fbbf24' : 'rgba(255, 255, 255, 0.2)',
                            padding: '2px 4px',
                            transition: 'color 0.15s ease, transform 0.1s ease'
                          }}
                          aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                        >
                          ★
                        </button>
                      ))}
                      <span style={{ fontSize: '0.86rem', color: '#fbbf24', fontWeight: 600, marginLeft: '8px' }}>
                        {({
                          1: '1/5 — Poor',
                          2: '2/5 — Fair',
                          3: '3/5 — Good',
                          4: '4/5 — Very Good',
                          5: '5/5 — Excellent'
                        })[hoverRating || newRating]}
                      </span>
                    </div>
                  </div>

                  {/* Review Text */}
                  <div style={{ marginBottom: '16px' }}>
                    <label htmlFor="review-comment-input" style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      Written Review <span style={{ color: 'var(--teal-400)' }}>*</span>
                    </label>
                    <textarea
                      id="review-comment-input"
                      rows={4}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Share details about the room condition, amenities, landlord responsiveness, noise level, or distance to campus..."
                      className="form-control"
                      style={{
                        width: '100%',
                        resize: 'vertical',
                        padding: '10px 14px',
                        fontSize: '0.88rem',
                        background: 'rgba(15, 23, 42, 0.6)',
                        border: '1px solid var(--border-medium)',
                        borderRadius: 'var(--radius-md)',
                        color: 'var(--text-primary)',
                        lineHeight: 1.5
                      }}
                      required
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '4px' }}>
                      <span>Minimum 10 characters</span>
                      <span>{newComment.length} / 2000</span>
                    </div>
                  </div>

                  {/* Platform Policy Notice */}
                  <div style={{
                    fontSize: '0.74rem',
                    color: 'var(--text-subtle)',
                    marginBottom: '18px',
                    lineHeight: 1.4
                  }}>
                    🛡️ Community Standards: Reviews must be respectful and reflect authentic experiences. Fake, offensive, or defamatory reviews will be moderated.
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowReviewModal(false)}
                      disabled={isSubmittingReview}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={isSubmittingReview || newComment.trim().length < 10}
                      style={{ minWidth: '120px' }}
                    >
                      {isSubmittingReview ? 'Saving...' : editingReviewId ? 'Save Changes' : 'Submit Review'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stage 13 – Report Modal (student/teacher only) */}
      {showReportModal && (
        <ReportModal
          property={details ? { id: details.id, title: details.title } : (property ? { id: property.id, title: property.title } : null)}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
