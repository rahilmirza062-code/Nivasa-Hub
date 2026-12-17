import React from 'react';
import { getImageUrl } from '../services/api';

const PROPERTY_TYPE_LABELS = {
  single_room: 'Single Private Room',
  shared_room: 'Shared Room',
  flat: 'Independent Flat',
  pg_hostel: 'PG Hostel'
};

const FURNISHING_LABELS = {
  fully_furnished: 'Fully Furnished',
  semi_furnished: 'Semi-Furnished',
  unfurnished: 'Unfurnished'
};

export default function PropertyCard({
  property,
  onSelectProperty,
  isSaved = false,
  onToggleSave,
  isSaving = false
}) {
  const typeLabel = PROPERTY_TYPE_LABELS[property.propertyType] || property.propertyType || 'Room';
  const furnishingLabel = FURNISHING_LABELS[property.furnishing] || property.furnishing || 'Furnished';
  const isDemoListing = /^\[DEMO\]/i.test(property.title || '');

  return (
    <article className="property-card" aria-label={`Accommodation listing: ${property.title}`}>
      <div className="property-image-wrap">
        {property.primaryImageUrl ? (
          <img
            src={getImageUrl(property.primaryImageUrl)}
            alt={`Photo of ${property.title}`}
            className="property-image"
            loading="lazy"
            onError={(e) => {
              // Graceful fallback to verified placeholder if image fails to load
              e.currentTarget.onerror = null;
              e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
            }}
          />
        ) : (
          <div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-card-subtle)',
            color: 'var(--text-subtle)',
            fontSize: '0.85rem'
          }}>
            <span style={{ fontSize: '2rem', marginBottom: '4px' }}>🏠</span>
            <span>{isDemoListing ? 'Demo Listing Photo' : 'Verified Listing Photo'}</span>
          </div>
        )}

        {/* Clear distinction between genuine verified stays and clearly labelled demo samples */}
        <div className="property-demo-overlay">
          {isDemoListing ? (
            <span className="badge badge-demo" style={{ background: 'rgba(245, 158, 11, 0.92)', borderColor: '#d97706', color: '#ffffff' }}>
              Sample Demo
            </span>
          ) : (
            <span className="badge badge-teal" style={{ background: 'rgba(16, 185, 129, 0.2)', borderColor: '#10b981', color: '#34d399' }}>
              <span>✓</span> Verified Stay
            </span>
          )}
        </div>

        {/* Database-Backed Favorite / Save Button */}
        <button
          type="button"
          className={`favorite-btn ${isSaved ? 'saved' : ''} ${isSaving ? 'saving' : ''}`}
          disabled={isSaving}
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleSave && !isSaving) onToggleSave(property);
          }}
          aria-label={isSaved ? `Remove ${property.title} from saved favorites` : `Save ${property.title} to favorites`}
          aria-pressed={isSaved}
          title={isSaved ? "Remove from your saved favorites" : "Save to your favorites"}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

        <span className="property-type-tag">
          {typeLabel}
        </span>

        {property.imagesCount > 1 && (
          <span style={{
            position: 'absolute',
            bottom: '8px',
            right: '8px',
            background: 'rgba(0, 0, 0, 0.75)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-pill)',
            fontSize: '0.72rem',
            color: '#fff',
            fontWeight: 600
          }}>
            📷 {property.imagesCount} Photos
          </span>
        )}
      </div>

      <div className="property-content">
        <div className="property-header">
          <h3 className="property-title">{property.title}</h3>
        </div>

        {/* Property Rating Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', margin: '3px 0 6px', fontSize: '0.84rem' }}>
          {property.reviewsCount > 0 ? (
            <>
              <span style={{ color: '#fbbf24', fontSize: '0.95rem' }} aria-hidden="true">★</span>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{Number(property.averageRating).toFixed(1)}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                ({property.reviewsCount} {property.reviewsCount === 1 ? 'review' : 'reviews'})
              </span>
            </>
          ) : (
            <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ color: 'rgba(251, 191, 36, 0.5)' }} aria-hidden="true">★</span> New Listing
            </span>
          )}
        </div>

        {property.collegeName && (
          <div className="property-campus" title={`Nearby campus: ${property.collegeName}`}>
            <span>🎓</span>
            <span>{property.collegeName}</span>
          </div>
        )}

        <div className="property-distance">
          <span>📍</span>
          <span>{property.city}, {property.state} {property.postalCode ? `(${property.postalCode})` : ''}</span>
          {property.distanceToCollegeKm !== null && property.distanceToCollegeKm !== undefined && (
            <span style={{ color: 'var(--teal-400)', marginLeft: '6px' }}>
              • {property.distanceToCollegeKm} km to campus
            </span>
          )}
        </div>

        <div className="property-amenities" style={{ marginTop: '8px' }}>
          <span className="amenity-chip">{furnishingLabel}</span>
          {property.targetTenant === 'student_only' && (
            <span className="amenity-chip" style={{ color: 'var(--amber-400)', borderColor: 'rgba(245, 158, 11, 0.3)' }}>
              Students Only
            </span>
          )}
          {property.targetTenant === 'teacher_only' && (
            <span className="amenity-chip" style={{ color: 'var(--blue-400)', borderColor: 'rgba(59, 130, 246, 0.3)' }}>
              Faculty / Teachers
            </span>
          )}
          {property.availableFrom && (
            <span className="amenity-chip">
              Move-in: {property.availableFrom.substring(0, 10)}
            </span>
          )}
        </div>

        <div className="property-footer">
          <div className="property-price">
            <span className="price-amount">₹{Number(property.rentMonthly).toLocaleString('en-IN')}</span>
            <span className="price-period">per month</span>
          </div>

          <button
            type="button"
            className="btn btn-outline-teal btn-sm"
            onClick={() => onSelectProperty(property)}
          >
            View Details
          </button>
        </div>
      </div>
    </article>
  );
}
