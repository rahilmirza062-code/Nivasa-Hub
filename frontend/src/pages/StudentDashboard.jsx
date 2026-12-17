import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchSavedProperties,
  removePropertyFromFavorites,
  fetchMyEnquiries,
  fetchMyReviews,
  updateReview,
  deleteReview,
  fetchMyReports,
  fetchPublicProperties,
  getImageUrl
} from '../services/api';
import WorkspaceLayout from '../components/workspace/WorkspaceLayout';
import ReportModal from '../components/ReportModal';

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

const REPORT_REASON_LABELS = {
  misleading_listing: 'Misleading Listing',
  inappropriate_content: 'Inappropriate Content',
  scam_or_fraud: 'Scam or Fraud',
  incorrect_pricing: 'Incorrect Pricing',
  unsafe_conditions: 'Unsafe Conditions',
  harassment: 'Harassment',
  property_unavailable: 'Property No Longer Available',
  other: 'Other'
};

const REPORT_STATUS_BADGES = {
  pending: {
    label: '⏳ Under Review',
    className: 'badge badge-amber'
  },
  investigating: {
    label: '🔍 Investigating',
    className: 'badge badge-blue'
  },
  resolved: {
    label: '✅ Resolved',
    className: 'badge badge-green'
  },
  dismissed: {
    label: '❌ Dismissed',
    className: 'badge badge-neutral'
  }
};

