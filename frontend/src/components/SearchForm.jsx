import React from 'react';
import { DEMO_COLLEGES_SUGGESTIONS } from '../utils/demoData';

export default function SearchForm({
  searchQuery,
  setSearchQuery,
  propertyType,
  setPropertyType,
  maxBudget,
  setMaxBudget,
  activeQuickTag,
  setActiveQuickTag,
  onResetFilters,
  resultCount
}) {
  const handleQuickTagClick = (tag) => {
    if (activeQuickTag === tag) {
      setActiveQuickTag('');
    } else {
      setActiveQuickTag(tag);
    }
  };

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
                College or Campus Area
              </label>
              <div className="input-with-icon">
                <span className="input-icon">📍</span>
                <input
                  id="search-college"
                  type="text"
                  className="search-input"
                  placeholder="e.g. Delhi University, Pune, St. Xavier's..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  list="college-suggestions"
                />
                <datalist id="college-suggestions">
                  {DEMO_COLLEGES_SUGGESTIONS.map((col, idx) => (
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
                  onChange={(e) => setPropertyType(e.target.value)}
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
                Find Rooms ({resultCount})
              </button>
            </div>
          </div>

          {/* Quick Filter Tags */}
          <div className="quick-filters">
            <span className="quick-filter-label">Quick Tags:</span>
            {[
              'Walking Distance (< 500m)',
              'Meals Included',
              'Faculty & Teachers',
              'Under ₹6,000',
              'Attached Washroom'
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

            {(searchQuery || propertyType !== 'all' || maxBudget !== 'any' || activeQuickTag) && (
              <button
                type="button"
                onClick={onResetFilters}
                style={{
                  marginLeft: 'auto',
                  color: 'var(--text-muted)',
                  fontSize: '0.78rem',
                  textDecoration: 'underline'
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        </form>

        {/* Prototype & Transparency Banner */}
        <div className="search-notice-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>ℹ️</span>
            <span>
              <strong>Prototype Mode:</strong> Filtering {resultCount} sample demo properties in real-time. 
              The backend MySQL search API and radius geo-lookup will be connected in Step 4.
            </span>
          </div>
          <span className="badge badge-demo">Sample Data</span>
        </div>
      </div>
    </div>
  );
}
