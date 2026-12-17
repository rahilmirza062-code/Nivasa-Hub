import React, { useState, useEffect, useCallback } from 'react';
import { fetchPublicProperties, getImageUrl } from '../services/api';

const PROPERTY_TYPE_LABELS = {
  single_room: 'Single Room',
  shared_room: 'Shared Room',
  flat: 'Independent Flat',
  pg_hostel: 'PG Hostel'
};

const FURNISHING_LABELS = {
  fully_furnished: 'Fully Furnished',
  semi_furnished: 'Semi-Furnished',
  unfurnished: 'Unfurnished'
};

const TARGET_TENANT_LABELS = {
  student_only: 'Students Only',
  teacher_only: 'Faculty Only',
  any: 'Open to All'
};

export default function FindAccommodationPage({
  onNavigate,
  onSelectProperty,
  savedPropertyIds = [],
  onToggleSave
}) {
  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyType, setPropertyType] = useState('all');
  const [minRent, setMinRent] = useState('');
  const [maxRent, setMaxRent] = useState('any');
  const [maxDeposit, setMaxDeposit] = useState('any');
  const [furnishing, setFurnishing] = useState('all');
  const [targetTenant, setTargetTenant] = useState('any');
  const [availableFrom, setAvailableFrom] = useState('');
  const [sortOption, setSortOption] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const loadProperties = useCallback(async (page = 1) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = {
        page,
        limit: 12,
        sort: sortOption
      };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (propertyType !== 'all') params.property_type = propertyType;
      if (minRent !== '' && !isNaN(Number(minRent))) params.min_rent = Number(minRent);
      if (maxRent !== 'any') params.max_rent = maxRent;
      if (maxDeposit !== 'any') params.max_deposit = maxDeposit;
      if (furnishing !== 'all') params.furnishing = furnishing;
      if (targetTenant !== 'any') params.target_tenant = targetTenant;
      if (availableFrom) params.available_from = availableFrom;

      const res = await fetchPublicProperties(params);
      const list = Array.isArray(res.data)
        ? res.data
        : (Array.isArray(res.data?.properties) ? res.data.properties : null);
      const pageData = res.pagination || res.data?.pagination || null;

      if (res.success && list !== null) {
        setProperties(list);
        setPagination(pageData);
        setErrorMsg(null);
      } else {
        setErrorMsg(res.message || 'Failed to load properties.');
        setProperties([]);
        setPagination(null);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error connecting to database service.');
      setProperties([]);
      setPagination(null);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, propertyType, minRent, maxRent, maxDeposit, furnishing, targetTenant, availableFrom, sortOption]);

  useEffect(() => {
    loadProperties(currentPage);
  }, [loadProperties, currentPage]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setPropertyType('all');
    setMinRent('');
    setMaxRent('any');
    setMaxDeposit('any');
    setFurnishing('all');
    setTargetTenant('any');
    setAvailableFrom('');
    setSortOption('newest');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
    propertyType !== 'all' ||
    minRent !== '' ||
    maxRent !== 'any' ||
    maxDeposit !== 'any' ||
    furnishing !== 'all' ||
    targetTenant !== 'any' ||
    availableFrom !== ''
  );

  return (
    <div style={{ background: '#F7F9FC', minHeight: 'calc(100vh - 80px)', padding: '40px 0 60px' }}>
      <div className="container" style={{ maxWidth: '1240px', margin: '0 auto', padding: '0 20px' }}>
        {/* Header Breadcrumbs & Title */}
        <div style={{ marginBottom: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: '#52627A', marginBottom: '8px' }}>
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => onNavigate && onNavigate('landing')}
              style={{ color: '#0FAD9F', fontWeight: 600, padding: 0 }}
            >
              Home
            </button>
            <span>/</span>
            <span style={{ color: '#101828', fontWeight: 600 }}>Find Accommodation</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#101828', margin: '0 0 6px 0' }}>
                Explore Campus Accommodations
              </h1>
              <p style={{ color: '#52627A', fontSize: '0.98rem', margin: 0 }}>
                Verified student rooms, flats, and hostel residencies near premier campuses.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label htmlFor="find-sort-select" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                Sort:
              </label>
              <select
                id="find-sort-select"
                className="form-control"
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ width: 'auto', padding: '8px 12px', fontSize: '0.88rem' }}
              >
                <option value="newest">Newest First</option>
                <option value="rent_asc">Rent: Low to High</option>
                <option value="rent_desc">Rent: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar Card (Compact drawer on mobile) */}
        <div className="saas-card" style={{ marginBottom: '28px', padding: '24px' }}>
          <div className="mobile-filter-toggle-row">
            <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
              Filters {hasActiveFilters ? '• Active' : ''}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowMobileFilters(prev => !prev)}
              aria-expanded={showMobileFilters}
            >
              {showMobileFilters ? 'Hide Filters ▲' : 'Show Filters ▼'}
            </button>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label htmlFor="search-landmark-input" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
              Campus / Landmark / Location
            </label>
            <input
              id="search-landmark-input"
              type="text"
              className="form-control"
              placeholder="e.g. Near University Main Gate, Law College Road, DTU..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              onKeyDown={(e) => e.key === 'Enter' && loadProperties(1)}
            />
          </div>

          <div className={`filter-panel-collapsible ${showMobileFilters ? '' : 'is-collapsed'}`}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '14px', alignItems: 'flex-end' }}>
              <div>
                <label htmlFor="find-prop-type-select" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Property Type
                </label>
                <select
                  id="find-prop-type-select"
                  className="form-control"
                  value={propertyType}
                  onChange={(e) => {
                    setPropertyType(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="all">All Types</option>
                  <option value="single_room">Single Room</option>
                  <option value="shared_room">Shared Room</option>
                  <option value="flat">Independent Flat</option>
                  <option value="pg_hostel">PG Hostel</option>
                </select>
              </div>

              <div>
                <label htmlFor="find-min-rent-input" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Min Rent (₹)
                </label>
                <input
                  id="find-min-rent-input"
                  type="number"
                  min="0"
                  className="form-control"
                  placeholder="e.g. 4000"
                  value={minRent}
                  onChange={(e) => {
                    setMinRent(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div>
                <label htmlFor="find-budget-select" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Max Rent Budget
                </label>
                <select
                  id="find-budget-select"
                  className="form-control"
                  value={maxRent}
                  onChange={(e) => {
                    setMaxRent(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="any">Any Budget</option>
                  <option value="4000">Up to ₹4,000</option>
                  <option value="6000">Up to ₹6,000</option>
                  <option value="8000">Up to ₹8,000</option>
                  <option value="12000">Up to ₹12,000</option>
                  <option value="18000">Up to ₹18,000</option>
                  <option value="25000">Up to ₹25,000</option>
                </select>
              </div>

              <div>
                <label htmlFor="find-deposit-select" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Max Security Deposit
                </label>
                <select
                  id="find-deposit-select"
                  className="form-control"
                  value={maxDeposit}
                  onChange={(e) => {
                    setMaxDeposit(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="any">Any Deposit</option>
                  <option value="0">Zero Deposit</option>
                  <option value="10000">Up to ₹10,000</option>
                  <option value="20000">Up to ₹20,000</option>
                  <option value="50000">Up to ₹50,000</option>
                </select>
              </div>

              <div>
                <label htmlFor="find-furnishing-select" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Furnishing
                </label>
                <select
                  id="find-furnishing-select"
                  className="form-control"
                  value={furnishing}
                  onChange={(e) => {
                    setFurnishing(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="all">All Furnishing</option>
                  <option value="fully_furnished">Fully Furnished</option>
                  <option value="semi_furnished">Semi-Furnished</option>
                  <option value="unfurnished">Unfurnished</option>
                </select>
              </div>

              <div>
                <label htmlFor="find-tenant-select" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Suitable For
                </label>
                <select
                  id="find-tenant-select"
                  className="form-control"
                  value={targetTenant}
                  onChange={(e) => {
                    setTargetTenant(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="any">Students & Teachers</option>
                  <option value="student_only">Students Only</option>
                  <option value="teacher_only">Teachers / Faculty Only</option>
                </select>
              </div>

              <div>
                <label htmlFor="find-available-date" className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                  Available By
                </label>
                <input
                  id="find-available-date"
                  type="date"
                  className="form-control"
                  value={availableFrom}
                  onChange={(e) => {
                    setAvailableFrom(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>
            </div>
          </div>

          {/* Active Chips & Reset */}
          {hasActiveFilters && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Active Filters:</span>
              {searchQuery && (
                <span className="saas-filter-pill active" onClick={() => setSearchQuery('')} style={{ cursor: 'pointer' }}>
                  Search: "{searchQuery}" ✕
                </span>
              )}
              {propertyType !== 'all' && (
                <span className="saas-filter-pill active" onClick={() => setPropertyType('all')} style={{ cursor: 'pointer' }}>
                  {PROPERTY_TYPE_LABELS[propertyType] || propertyType} ✕
                </span>
              )}
              {maxRent !== 'any' && (
                <span className="saas-filter-pill active" onClick={() => setMaxRent('any')} style={{ cursor: 'pointer' }}>
                  Under ₹{Number(maxRent).toLocaleString('en-IN')} ✕
                </span>
              )}
              {furnishing !== 'all' && (
                <span className="saas-filter-pill active" onClick={() => setFurnishing('all')} style={{ cursor: 'pointer' }}>
                  {FURNISHING_LABELS[furnishing] || furnishing} ✕
                </span>
              )}
              {targetTenant !== 'any' && (
                <span className="saas-filter-pill active" onClick={() => setTargetTenant('any')} style={{ cursor: 'pointer' }}>
                  {TARGET_TENANT_LABELS[targetTenant] || targetTenant} ✕
                </span>
              )}
              <button
                type="button"
                className="auth-link-btn"
                onClick={handleResetFilters}
                style={{ marginLeft: 'auto', fontSize: '0.82rem', color: '#dc2626' }}
              >
                Clear All Filters
              </button>
            </div>
          )}
        </div>

        {/* Results Header */}
        {!errorMsg && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div style={{ fontSize: '0.95rem', color: '#52627A', fontWeight: 600 }}>
              {isLoading ? (
                'Searching verified stays...'
              ) : properties.length === 0 ? (
                'Found 0 verified stays matching your criteria'
              ) : (
                `Found ${pagination ? pagination.total : properties.length} verified stays`
              )}
            </div>
          </div>
        )}

        {/* Error Notification & Card */}
        {errorMsg ? (
          <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center', borderColor: '#FCA5A5', background: '#FEF2F2' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>⚠️</div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 8px 0', color: '#991B1B' }}>
              Failed to Load Accommodations
            </h3>
            <p style={{ color: '#B91C1C', fontSize: '0.92rem', maxWidth: '520px', margin: '0 auto 20px', lineHeight: 1.6 }}>
              {errorMsg}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadProperties(currentPage)}
              >
                🔄 Retry Connection
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleResetFilters}
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : isLoading ? (
          <div className="saas-card" style={{ padding: '60px 20px', textAlign: 'center' }}>
            <div className="status-dot online" style={{ width: '18px', height: '18px', margin: '0 auto 14px' }}></div>
            <p style={{ color: '#52627A', fontSize: '0.95rem', margin: 0 }}>
              Retrieving verified accommodations from database...
            </p>
          </div>
        ) : properties.length === 0 ? (
          <div className="saas-card" style={{ padding: '60px 24px', textAlign: 'center' }}>
            <p style={{ fontSize: '3rem', margin: '0 0 14px 0' }}>{hasActiveFilters ? '🔍' : '🏠'}</p>
            <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: '0 0 8px 0', color: '#101828' }}>
              {hasActiveFilters
                ? 'No Accommodations Match Your Search Criteria'
                : 'No Verified Accommodations Listed Yet'}
            </h3>
            <p style={{ color: '#52627A', fontSize: '0.92rem', maxWidth: '520px', margin: '0 auto 24px', lineHeight: 1.6 }}>
              {hasActiveFilters
                ? 'We could not find any listings matching your specific combination of filters. Try widening your budget limit or resetting filters to see all available campus stays.'
                : 'Connected to the server successfully, and there are currently 0 approved listings in the database. Property hosts can list verified rooms, flats, or PGs for admin approval.'}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleResetFilters}
                >
                  Reset All Filters
                </button>
              ) : (
                onNavigate && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onNavigate('register', 'room_owner')}
                  >
                    🏠 List Your Property
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="properties-grid" style={{
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '24px'
          }}>
            {properties.map((prop) => {
              const isSaved = savedPropertyIds.includes(prop.id);
              const isDemoListing = /^\[DEMO\]/i.test(prop.title || '');
              return (
                <div key={prop.id} className="property-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  {/* Thumbnail Banner */}
                  <div className="property-image-wrap" style={{ height: '190px', background: '#0f172a' }}>
                    <img
                      src={getImageUrl(prop.primary_image || prop.primary_image_url || prop.primaryImageUrl) || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'}
                      alt={prop.title}
                      className="property-image"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80';
                      }}
                    />

                    {/* Room Type & Demo/Verified Badges */}
                    <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span className="badge badge-teal" style={{ fontSize: '0.74rem', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(4px)' }}>
                        {PROPERTY_TYPE_LABELS[prop.property_type || prop.propertyType] || prop.property_type || prop.propertyType}
                      </span>
                      {isDemoListing ? (
                        <span className="badge badge-demo" style={{ fontSize: '0.7rem', background: 'rgba(217, 119, 6, 0.92)', color: '#ffffff', borderColor: '#b45309' }}>
                          Sample Demo
                        </span>
                      ) : (
                        <span className="badge badge-teal" style={{ fontSize: '0.7rem', background: 'rgba(16, 185, 129, 0.9)', color: '#ffffff', borderColor: '#059669' }}>
                          ✓ Verified
                        </span>
                      )}
                    </div>

                    {/* Bookmark Heart Button */}
                    <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                      <button
                        type="button"
                        onClick={() => onToggleSave && onToggleSave(prop)}
                        style={{
                          background: isSaved ? '#dc2626' : 'rgba(15, 23, 42, 0.75)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '50%',
                          width: '34px',
                          height: '34px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
                        }}
                        title={isSaved ? 'Remove from saved' : 'Save accommodation'}
                      >
                        {isSaved ? '❤️' : '🤍'}
                      </button>
                    </div>

                    {/* Tenant preference */}
                    {(prop.target_tenant || prop.targetTenant) && (prop.target_tenant || prop.targetTenant) !== 'any' && (
                      <div style={{ position: 'absolute', bottom: '10px', left: '10px' }}>
                        <span className="badge badge-teal" style={{ fontSize: '0.7rem', background: 'rgba(13, 148, 136, 0.9)', color: '#fff' }}>
                          👥 {TARGET_TENANT_LABELS[prop.target_tenant || prop.targetTenant] || prop.target_tenant || prop.targetTenant}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', flex: 1, background: '#FFFFFF' }}>
                    <h3 style={{ margin: '0 0 6px 0', fontSize: '1.08rem', fontWeight: 700, color: '#101828' }}>
                      {prop.title}
                    </h3>

                    <p style={{ margin: '0 0 10px 0', fontSize: '0.84rem', color: '#52627A' }}>
                      📍 {prop.address}, {prop.city} {prop.collegeName ? `• ${prop.collegeName}` : ''}
                    </p>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                      {prop.furnishing && (
                        <span style={{ fontSize: '0.74rem', background: '#F1F5F9', color: '#52627A', padding: '3px 8px', borderRadius: '4px', fontWeight: 500 }}>
                          🛋️ {FURNISHING_LABELS[prop.furnishing] || prop.furnishing}
                        </span>
                      )}
                      {((prop.distanceToCollegeKm !== null && prop.distanceToCollegeKm !== undefined) || (prop.distance_from_campus !== null && prop.distance_from_campus !== undefined)) && (
                        <span style={{ fontSize: '0.74rem', background: 'rgba(15, 173, 159, 0.1)', color: '#0FAD9F', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>
                          🎓 {prop.distanceToCollegeKm ?? prop.distance_from_campus} km from campus
                        </span>
                      )}
                    </div>

                    {/* Rent & Action */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
                      <div>
                        <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0FAD9F' }}>
                          ₹{Number(prop.rentMonthly || prop.rent_monthly || prop.monthlyRent || prop.monthly_rent || 0).toLocaleString('en-IN')}
                        </span>
                        <span style={{ fontSize: '0.78rem', color: '#52627A' }}>/month</span>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onSelectProperty && onSelectProperty(prop)}
                      >
                        View & Enquire
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {pagination && pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '36px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage <= 1 || isLoading}
            >
              ← Previous Page
            </button>
            <span style={{ fontSize: '0.88rem', color: '#475569', fontWeight: 600 }}>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCurrentPage(prev => Math.min(pagination.totalPages, prev + 1))}
              disabled={currentPage >= pagination.totalPages || isLoading}
            >
              Next Page →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