export default function StudentDashboard({
  onNavigate,
  onSelectProperty,
  savedPropertyIds = [],
  onToggleSave,
  onSavedIdsRefresh
}) {
  const { user, updateProfile } = useAuth();

  // Active module tab: 'overview' | 'find' | 'saved' | 'enquiries' | 'reviews' | 'reports' | 'profile'
  const [activeTab, setActiveTab] = useState('overview');

  // Shared feedback toast/banner
  const [actionSuccessMsg, setActionSuccessMsg] = useState(null);

  // -------------------------------------------------------------
  // Module 1: Saved Properties
  // -------------------------------------------------------------
  const [savedProperties, setSavedProperties] = useState([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(true);
  const [savedError, setSavedError] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const loadSavedListings = useCallback(async () => {
    setIsLoadingSaved(true);
    setSavedError(null);
    try {
      const res = await fetchSavedProperties({ limit: 50 });
      if (res.success && Array.isArray(res.data)) {
        setSavedProperties(res.data);
      } else {
        setSavedError(res.message || 'Failed to retrieve saved bookmarks.');
      }
    } catch (err) {
      setSavedError(err.message || 'Error connecting to database service.');
    } finally {
      setIsLoadingSaved(false);
    }
  }, []);

  const handleRemoveBookmark = async (prop) => {
    if (removingId) return;
    setRemovingId(prop.id);
    try {
      const res = await removePropertyFromFavorites(prop.id);
      if (res.success) {
        setSavedProperties(prev => prev.filter(p => p.id !== prop.id));
        setActionSuccessMsg(`Removed "${prop.title}" from your saved bookmarks.`);
        if (onSavedIdsRefresh) onSavedIdsRefresh();
        setTimeout(() => setActionSuccessMsg(null), 3500);
      } else {
        setSavedError(res.message || 'Failed to remove saved property.');
      }
    } catch (err) {
      setSavedError(err.message || 'Network error removing saved bookmark.');
    } finally {
      setRemovingId(null);
    }
  };

  // -------------------------------------------------------------
  // Module 2: Enquiries (Student Sent Enquiries)
  // -------------------------------------------------------------
  const [enquiries, setEnquiries] = useState([]);
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('all');
  const [isLoadingEnquiries, setIsLoadingEnquiries] = useState(true);
  const [enquiriesError, setEnquiriesError] = useState(null);

  const loadStudentEnquiries = useCallback(async (filterOverride) => {
    setIsLoadingEnquiries(true);
    setEnquiriesError(null);
    const activeFilter = filterOverride !== undefined ? filterOverride : enquiryStatusFilter;
    try {
      const params = { limit: 50 };
      if (activeFilter && activeFilter !== 'all') {
        params.status = activeFilter;
      }
      const res = await fetchMyEnquiries(params);
      if (res.success && Array.isArray(res.data)) {
        setEnquiries(res.data);
      } else {
        setEnquiriesError(res.message || 'Failed to retrieve enquiries.');
      }
    } catch (err) {
      setEnquiriesError(err.message || 'Error connecting to enquiry service.');
    } finally {
      setIsLoadingEnquiries(false);
    }
  }, [enquiryStatusFilter]);

  // -------------------------------------------------------------
  // Module 3: Reviews (Student Written Reviews)
  // -------------------------------------------------------------
  const [userReviews, setUserReviews] = useState([]);
  const [isLoadingUserReviews, setIsLoadingUserReviews] = useState(true);
  const [userReviewsError, setUserReviewsError] = useState(null);
  const [deletingReviewId, setDeletingReviewId] = useState(null);
  const [editingReview, setEditingReview] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [editReviewError, setEditReviewError] = useState(null);

  const loadStudentReviews = useCallback(async () => {
    setIsLoadingUserReviews(true);
    setUserReviewsError(null);
    try {
      const res = await fetchMyReviews({ limit: 50 });
      if (res.success && Array.isArray(res.data)) {
        setUserReviews(res.data);
      } else {
        setUserReviewsError(res.message || 'Failed to retrieve submitted reviews.');
      }
    } catch (err) {
      setUserReviewsError(err.message || 'Error connecting to review service.');
    } finally {
      setIsLoadingUserReviews(false);
    }
  }, []);

  const handleStartEditReview = (rev) => {
    setEditingReview(rev);
    setEditRating(rev.rating || 5);
    setEditComment(rev.comment || '');
    setEditReviewError(null);
  };

  const handleSaveEditedReview = async (e) => {
    if (e) e.preventDefault();
    if (!editingReview || isSavingReview) return;

    const trimmed = editComment.trim();
    if (trimmed.length < 10) {
      setEditReviewError('Review comment must be at least 10 characters long.');
      return;
    }
    if (trimmed.length > 2000) {
      setEditReviewError('Review comment cannot exceed 2000 characters.');
      return;
    }

    setIsSavingReview(true);
    setEditReviewError(null);
    try {
      const res = await updateReview(editingReview.id, {
        rating: editRating,
        comment: trimmed
      });
      if (res.success) {
        setUserReviews(prev => prev.map(r => r.id === editingReview.id ? {
          ...r,
          rating: editRating,
          comment: trimmed,
          updatedAt: new Date().toISOString()
        } : r));
        setEditingReview(null);
        setActionSuccessMsg('Review updated successfully.');
        setTimeout(() => setActionSuccessMsg(null), 3500);
      } else {
        setEditReviewError(res.message || 'Failed to update review.');
      }
    } catch (err) {
      setEditReviewError(err.message || 'Network error updating review.');
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (deletingReviewId) return;
    const confirmDelete = window.confirm('Are you sure you want to delete this review?');
    if (!confirmDelete) return;

    setDeletingReviewId(reviewId);
    try {
      const res = await deleteReview(reviewId);
      if (res.success) {
        setUserReviews(prev => prev.filter(r => r.id !== reviewId));
        setActionSuccessMsg('Review deleted successfully.');
        setTimeout(() => setActionSuccessMsg(null), 3500);
      } else {
        setUserReviewsError(res.message || 'Failed to delete review.');
      }
    } catch (err) {
      setUserReviewsError(err.message || 'Error deleting review.');
    } finally {
      setDeletingReviewId(null);
    }
  };

  // -------------------------------------------------------------
  // Module 4: Reports & Grievances (Stage 13)
  // -------------------------------------------------------------
  const [userReports, setUserReports] = useState([]);
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState(null);
  const [showDashboardReportModal, setShowDashboardReportModal] = useState(false);

  const loadStudentReports = useCallback(async (filterOverride) => {
    setIsLoadingReports(true);
    setReportsError(null);
    const activeFilter = filterOverride !== undefined ? filterOverride : reportStatusFilter;
    try {
      const params = { limit: 50 };
      if (activeFilter && activeFilter !== 'all') {
        params.status = activeFilter;
      }
      const res = await fetchMyReports(params);
      if (res.success && Array.isArray(res.data)) {
        setUserReports(res.data);
      } else {
        setReportsError(res.message || 'Failed to retrieve submitted reports.');
      }
    } catch (err) {
      setReportsError(err.message || 'Error connecting to reports service.');
    } finally {
      setIsLoadingReports(false);
    }
  }, [reportStatusFilter]);

  // -------------------------------------------------------------
  // Module 5: Find Accommodation (In-Portal Search for Student / Teacher)
  // -------------------------------------------------------------
  const isTeacherRole = user?.role === 'teacher';
  const roleTargetTenant = isTeacherRole ? 'teacher_only' : 'student_only';

  const [portalSearchQuery, setPortalSearchQuery] = useState('');
  const [portalType, setPortalType] = useState('all');
  const [portalMinRent, setPortalMinRent] = useState('');
  const [portalBudget, setPortalBudget] = useState('any');
  const [portalMaxDeposit, setPortalMaxDeposit] = useState('any');
  const [portalOccupancy, setPortalOccupancy] = useState('all');
  const [portalFurnishing, setPortalFurnishing] = useState('all');
  const [portalFood, setPortalFood] = useState('all');
  const [portalAmenity, setPortalAmenity] = useState('');
  const [portalAvailableFrom, setPortalAvailableFrom] = useState('');
  const [portalSort, setPortalSort] = useState('newest');
  const [portalPage, setPortalPage] = useState(1);
  const [portalPagination, setPortalPagination] = useState(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [portalProperties, setPortalProperties] = useState([]);
  const [isSearchingPortal, setIsSearchingPortal] = useState(false);
  const [portalSearchError, setPortalSearchError] = useState(null);

  const hasActivePortalFilters = Boolean(
    portalSearchQuery.trim() ||
    portalType !== 'all' ||
    portalMinRent !== '' ||
    portalBudget !== 'any' ||
    portalMaxDeposit !== 'any' ||
    portalOccupancy !== 'all' ||
    portalFurnishing !== 'all' ||
    portalFood !== 'all' ||
    portalAmenity !== '' ||
    portalAvailableFrom !== ''
  );

  const loadPortalProperties = useCallback(async (pageOverride) => {
    setIsSearchingPortal(true);
    setPortalSearchError(null);
    const targetPage = pageOverride !== undefined ? pageOverride : portalPage;
    try {
      const params = {
        page: targetPage,
        limit: 12,
        sort: portalSort,
        target_tenant: roleTargetTenant
      };
      if (portalSearchQuery.trim()) params.search = portalSearchQuery.trim();
      if (portalType !== 'all') params.property_type = portalType;
      if (portalMinRent !== '' && !isNaN(Number(portalMinRent))) params.min_rent = Number(portalMinRent);
      if (portalBudget !== 'any') params.max_rent = portalBudget;
      if (portalMaxDeposit !== 'any') params.max_deposit = portalMaxDeposit;
      if (portalOccupancy !== 'all') params.occupancy_type = portalOccupancy;
      if (portalFurnishing !== 'all') params.furnishing = portalFurnishing;
      if (portalFood !== 'all') params.food_available = portalFood;
      if (portalAmenity.trim()) params.amenity = portalAmenity.trim();
      if (portalAvailableFrom) params.available_from = portalAvailableFrom;

      const res = await fetchPublicProperties(params);
      const list = Array.isArray(res.data)
        ? res.data
        : (Array.isArray(res.data?.properties) ? res.data.properties : null);
      if (res.success && list !== null) {
        setPortalProperties(list);
        setPortalPagination(res.pagination || res.data?.pagination || null);
      } else {
        setPortalSearchError(res.message || 'Failed to load accommodations.');
      }
    } catch (err) {
      setPortalSearchError(err.message || 'Error searching accommodations.');
    } finally {
      setIsSearchingPortal(false);
    }
  }, [
    portalPage,
    portalSort,
    roleTargetTenant,
    portalSearchQuery,
    portalType,
    portalMinRent,
    portalBudget,
    portalMaxDeposit,
    portalOccupancy,
    portalFurnishing,
    portalFood,
    portalAmenity,
    portalAvailableFrom
  ]);

  const handleResetPortalFilters = () => {
    setPortalSearchQuery('');
    setPortalType('all');
    setPortalMinRent('');
    setPortalBudget('any');
    setPortalMaxDeposit('any');
    setPortalOccupancy('all');
    setPortalFurnishing('all');
    setPortalFood('all');
    setPortalAmenity('');
    setPortalAvailableFrom('');
    setPortalSort('newest');
    setPortalPage(1);
  };

  // -------------------------------------------------------------
  // Module 6: My Profile Editor
  // -------------------------------------------------------------
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCollege, setProfileCollege] = useState('');
  const [profileDept, setProfileDept] = useState('');
  const [profileYear, setProfileYear] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName || '');
      setProfilePhone(user.phone || '');
      if (user.profile) {
        setProfileCollege(user.profile.collegeName || '');
        setProfileDept(user.profile.department || '');
        setProfileYear(user.profile.academicYearOrDesignation || '');
      }
    }
  }, [user]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMessage({ text: '', type: '' });

    if (!profileName.trim() || profileName.trim().length < 2) {
      setProfileMessage({ text: 'Full name is required (minimum 2 characters).', type: 'error' });
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const payload = {
        full_name: profileName.trim(),
        phone: profilePhone.trim() || null,
        college_name: profileCollege.trim() || null,
        department: profileDept.trim() || null,
        academic_year_or_designation: profileYear.trim() || null
      };
      const res = await updateProfile(payload);
      if (res.success) {
        setProfileMessage({ text: 'Your profile has been updated successfully!', type: 'success' });
        setTimeout(() => setProfileMessage({ text: '', type: '' }), 4000);
      } else {
        setProfileMessage({ text: res.message || 'Failed to update profile.', type: 'error' });
      }
    } catch (err) {
      setProfileMessage({ text: err.message || 'Error updating profile.', type: 'error' });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Initial load
  useEffect(() => {
    loadSavedListings();
    loadStudentEnquiries();
    loadStudentReviews();
    loadStudentReports();
    loadPortalProperties();
  }, [loadSavedListings, loadStudentEnquiries, loadStudentReviews, loadStudentReports, loadPortalProperties]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  // Sidebar navigation configuration
  const navItems = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'find', label: 'Find Accommodation', icon: '🔍' },
    { id: 'saved', label: 'Saved Properties', icon: '⭐', badge: savedProperties.length, badgeVariant: 'teal' },
    { id: 'enquiries', label: 'My Enquiries', icon: '💬', badge: enquiries.length, badgeVariant: 'teal' },
    { id: 'reviews', label: 'My Reviews', icon: '⭐', badge: userReviews.length },
    { id: 'reports', label: 'Reports & Grievances', icon: '🚩', badge: userReports.length },
    { id: 'profile', label: 'My Profile', icon: '👤' }
  ];

  const getPageTitle = () => {
    switch (activeTab) {
      case 'overview': return 'Workspace Overview';
      case 'find': return 'Find Accommodation';
      case 'saved': return 'Saved Properties';
      case 'enquiries': return 'My Sent Enquiries';
      case 'reviews': return 'My Property Reviews';
      case 'reports': return 'Reports & Grievances';
      case 'profile': return 'My Profile & Campus ID';
      default: return 'Workspace';
    }
  };

  const getPageSubtitle = () => {
    switch (activeTab) {
      case 'overview': return `Welcome back, ${user?.fullName || (isTeacherRole ? 'Faculty Member' : 'Scholar')}. Here is your accommodation activity snapshot.`;
      case 'find': return isTeacherRole
        ? 'Discover approved faculty and open-to-all accommodations near your campus.'
        : 'Discover approved student and open-to-all accommodations near your campus.';
      case 'saved': return 'Review and manage your bookmarked accommodations.';
      case 'enquiries': return 'Track direct owner communication and application statuses.';
      case 'reviews': return 'Ratings and genuine feedback you shared with the campus community.';
      case 'reports': return 'Reported issues, concerns, and dispute resolution tracking.';
      case 'profile': return 'Update your student/faculty identity and contact preferences.';
      default: return '';
    }
  };

  const roleTitle = user?.role === 'teacher' ? 'Faculty Portal' : 'Student Portal';

  return (
    <WorkspaceLayout
      roleTitle={roleTitle}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={getPageTitle()}
      pageSubtitle={getPageSubtitle()}
      onNavigate={onNavigate}
      actions={
        activeTab === 'reports' ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowDashboardReportModal(true)}
          >
            🚩 File New Grievance
          </button>
        ) : activeTab === 'saved' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadSavedListings}
            disabled={isLoadingSaved}
          >
            🔄 Refresh
          </button>
        ) : activeTab === 'enquiries' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadStudentEnquiries()}
            disabled={isLoadingEnquiries}
          >
            🔄 Refresh
          </button>
        ) : null
      }
    >
      {/* Toast Notification Banner */}
      {actionSuccessMsg && (
        <div className="auth-alert-success" role="status" style={{ marginBottom: '20px' }}>
          <span>✓</span>
          <span>{actionSuccessMsg}</span>
        </div>
      )}

      {/* =========================================================================
          MODULE 1: OVERVIEW
          ========================================================================= */}
      {activeTab === 'overview' && (
        <div>
          {/* Welcome Banner */}
          <div className="saas-card" style={{
            background: 'linear-gradient(135deg, rgba(13, 148, 136, 0.08) 0%, rgba(248, 250, 252, 0.95) 100%)',
            border: '1px solid rgba(13, 148, 136, 0.25)',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span className="badge badge-teal">
                    {user?.role === 'teacher' ? '👨‍🏫 Faculty Member' : '🎓 Verified Student'}
                  </span>
                  <span className="badge badge-green">Active Campus Session</span>
                </div>
                <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '0 0 6px 0' }}>
                  Welcome, {user?.fullName || 'Scholar'}!
                </h2>
                <p style={{ color: '#475569', fontSize: '0.92rem', margin: 0 }}>
                  🏫 <strong>Campus:</strong> {user?.profile?.collegeName || 'Not specified'}
                  {user?.profile?.department ? ` • ${user.profile.department}` : ''}
                  {user?.profile?.academicYearOrDesignation ? ` (${user.profile.academicYearOrDesignation})` : ''}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setActiveTab('find')}
                >
                  🔍 Find Accommodation
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('profile')}
                >
                  ⚙️ Edit Profile
                </button>
              </div>
            </div>
          </div>

          {/* SaaS KPI Stat Cards Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '28px'
          }}>
            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('saved')}
              title="View bookmarked spaces"
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Saved Spaces</span>
                <span style={{ fontSize: '1.25rem' }}>⭐</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#0d9488' }}>
                {isLoadingSaved ? '...' : savedProperties.length}
              </div>
              <div className="saas-stat-sub">Bookmarked accommodations</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('enquiries')}
              title="View sent enquiries"
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Sent Enquiries</span>
                <span style={{ fontSize: '1.25rem' }}>💬</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#2563eb' }}>
                {isLoadingEnquiries ? '...' : enquiries.length}
              </div>
              <div className="saas-stat-sub">Host communication threads</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('reviews')}
              title="View your reviews"
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Reviews Shared</span>
                <span style={{ fontSize: '1.25rem' }}>⭐</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#d97706' }}>
                {isLoadingUserReviews ? '...' : userReviews.length}
              </div>
              <div className="saas-stat-sub">Community reviews posted</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('reports')}
              title="View grievance reports"
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Filed Grievances</span>
                <span style={{ fontSize: '1.25rem' }}>🚩</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#dc2626' }}>
                {isLoadingReports ? '...' : userReports.length}
              </div>
              <div className="saas-stat-sub">Disputes & issues filed</div>
            </div>
          </div>

          {/* Recent Activity Double Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
            {/* Recent Enquiries Preview */}
            <div className="saas-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  💬 Recent Enquiries
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('enquiries')}
                  style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                >
                  View All ({enquiries.length})
                </button>
              </div>

              {isLoadingEnquiries ? (
                <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Loading enquiries...</p>
              ) : enquiries.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '1.4rem' }}>💬</p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>No enquiries sent yet.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {enquiries.slice(0, 3).map((enq) => (
                    <div key={enq.id} style={{
                      padding: '12px',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                          {enq.property_title || 'Accommodation Request'}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {formatDate(enq.created_at)}
                        </div>
                      </div>
                      <span className={`badge ${enq.status === 'responded' ? 'badge-green' : enq.status === 'pending' ? 'badge-amber' : 'badge-neutral'}`}>
                        {enq.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Bookmarks Preview */}
            <div className="saas-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  ⭐ Saved Accommodations
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('saved')}
                  style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                >
                  View All ({savedProperties.length})
                </button>
              </div>

              {isLoadingSaved ? (
                <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Loading bookmarks...</p>
              ) : savedProperties.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '1.4rem' }}>⭐</p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>No saved spaces yet.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {savedProperties.slice(0, 3).map((prop) => (
                    <div key={prop.id} style={{
                      padding: '12px',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{prop.title}</span>
                          {/^\[DEMO\]/i.test(prop.title || '') && (
                            <span className="badge badge-demo" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>
                              Sample Demo
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          ₹{(prop.monthly_rent || prop.rentMonthly || prop.monthlyRent)?.toLocaleString('en-IN')}/mo • {prop.city}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.78rem', padding: '4px 8px' }}
                        onClick={() => onSelectProperty && onSelectProperty(prop)}
                      >
                        View
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODULE 2: FIND ACCOMMODATION
          ========================================================================= */}
      {activeTab === 'find' && (
        <div>
          {/* Role Visibility Notice */}
          <div style={{
            padding: '10px 14px',
            marginBottom: '16px',
            borderRadius: '10px',
            background: '#f0fdfa',
            border: '1px solid #ccfbf1',
            color: '#0f766e',
            fontSize: '0.84rem'
          }}>
            {isTeacherRole
              ? '👩‍🏫 Showing approved accommodations suitable for Teachers / Faculty and open-to-all residences (student-only listings are excluded).'
              : '🎓 Showing approved accommodations suitable for Students and open-to-all residences.'}
          </div>

          {/* Search & Filters Card (Compact drawer on mobile) */}
          <div className="saas-card" style={{ marginBottom: '24px' }}>
            <div className="mobile-filter-toggle-row">
              <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
                Search & Filters {hasActivePortalFilters ? '• Active' : ''}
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

            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: '14px' }}>
              <div style={{ flex: '1 1 260px' }}>
                <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                  Search by Location, City, Locality or College
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Rohini, Hauz Khas, DTU, IIT Delhi..."
                  value={portalSearchQuery}
                  onChange={(e) => {
                    setPortalSearchQuery(e.target.value);
                    setPortalPage(1);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && loadPortalProperties(1)}
                />
              </div>

              <div style={{ width: '180px' }}>
                <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                  Sort By
                </label>
                <select
                  className="form-control"
                  value={portalSort}
                  onChange={(e) => {
                    setPortalSort(e.target.value);
                    setPortalPage(1);
                  }}
                >
                  <option value="newest">Newest First</option>
                  <option value="rent_asc">Lowest Rent</option>
                  <option value="rent_desc">Highest Rent</option>
                </select>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ height: '42px', minWidth: '140px' }}
                onClick={() => loadPortalProperties(1)}
                disabled={isSearchingPortal}
              >
                {isSearchingPortal ? 'Searching...' : '🔍 Search'}
              </button>
            </div>

            <div className={`filter-panel-collapsible ${showMobileFilters ? '' : 'is-collapsed'}`}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px', alignItems: 'flex-end' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Property Type
                  </label>
                  <select
                    className="form-control"
                    value={portalType}
                    onChange={(e) => { setPortalType(e.target.value); setPortalPage(1); }}
                  >
                    <option value="all">All Types</option>
                    <option value="single_room">Single Room</option>
                    <option value="shared_room">Shared Room</option>
                    <option value="pg_hostel">PG Hostel</option>
                    <option value="flat">Flat / Apartment</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Single or Shared
                  </label>
                  <select
                    className="form-control"
                    value={portalOccupancy}
                    onChange={(e) => { setPortalOccupancy(e.target.value); setPortalPage(1); }}
                  >
                    <option value="all">Any Occupancy</option>
                    <option value="single">Single / Private</option>
                    <option value="shared">Shared / PG Hostel</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Min Rent (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    placeholder="e.g. 4000"
                    value={portalMinRent}
                    onChange={(e) => { setPortalMinRent(e.target.value); setPortalPage(1); }}
                  />
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Max Rent
                  </label>
                  <select
                    className="form-control"
                    value={portalBudget}
                    onChange={(e) => { setPortalBudget(e.target.value); setPortalPage(1); }}
                  >
                    <option value="any">Any Rent</option>
                    <option value="6000">Up to ₹6,000</option>
                    <option value="10000">Up to ₹10,000</option>
                    <option value="15000">Up to ₹15,000</option>
                    <option value="25000">Up to ₹25,000</option>
                    <option value="35000">Up to ₹35,000</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Max Security Deposit
                  </label>
                  <select
                    className="form-control"
                    value={portalMaxDeposit}
                    onChange={(e) => { setPortalMaxDeposit(e.target.value); setPortalPage(1); }}
                  >
                    <option value="any">Any Deposit</option>
                    <option value="0">Zero Deposit (₹0)</option>
                    <option value="10000">Up to ₹10,000</option>
                    <option value="20000">Up to ₹20,000</option>
                    <option value="50000">Up to ₹50,000</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Furnishing Status
                  </label>
                  <select
                    className="form-control"
                    value={portalFurnishing}
                    onChange={(e) => { setPortalFurnishing(e.target.value); setPortalPage(1); }}
                  >
                    <option value="all">All Furnishing</option>
                    <option value="fully_furnished">Fully Furnished</option>
                    <option value="semi_furnished">Semi-Furnished</option>
                    <option value="unfurnished">Unfurnished</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Food Availability
                  </label>
                  <select
                    className="form-control"
                    value={portalFood}
                    onChange={(e) => { setPortalFood(e.target.value); setPortalPage(1); }}
                  >
                    <option value="all">Any Food Option</option>
                    <option value="true">Meals / Food Included</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Amenities Keyword
                  </label>
                  <select
                    className="form-control"
                    value={portalAmenity}
                    onChange={(e) => { setPortalAmenity(e.target.value); setPortalPage(1); }}
                  >
                    <option value="">All Amenities</option>
                    <option value="wifi">High-Speed Wi-Fi</option>
                    <option value="ac">Air Conditioning (AC)</option>
                    <option value="laundry">Laundry</option>
                    <option value="power">Power Backup</option>
                    <option value="security">24/7 Security</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                    Available By Date
                  </label>
                  <input
                    type="date"
                    className="form-control"
                    value={portalAvailableFrom}
                    onChange={(e) => { setPortalAvailableFrom(e.target.value); setPortalPage(1); }}
                  />
                </div>
              </div>

              {hasActivePortalFilters && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleResetPortalFilters}
                  >
                    Clear All Filters
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Search Results */}
          {portalSearchError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px', justifyContent: 'space-between' }}>
              <span>⚠️ {portalSearchError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadPortalProperties(portalPage)}>
                Retry
              </button>
            </div>
          )}

          {isSearchingPortal ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Searching approved accommodations...</p>
            </div>
          ) : portalProperties.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>{hasActivePortalFilters ? '🔍' : '🏠'}</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>
                {hasActivePortalFilters ? 'No matching stays found' : 'No approved accommodations listed yet'}
              </h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '460px', margin: '0 auto 20px' }}>
                {hasActivePortalFilters
                  ? 'Try adjusting your search query, rent/deposit limits, or clearing filters.'
                  : 'Connected cleanly — approved listings suitable for your role will appear here once published by hosts and approved by Admin.'}
              </p>
              {hasActivePortalFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleResetPortalFilters}
                >
                  Clear All Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                gap: '20px'
              }}>
                {portalProperties.map((prop) => {
                  const isSaved = savedPropertyIds.includes(prop.id);
                  const isDemoListing = /^\[DEMO\]/i.test(prop.title || '');
                  const typeKey = prop.property_type || prop.propertyType;
                  const tenantKey = prop.target_tenant || prop.targetTenant;
                  return (
                    <div key={prop.id} className="property-card" style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                      <div className="property-image-wrap" style={{ position: 'relative', height: '180px', background: '#0f172a' }}>
                        <img
                          src={getImageUrl(prop.primary_image || prop.primary_image_url || prop.primaryImageUrl) || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'}
                          alt={prop.title}
                          className="property-image"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80';
                          }}
                        />
                        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span className="badge badge-teal" style={{ fontSize: '0.72rem', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(4px)' }}>
                            {PROPERTY_TYPE_LABELS[typeKey] || typeKey}
                          </span>
                          {isDemoListing ? (
                            <span className="badge badge-demo" style={{ fontSize: '0.7rem', background: 'rgba(217, 119, 6, 0.92)', color: '#ffffff', borderColor: '#b45309' }}>
                              Sample Demo
                            </span>
                          ) : (
                            <span className="badge badge-teal" style={{ fontSize: '0.7rem', background: 'rgba(16, 185, 129, 0.9)', color: '#ffffff', borderColor: '#059669' }}>
                              ✓ Approved
                            </span>
                          )}
                        </div>
                        <div style={{ position: 'absolute', bottom: '10px', right: '10px' }}>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => onToggleSave && onToggleSave(prop)}
                            style={{
                              background: isSaved ? '#dc2626' : 'rgba(15, 23, 42, 0.75)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '50%',
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer'
                            }}
                            title={isSaved ? 'Remove from saved' : 'Save accommodation'}
                          >
                            {isSaved ? '❤️' : '🤍'}
                          </button>
                        </div>
                      </div>

                      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                        <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
                          {prop.title}
                        </h4>
                        <p style={{ margin: '0 0 6px 0', fontSize: '0.82rem', color: '#64748b' }}>
                          📍 {prop.address}, {prop.city}{prop.state ? `, ${prop.state}` : ''}
                        </p>
                        <p style={{ margin: '0 0 8px 0', fontSize: '0.78rem', color: '#475569' }}>
                          🎓 {prop.collegeName || 'College: Not specified'}
                        </p>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                          <span style={{ fontSize: '0.72rem', background: '#f1f5f9', color: '#475569', padding: '2px 7px', borderRadius: '4px' }}>
                            {typeKey === 'single_room' || typeKey === 'flat' ? 'Private / Single' : 'Shared / Hostel'}
                          </span>
                          <span style={{ fontSize: '0.72rem', background: '#f0fdfa', color: '#0f766e', padding: '2px 7px', borderRadius: '4px' }}>
                            {tenantKey === 'student_only' ? 'Students Only' : tenantKey === 'teacher_only' ? 'Teachers Only' : 'Students & Teachers'}
                          </span>
                          <span style={{ fontSize: '0.72rem', background: '#f8fafc', color: '#475569', padding: '2px 7px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                            Available: {prop.availableFrom ? String(prop.availableFrom).substring(0, 10) : 'Not specified'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                          <div>
                            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0d9488' }}>
                              ₹{(prop.monthly_rent || prop.rentMonthly || prop.monthlyRent)?.toLocaleString('en-IN')}
                            </span>
                            <span style={{ fontSize: '0.76rem', color: '#64748b' }}>/mo</span>
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                              Deposit: {Number(prop.depositAmount || 0) > 0 ? `₹${Number(prop.depositAmount).toLocaleString('en-IN')}` : 'Nil'}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onSelectProperty && onSelectProperty(prop)}
                          >
                            Details & Enquire
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {portalPagination && portalPagination.totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '24px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={portalPage <= 1 || isSearchingPortal}
                    onClick={() => setPortalPage(prev => Math.max(1, prev - 1))}
                  >
                    ← Previous
                  </button>
                  <span style={{ fontSize: '0.86rem', color: '#475569', fontWeight: 600 }}>
                    Page {portalPagination.page} of {portalPagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={portalPage >= portalPagination.totalPages || isSearchingPortal}
                    onClick={() => setPortalPage(prev => Math.min(portalPagination.totalPages, prev + 1))}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 3: SAVED PROPERTIES
          ========================================================================= */}
      {activeTab === 'saved' && (
        <div>
          {savedError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{savedError}</span>
            </div>
          )}

          {isLoadingSaved ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading your saved bookmarks...</p>
            </div>
          ) : savedProperties.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>⭐</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No Saved Accommodations Yet</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 20px' }}>
                Browse verified campus stays and save your top choices to compare or apply later.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setActiveTab('find')}
              >
                🔍 Browse Accommodations
              </button>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '20px'
            }}>
              {savedProperties.map((prop) => {
                const isDemoListing = /^\[DEMO\]/i.test(prop.title || '');
                return (
                <div key={prop.id} className="property-card" style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  <div className="property-image-wrap" style={{ position: 'relative', height: '180px', background: '#0f172a' }}>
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
                    <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span className="badge badge-teal" style={{ fontSize: '0.72rem', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(4px)' }}>
                        {PROPERTY_TYPE_LABELS[prop.property_type || prop.propertyType] || prop.property_type || prop.propertyType}
                      </span>
                      {isDemoListing && (
                        <span className="badge badge-demo" style={{ fontSize: '0.7rem', background: 'rgba(217, 119, 6, 0.92)', color: '#ffffff', borderColor: '#b45309' }}>
                          Sample Demo
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
                      {prop.title}
                    </h4>
                    <p style={{ margin: '0 0 12px 0', fontSize: '0.82rem', color: '#64748b' }}>
                      📍 {prop.address}, {prop.city}
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                      <div>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0d9488' }}>
                          ₹{(prop.monthly_rent || prop.rentMonthly || prop.monthlyRent)?.toLocaleString('en-IN')}
                        </span>
                        <span style={{ fontSize: '0.78rem', color: '#64748b' }}>/mo</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                          onClick={() => handleRemoveBookmark(prop)}
                          disabled={removingId === prop.id}
                        >
                          {removingId === prop.id ? 'Removing...' : 'Remove'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onSelectProperty && onSelectProperty(prop)}
                        >
                          View
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 4: MY ENQUIRIES
          ========================================================================= */}
      {activeTab === 'enquiries' && (
        <div>
          {/* Status Filter Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            {['all', 'pending', 'responded', 'accepted', 'rejected', 'closed'].map((st) => (
              <button
                key={st}
                type="button"
                className={`saas-filter-pill ${enquiryStatusFilter === st ? 'active' : ''}`}
                onClick={() => {
                  setEnquiryStatusFilter(st);
                  loadStudentEnquiries(st);
                }}
              >
                {st === 'all' ? 'All Enquiries' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>

          {enquiriesError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{enquiriesError}</span>
            </div>
          )}

          {isLoadingEnquiries ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading enquiries...</p>
            </div>
          ) : enquiries.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>💬</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No enquiries found</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 20px' }}>
                {enquiryStatusFilter === 'all'
                  ? 'You haven\'t sent any property enquiries yet. Search verified stays and contact room owners directly.'
                  : `No enquiries with status "${enquiryStatusFilter}".`}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setActiveTab('find')}
              >
                🔍 Explore Stays & Enquire
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {enquiries.map((enq) => (
                <div key={enq.id} className="saas-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span className={`badge ${enq.status === 'responded' ? 'badge-green' : enq.status === 'pending' ? 'badge-amber' : 'badge-neutral'}`}>
                          {enq.status?.toUpperCase()}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          Sent on {formatDate(enq.created_at)}
                        </span>
                      </div>
                      <h4 style={{ margin: '4px 0', fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                        {enq.property_title || 'Accommodation Inquiry'}
                      </h4>
                      {enq.property_address && (
                        <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                          📍 {enq.property_address}, {enq.property_city}
                        </p>
                      )}
                    </div>

                    {enq.monthly_rent && (
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0d9488' }}>
                          ₹{enq.monthly_rent?.toLocaleString('en-IN')}
                        </span>
                        <span style={{ fontSize: '0.78rem', color: '#64748b' }}>/month</span>
                      </div>
                    )}
                  </div>

                  <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '12px' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Your Message to Host:
                    </div>
                    <p style={{ margin: 0, color: '#1e293b', fontSize: '0.9rem', lineHeight: 1.5 }}>
                      {enq.message}
                    </p>
                    {enq.preferred_move_in_date && (
                      <div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#0d9488', fontWeight: 600 }}>
                        📅 Preferred Move-in Date: {formatDate(enq.preferred_move_in_date)}
                      </div>
                    )}
                  </div>

                  {enq.owner_response ? (
                    <div style={{ background: 'rgba(13, 148, 136, 0.06)', padding: '14px', borderRadius: '8px', border: '1px solid rgba(13, 148, 136, 0.25)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0d9488', textTransform: 'uppercase' }}>
                          💬 Host Response:
                        </span>
                        {enq.responded_at && (
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            {formatDate(enq.responded_at)}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: 0, color: '#0f172a', fontSize: '0.9rem', lineHeight: 1.5 }}>
                        {enq.owner_response}
                      </p>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8', fontStyle: 'italic' }}>
                      ⏳ Waiting for owner response. You will see host replies directly in this thread.
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 5: MY REVIEWS
          ========================================================================= */}
      {activeTab === 'reviews' && (
        <div>
          {userReviewsError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{userReviewsError}</span>
            </div>
          )}

          {isLoadingUserReviews ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading your submitted reviews...</p>
            </div>
          ) : userReviews.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>⭐</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No reviews posted yet</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 20px' }}>
                You can rate and write genuine reviews for accommodations from the property details modal.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setActiveTab('find')}
              >
                🔍 Explore Accommodations
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {userReviews.map((rev) => (
                <div key={rev.id} className="saas-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '8px' }}>
                    <div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                        {rev.property_title || 'Accommodation Review'}
                      </h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: '#f59e0b', fontSize: '1rem', letterSpacing: '2px' }}>
                          {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {formatDate(rev.created_at)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleStartEditReview(rev)}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                        onClick={() => handleDeleteReview(rev.id)}
                        disabled={deletingReviewId === rev.id}
                      >
                        {deletingReviewId === rev.id ? 'Deleting...' : '🗑️ Delete'}
                      </button>
                    </div>
                  </div>

                  <p style={{ margin: '8px 0 0 0', color: '#334155', fontSize: '0.92rem', lineHeight: 1.6 }}>
                    "{rev.comment}"
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Edit Review Modal */}
          {editingReview && (
            <div className="modal-backdrop" onClick={() => setEditingReview(null)}>
              <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
                    Edit Review
                  </h3>
                  <button
                    type="button"
                    className="modal-close-btn"
                    onClick={() => setEditingReview(null)}
                  >
                    ✕
                  </button>
                </div>

                {editReviewError && (
                  <div className="auth-alert-error" style={{ marginBottom: '12px' }}>
                    <span>⚠️</span>
                    <span>{editReviewError}</span>
                  </div>
                )}

                <form onSubmit={handleSaveEditedReview}>
                  <div className="form-group" style={{ marginBottom: '14px' }}>
                    <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                      Star Rating (1 - 5)
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className="btn-icon"
                          onClick={() => setEditRating(star)}
                          style={{
                            fontSize: '1.5rem',
                            color: star <= editRating ? '#f59e0b' : '#cbd5e1',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer'
                          }}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: '16px' }}>
                    <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                      Review Comment
                    </label>
                    <textarea
                      className="form-control"
                      rows="4"
                      value={editComment}
                      onChange={(e) => setEditComment(e.target.value)}
                      placeholder="Write your honest experience with this accommodation..."
                    />
                    <div style={{ fontSize: '0.75rem', color: '#64748b', textAlign: 'right', marginTop: '4px' }}>
                      {editComment.length} / 2000 characters
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEditingReview(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={isSavingReview}
                    >
                      {isSavingReview ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 6: REPORTS & GRIEVANCES (Stage 13)
          ========================================================================= */}
      {activeTab === 'reports' && (
        <div>
          {/* Status Filter Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            {['all', 'pending', 'investigating', 'resolved', 'dismissed'].map((st) => (
              <button
                key={st}
                type="button"
                className={`saas-filter-pill ${reportStatusFilter === st ? 'active' : ''}`}
                onClick={() => {
                  setReportStatusFilter(st);
                  loadStudentReports(st);
                }}
              >
                {st === 'all' ? 'All Grievances' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>

          {reportsError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{reportsError}</span>
            </div>
          )}

          {isLoadingReports ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading your filed grievances...</p>
            </div>
          ) : userReports.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>🚩</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No grievances submitted</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 20px' }}>
                If you encounter misleading listings, safety concerns, pricing scams, or landlord harassment, submit a report here for administrative resolution.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowDashboardReportModal(true)}
              >
                🚩 Submit Grievance / Report
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {userReports.map((rep) => {
                const statusMeta = REPORT_STATUS_BADGES[rep.status] || { label: rep.status, className: 'badge badge-neutral' };
                return (
                  <div key={rep.id} className="saas-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '10px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span className={statusMeta.className}>
                            {statusMeta.label}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                            Report #{rep.id} • Filed on {formatDate(rep.created_at)}
                          </span>
                        </div>
                        <h4 style={{ margin: '4px 0', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                          Category: {REPORT_REASON_LABELS[rep.reason] || rep.reason}
                        </h4>
                        {rep.property_title && (
                          <p style={{ margin: 0, fontSize: '0.82rem', color: '#0d9488', fontWeight: 600 }}>
                            Regarding: {rep.property_title} ({rep.property_city})
                          </p>
                        )}
                      </div>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '12px' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
                        Report Description:
                      </div>
                      <p style={{ margin: 0, color: '#1e293b', fontSize: '0.9rem', lineHeight: 1.5 }}>
                        {rep.description}
                      </p>
                    </div>

                    {rep.resolution_notes ? (
                      <div style={{ background: 'rgba(59, 130, 246, 0.06)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase' }}>
                            🛡️ Administrator Resolution Note:
                          </span>
                          {rep.resolved_at && (
                            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {formatDate(rep.resolved_at)}
                            </span>
                          )}
                        </div>
                        <p style={{ margin: 0, color: '#0f172a', fontSize: '0.9rem', lineHeight: 1.5 }}>
                          {rep.resolution_notes}
                        </p>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.82rem', color: '#94a3b8', fontStyle: 'italic' }}>
                        ⏳ The platform grievance committee is reviewing this case. Status updates and notes will appear here.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* General Report Grievance Modal */}
          {showDashboardReportModal && (
            <ReportModal
              property={null}
              onClose={() => setShowDashboardReportModal(false)}
              onReportSubmitted={() => {
                setShowDashboardReportModal(false);
                loadStudentReports();
                setActionSuccessMsg('Your report has been submitted to platform administrators for investigation.');
                setTimeout(() => setActionSuccessMsg(null), 4000);
              }}
            />
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 7: MY PROFILE
          ========================================================================= */}
      {activeTab === 'profile' && (
        <div style={{ maxWidth: '720px' }}>
          <div className="saas-card">
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              Student & Faculty Profile Information
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0 0 20px 0' }}>
              Keep your contact details and campus affiliation accurate so verified hosts can validate your stay requests.
            </p>

            {profileMessage.text && (
              <div className={profileMessage.type === 'success' ? 'auth-alert-success' : 'auth-alert-error'} style={{ marginBottom: '16px' }}>
                <span>{profileMessage.type === 'success' ? '✓' : '⚠️'}</span>
                <span>{profileMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleUpdateProfile}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Email Address (Immutable)
                  </label>
                  <input
                    type="email"
                    className="form-control"
                    value={user?.email || ''}
                    disabled
                    style={{ background: '#f1f5f9', color: '#64748b', cursor: 'not-allowed' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    className="form-control"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                  College / University Name
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={profileCollege}
                  onChange={(e) => setProfileCollege(e.target.value)}
                  placeholder="e.g. Government Engineering College, Pune"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Department / Major
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={profileDept}
                    onChange={(e) => setProfileDept(e.target.value)}
                    placeholder="e.g. Computer Science & Engineering"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Academic Year / Role
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={profileYear}
                    onChange={(e) => setProfileYear(e.target.value)}
                    placeholder="e.g. 3rd Year / Assistant Professor"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isUpdatingProfile}
                >
                  {isUpdatingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
