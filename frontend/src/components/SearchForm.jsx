import React from 'react';

const POPULAR_CAMPUSES = [
  'Delhi University - North Campus',
  'IIT Delhi',
  'St. Xavier\'s College, Mumbai',
  'Savitribai Phule Pune University',
  'Bangalore University'
];

export default function SearchForm({
  searchQuery,
  setSearchQuery,
  propertyType,
  setPropertyType,
  maxBudget,
  setMaxBudget,
  furnishing,
  setFurnishing,
  targetTenant,
  setTargetTenant,
  activeQuickTag,
  setActiveQuickTag,
  onResetFilters,
  resultCount,
  isLoading
}) {
  const handleQuickTagClick = (tag) => {
    if (activeQuickTag === tag) {
      setActiveQuickTag('');
      if (tag === 'Under ₹6,000') setMaxBudget('any');
      if (tag === 'Faculty & Teachers') setTargetTenant && setTargetTenant('any');
      if (tag === 'Single Rooms') setPropertyType('all');
      if (tag === 'PG Hostels') setPropertyType('all');
      if (tag === 'Fully Furnished') setFurnishing && setFurnishing('all');
    } else {
      setActiveQuickTag(tag);
      if (tag === 'Under ₹6,000') setMaxBudget('6000');
      if (tag === 'Faculty & Teachers') setTargetTenant && setTargetTenant('teacher_only');
      if (tag === 'Single Rooms') setPropertyType('single_room');
      if (tag === 'PG Hostels') setPropertyType('pg_hostel');
      if (tag === 'Fully Furnished') setFurnishing && setFurnishing('fully_furnished');
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
    propertyType !== 'all' ||
    maxBudget !== 'any' ||
    (furnishing && furnishing !== 'all') ||
    (targetTenant && targetTenant !== 'any') ||
    activeQuickTag
  );

  return (
    <div id="search" className="search-container">
      <div className="search-box">
        <form onSubmit={(e) => e.preventDefault()} aria-label="Accommodation Search Form">
          <div className="search-grid">
            {/* College or Location Field */}
            <div className="search-field">
              <label htmlFor="search-college">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                  <path d="M6 12v5c3 3 9 3 12 0v-5"/>
                </svg>
                College, Campus, or City
              </label>
              <div className="input-with-icon">
                <span className="input-icon">📍</span>
                <input
                  id="search-college"
                  type="text"
                  className="search-input"
                  placeholder="e.g. Delhi University, IIT, Pune, Fort..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  list="campus-suggestions"
                />
                <datalist id="campus-suggestions">
                  {POPULAR_CAMPUSES.map((col, idx) => (
                    <option key={idx} value={col} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Accommodation Type */}
            <div className="search-field">
              <label htmlFor="search-type">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
                Accommodation Type
              </label>
              <div className="input-with-icon">
                <span className="input-icon">🏠</span>
                <select
                  id="search-type"
                  className="search-input"
                  value={propertyType}
                  onChange={(e) => {
                    setPropertyType(e.target.value);
                  }}
                >
                  <option value="all">All Accommodation Types</option>
                  <option value="single_room">Single Private Room</option>
                  <option value="shared_room">Shared / Twin Room</option>
                  <option value="flat">Independent Flat / 1BHK / 2BHK</option>
                  <option value="pg_hostel">PG Hostel (With Food/Services)</option>
                </select>
              </div>
            </div>

            {/* Monthly Budget */}
            <div className="search-field">
              <label htmlFor="search-budget">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="12" y1="1" x2="12" y2="23"/>
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                </svg>
                Max Monthly Rent
              </label>
              <div className="input-with-icon">
                <span className="input-icon">₹</span>
                <select
                  id="search-budget"
                  className="search-input"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                >
                  <option value="any">Any Budget</option>
                  <option value="5000">Up to ₹5,000 / mo</option>
                  <option value="6000">Up to ₹6,000 / mo</option>
                  <option value="8000">Up to ₹8,000 / mo</option>
                  <option value="12000">Up to ₹12,000 / mo</option>
                  <option value="15000">Up to ₹15,000 / mo</option>
                </select>
              </div>
            </div>

            {/* Action Button */}
            <div className="search-field">
              <label>&nbsp;</label>
              <button
                type="button"
                className="btn btn-primary search-btn"
                onClick={() => {
                  const elem = document.getElementById('featured');
                  if (elem) elem.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                {isLoading ? 'Searching...' : `Find Rooms (${resultCount})`}
              </button>
            </div>
          </div>

          {/* Quick Filter Tags */}
          <div className="quick-filters">
            <span className="quick-filter-label">Quick Filters:</span>
            {[
              'Under ₹6,000',
              'Single Rooms',
              'PG Hostels',
              'Fully Furnished',
              'Faculty & Teachers'
            ].map((tag) => (
              <button
                key={tag}
                type="button"
                className={`quick-tag ${activeQuickTag === tag ? 'active' : ''}`}
                onClick={() => handleQuickTagClick(tag)}
              >
                {tag}
              </button>
            ))}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                style={{
                  marginLeft: 'auto',
                  color: 'var(--text-muted)',
                  fontSize: '0.78rem',
                  textDecoration: 'underline',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Clear All Filters
              </button>
            )}
          </div>
        </form>

        {/* Live Search Information Banner */}
        <div className="search-notice-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>🛡️</span>
            <span>
              <strong>Verified Discovery:</strong> Searching real verified accommodation listings from our campus network.
            </span>
          </div>
          <span className="badge badge-teal" style={{ background: 'rgba(20, 184, 166, 0.15)', color: '#2dd4bf' }}>
            Live MySQL Search
          </span>
        </div>
      </div>
    </div>
  );
}
