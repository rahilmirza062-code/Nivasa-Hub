import React from 'react';
import PropertyCard from './PropertyCard';
import { getImageUrl } from '../services/api';

export default function FeaturedListings({
  properties = [],
  pagination = null,
  isLoading = false,
  errorMessage = null,
  selectedCategory,
  setSelectedCategory,
  sortOption = 'newest',
  onSortChange,
  // Active Filter states for chips
  searchQuery = '',
  onRemoveSearchQuery,
  propertyType = 'all',
  onRemovePropertyType,
  maxBudget = 'any',
  onRemoveMaxBudget,
  furnishing = 'all',
  onRemoveFurnishing,
  targetTenant = 'any',
  onRemoveTargetTenant,
  activeQuickTag = '',
  onRemoveQuickTag,
  // Actions
  onSelectProperty,
  onResetFilters,
  onRetry,
  onPageChange,
  // Saved properties (favorites)
  savedPropertyIds = [],
  savingPropertyIds = [],
  onToggleSave,
  onNavigate,
  // Recently viewed properties
  recentlyViewed = [],
  onClearRecentlyViewed
}) {
  const categories = [
    { id: 'all', label: 'All Accommodations' },
    { id: 'single_room', label: 'Single Rooms' },
    { id: 'pg_hostel', label: 'PG & Hostels' },
    { id: 'flat', label: 'Flats & Apartments' },
    { id: 'shared_room', label: 'Shared Rooms' }
  ];

  const TYPE_LABELS = {
    single_room: 'Single Room',
    shared_room: 'Shared Room',
    flat: 'Flat / Apt',
    pg_hostel: 'PG Hostel'
  };

  const FURNISHING_LABELS = {
    fully_furnished: 'Fully Furnished',
    semi_furnished: 'Semi-Furnished',
    unfurnished: 'Unfurnished'
  };

  const TENANT_LABELS = {
    student_only: 'Students Only',
    teacher_only: 'Faculty Only'
  };

  // Determine which filter chips to show
  const activeChips = [];
  if (searchQuery.trim()) {
    activeChips.push({
      id: 'search',
      label: `"${searchQuery.trim()}"`,
      onRemove: onRemoveSearchQuery
    });
  }
  if (propertyType !== 'all') {
    activeChips.push({
      id: 'type',
      label: `Type: ${TYPE_LABELS[propertyType] || propertyType}`,
      onRemove: onRemovePropertyType
    });
  }
  if (maxBudget !== 'any') {
    activeChips.push({
      id: 'budget',
      label: `Max: ₹${Number(maxBudget).toLocaleString('en-IN')}`,
      onRemove: onRemoveMaxBudget
    });
  }
  if (furnishing && furnishing !== 'all') {
    activeChips.push({
      id: 'furnishing',
      label: FURNISHING_LABELS[furnishing] || furnishing,
      onRemove: onRemoveFurnishing
    });
  }
  if (targetTenant && targetTenant !== 'any') {
    activeChips.push({
      id: 'tenant',
      label: TENANT_LABELS[targetTenant] || targetTenant,
      onRemove: onRemoveTargetTenant
    });
  }
  if (activeQuickTag) {
    activeChips.push({
      id: 'quicktag',
      label: activeQuickTag,
      onRemove: onRemoveQuickTag
    });
  }

  return (
    <section id="featured" className="section">
      <div className="container">
        <div className="section-header">
          <div className="section-tag">Verified Accommodation Discovery</div>
          <h2 className="section-title">Verified Spaces Near Top Campuses</h2>
          <p className="section-subtitle">
            Explore authentic, campus-proximity student rooms and research faculty apartments.
            All listings are verified for student safety and transparent pricing.
          </p>
        </div>

        {/* Filter categories & Sorting bar */}
        <div className="listings-filter-bar">
          <div className="filter-pills-group" role="tablist" aria-label="Accommodation Categories">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                className={`filter-pill ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="listings-actions-wrap">
            {/* Sorting control */}
            <div className="sort-control-wrap">
              <label htmlFor="listings-sort" className="sort-label">Sort By:</label>
              <select
                id="listings-sort"
                className="sort-select"
                value={sortOption}
                onChange={(e) => onSortChange && onSortChange(e.target.value)}
                aria-label="Sort accommodations by"
              >
                <option value="newest">Newest First</option>
                <option value="rent_asc">Lowest Rent (₹ to ₹₹₹)</option>
                <option value="rent_desc">Highest Rent (₹₹₹ to ₹)</option>
              </select>
            </div>

            <div className="listings-count">
              {isLoading ? (
                <span>Updating results...</span>
              ) : pagination ? (
                <span>Showing <strong>{properties.length}</strong> of <strong>{pagination.total}</strong> spaces</span>
              ) : (
                <span>Showing <strong>{properties.length}</strong> spaces</span>
              )}
            </div>
          </div>
        </div>

        {/* Active Filter Chips Bar */}
        {activeChips.length > 0 && (
          <div className="active-filters-wrap" aria-label="Active Search Filters">
            <span className="active-filters-label">Active Filters:</span>
            {activeChips.map((chip) => (
              <span key={chip.id} className="filter-chip">
                <span>{chip.label}</span>
                <button
                  type="button"
                  className="filter-chip-remove"
                  onClick={chip.onRemove}
                  aria-label={`Remove filter ${chip.label}`}
                  title="Remove this filter"
                >
                  ✕
                </button>
              </span>
            ))}
            <button
              type="button"
              className="filter-chips-clear-all"
              onClick={onResetFilters}
            >
              Clear All Filters
            </button>
          </div>
        )}

        {/* Loading Skeleton State */}
        {isLoading && (
          <div className="properties-grid" aria-busy="true" aria-label="Loading accommodations">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton-card">
                <div className="skeleton-box skeleton-image"></div>
                <div className="skeleton-content">
                  <div className="skeleton-box skeleton-line" style={{ width: '75%', height: '18px' }}></div>
                  <div className="skeleton-box skeleton-line" style={{ width: '50%', height: '14px' }}></div>
                  <div className="skeleton-box skeleton-line" style={{ width: '90%', height: '12px' }}></div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                    <div className="skeleton-box" style={{ width: '80px', height: '24px', borderRadius: '999px' }}></div>
                    <div className="skeleton-box" style={{ width: '90px', height: '24px', borderRadius: '999px' }}></div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <div className="skeleton-box" style={{ width: '90px', height: '26px' }}></div>
                    <div className="skeleton-box" style={{ width: '100px', height: '34px', borderRadius: '12px' }}></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State with Retry (No fake data fallback) */}
        {!isLoading && errorMessage && (
          <div style={{ maxWidth: '640px', margin: '30px auto' }}>
            <div className="auth-alert-error" role="alert">
              <span>⚠️</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '12px', flexWrap: 'wrap' }}>
                <span>{errorMessage}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onRetry}
                >
                  Retry
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Real Cards Grid */}
        {!isLoading && !errorMessage && properties.length > 0 && (
          <>
            <div className="properties-grid">
              {properties.map((prop) => (
                <PropertyCard
                  key={prop.id}
                  property={prop}
                  onSelectProperty={onSelectProperty}
                  isSaved={savedPropertyIds.includes(prop.id)}
                  isSaving={savingPropertyIds.includes(prop.id)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            {pagination && pagination.totalPages > 1 && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '16px',
                marginTop: '40px',
                paddingTop: '20px',
                borderTop: '1px solid var(--border-subtle)'
              }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => onPageChange(pagination.page - 1)}
                  style={{ minWidth: '100px' }}
                  aria-label="Go to previous page"
                >
                  ← Previous
                </button>

                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  Page <strong style={{ color: 'var(--teal-400)' }}>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => onPageChange(pagination.page + 1)}
                  style={{ minWidth: '100px' }}
                  aria-label="Go to next page"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}

        {/* Empty State */}
        {!isLoading && !errorMessage && properties.length === 0 && (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-lg)',
            padding: '48px 24px',
            textAlign: 'center',
            maxWidth: '580px',
            margin: '0 auto'
          }}>
            <p style={{ fontSize: '2.5rem', marginBottom: '12px' }}>{activeChips.length > 0 ? '🔍' : '🏠'}</p>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '8px' }}>
              {activeChips.length > 0
                ? 'No verified accommodations match your criteria'
                : 'No verified accommodations listed yet'}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '22px', lineHeight: 1.6 }}>
              {activeChips.length > 0
                ? 'No active listings currently match these search parameters. Try expanding your budget, selecting another accommodation type, or clearing filters.'
                : 'Connected to the server cleanly — there are currently 0 approved listings in the database. Are you a property host? List your room, flat, or PG for students and faculty.'}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {activeChips.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onResetFilters}
                >
                  Reset All Filters
                </button>
              ) : (
                onNavigate && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onNavigate('register', 'room_owner')}
                  >
                    🏠 List Your Property
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {/* Recently Viewed Properties Section (Requirement 4D) */}
        {recentlyViewed && recentlyViewed.length > 0 && (
          <div className="recently-viewed-section" aria-label="Recently viewed stays">
            <div className="recently-viewed-header">
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  🕒 Recently Viewed by You
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Quickly jump back into spaces you previously inspected on this device
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onClearRecentlyViewed}
                style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                aria-label="Clear recently viewed history"
              >
                Clear History
              </button>
            </div>

            <div className="recently-viewed-grid">
              {recentlyViewed.map((recent) => (
                <div
                  key={recent.id}
                  className="recent-card"
                  onClick={() => onSelectProperty(recent)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProperty(recent);
                    }
                  }}
                  aria-label={`View details for recently viewed stay: ${recent.title}`}
                >
                  {recent.primaryImageUrl ? (
                    <img
                      src={getImageUrl(recent.primaryImageUrl)}
                      alt={recent.title}
                      className="recent-thumb"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                      }}
                    />
                  ) : (
                    <div className="recent-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                      🏠
                    </div>
                  )}
                  <div className="recent-info">
                    {/^\[DEMO\]/i.test(recent.title || '') && (
                      <span className="badge badge-demo" style={{ alignSelf: 'flex-start', marginBottom: '4px', fontSize: '0.68rem', padding: '2px 7px' }}>
                        Sample Demo
                      </span>
                    )}
                    <span className="recent-title" title={recent.title}>{recent.title}</span>
                    <span className="recent-sub">
                      {recent.collegeName ? `🎓 ${recent.collegeName}` : `📍 ${recent.city || (/^\[DEMO\]/i.test(recent.title || '') ? 'Sample location' : 'Campus area')}`}
                    </span>
                    <span className="recent-price">
                      ₹{Number(recent.rentMonthly || 0).toLocaleString('en-IN')} / mo
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
