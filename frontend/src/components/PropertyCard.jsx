import React from 'react';

export default function PropertyCard({ property, onSelectProperty }) {
  return (
    <article className="property-card" aria-label={`Accommodation listing: ${property.title}`}>
      <div className="property-image-wrap">
        <img 
          src={property.imageUrl} 
          alt={`Photo of ${property.title}`} 
          className="property-image"
          loading="lazy"
        />
        
        {/* Strictly required demo indicator badge */}
        <div className="property-demo-overlay">
          <span className="badge badge-demo">
            <span>⚠️</span> {property.demoBadgeText}
          </span>
        </div>

        <span className="property-type-tag">
          {property.propertyTypeLabel}
        </span>
      </div>

      <div className="property-content">
        <div className="property-header">
          <h3 className="property-title">{property.title}</h3>
          <div className="property-rating" title={`${property.rating} out of 5 from ${property.reviewsCount} sample reviews`}>
            <span>★</span>
            <span>{property.rating}</span>
          </div>
        </div>

        <div className="property-campus">
          <span>🎓</span>
          <span>{property.collegeName}</span>
        </div>

        <div className="property-distance">
          <span>🚶‍♂️</span>
          <span>{property.distanceToCollege}</span>
        </div>

        <div className="property-amenities">
          {property.amenities.slice(0, 3).map((amenity, i) => (
            <span key={i} className="amenity-chip">{amenity}</span>
          ))}
          {property.amenities.length > 3 && (
            <span className="amenity-chip" style={{ color: 'var(--teal-400)' }}>
              +{property.amenities.length - 3} more
            </span>
          )}
        </div>

        <div className="property-footer">
          <div className="property-price">
            <span className="price-amount">₹{property.rentMonthly.toLocaleString('en-IN')}</span>
            <span className="price-period">per month • {property.furnishing}</span>
          </div>

          <button 
            type="button" 
            className="btn btn-outline-teal btn-sm"
            onClick={() => onSelectProperty(property)}
          >
            View Demo Details
          </button>
        </div>
      </div>
    </article>
  );
}
