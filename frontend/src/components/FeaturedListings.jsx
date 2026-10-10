import React from 'react';
import PropertyCard from './PropertyCard';

export default function FeaturedListings({
  properties,
  selectedCategory,
  setSelectedCategory,
  onSelectProperty,
  onResetFilters
}) {
  const categories = [
    { id: 'all', label: 'All Demo Listings' },
    { id: 'single_room', label: 'Single Rooms' },
    { id: 'pg_hostel', label: 'PG & Hostels' },
    { id: 'flat', label: '1BHK & 2BHK Flats' },
    { id: 'shared_room', label: 'Shared Rooms' }
  ];

  return (
    <section id="featured" className="section">
      <div className="container">
        <div className="section-header">
          <div className="section-tag">Featured Preview</div>
          <h2 className="section-title">Verified Spaces Near Top Campuses</h2>
          <p className="section-subtitle">
            Explore sample accommodations near university colleges. 
            All cards below are mock data to demonstrate the upcoming listing architecture.
          </p>
        </div>

        {/* Filter categories bar */}
        <div className="listings-filter-bar">
          <div className="filter-pills-group">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-pill ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="listings-count">
            Showing <strong>{properties.length}</strong> sample listings
          </div>
        </div>

        {/* Cards Grid */}
        {properties.length > 0 ? (
          <div className="properties-grid">
            {properties.map((prop) => (
              <PropertyCard
                key={prop.id}
                property={prop}
                onSelectProperty={onSelectProperty}
              />
            ))}
          </div>
        ) : (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-lg)',
            padding: '48px 24px',
            textAlign: 'center',
            maxWidth: '560px',
            margin: '0 auto'
          }}>
            <p style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔍</p>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '8px' }}>No demo listings match your criteria</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '20px' }}>
              Try adjusting the college name, accommodation category, or price budget in the search box above.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onResetFilters}
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
