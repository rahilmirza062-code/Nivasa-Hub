import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchOwnerProperties,
  updatePropertyStatus,
  deleteProperty,
  fetchOwnerEnquiries,
  respondToEnquiry,
  updateEnquiryStatus as apiUpdateEnquiryStatus,
  fetchOwnerReviews,
  getImageUrl
} from '../services/api';
import WorkspaceLayout from '../components/workspace/WorkspaceLayout';
import PropertyFormModal from '../components/PropertyFormModal';
import ManagePhotosModal from '../components/ManagePhotosModal';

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

const STATUS_BADGE_MAP = {
  approved: { label: '✓ Approved & Live', className: 'badge badge-green' },
  pending: { label: '⏳ Pending Review', className: 'badge badge-amber' },
  rejected: { label: '✕ Rejected', className: 'badge badge-red' },
  unavailable: { label: '⏸ Unavailable', className: 'badge badge-neutral' }
};

export default function OwnerDashboard({ onNavigate, onSelectProperty }) {
  const { user, updateProfile } = useAuth();

  // Active workspace tab: 'overview' | 'properties' | 'add-property' | 'photos' | 'enquiries' | 'reviews' | 'profile'
  const [activeTab, setActiveTab] = useState('overview');

  // Shared banner messages
  const [actionSuccessMessage, setActionSuccessMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  // -------------------------------------------------------------
  // Listings State
  // -------------------------------------------------------------
  const [properties, setProperties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [propertyFilter, setPropertyFilter] = useState('all');
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [propertyToEdit, setPropertyToEdit] = useState(null);
  const [propertyForPhotos, setPropertyForPhotos] = useState(null);
  const [propertyToDelete, setPropertyToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // -------------------------------------------------------------
  // Enquiries State
  // -------------------------------------------------------------
  const [enquiries, setEnquiries] = useState([]);
  const [isLoadingEnquiries, setIsLoadingEnquiries] = useState(false);
  const [enquiryError, setEnquiryError] = useState(null);
  const [enquirySuccessMsg, setEnquirySuccessMsg] = useState(null);
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('all');
  const [enquiryPropertyFilter, setEnquiryPropertyFilter] = useState('all');
  const [replyInputs, setReplyInputs] = useState({});
  const [respondingId, setRespondingId] = useState(null);
  const [updatingEnquiryStatusId, setUpdatingEnquiryStatusId] = useState(null);

  // -------------------------------------------------------------
  // Reviews State
  // -------------------------------------------------------------
  const [ownerReviews, setOwnerReviews] = useState([]);
  const [ownerReviewStats, setOwnerReviewStats] = useState({ totalReviews: 0, averageRating: null, propertiesWithReviews: 0 });
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState(null);
  const [reviewPropertyFilter, setReviewPropertyFilter] = useState('all');

  // -------------------------------------------------------------
  // Profile State
  // -------------------------------------------------------------
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName || '');
      setProfilePhone(user.phone || '');
      if (user.profile) {
        setBusinessName(user.profile.businessName || '');
        setAlternatePhone(user.profile.alternatePhone || '');
      }
    }
  }, [user]);

  // Load listings from MySQL backend
  const loadOwnerListings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetchOwnerProperties();
      const list = Array.isArray(res.data?.properties)
        ? res.data.properties
        : (Array.isArray(res.data) ? res.data : null);
      if (res.success && list !== null) {
        setProperties(list);
      } else {
        setErrorMessage(res.message || 'Failed to load your accommodation listings.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to connect to the backend server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load enquiries from MySQL backend
  const loadOwnerEnquiries = useCallback(async () => {
    setIsLoadingEnquiries(true);
    setEnquiryError(null);
    try {
      const params = {};
      if (enquiryStatusFilter !== 'all') params.status = enquiryStatusFilter;
      if (enquiryPropertyFilter !== 'all') params.propertyId = enquiryPropertyFilter;

      const res = await fetchOwnerEnquiries(params);
      if (res.success && Array.isArray(res.data)) {
        setEnquiries(res.data);
      } else {
        setEnquiryError(res.message || 'Failed to load property enquiries.');
      }
    } catch (err) {
      setEnquiryError(err.message || 'Unable to connect to enquiries service.');
    } finally {
      setIsLoadingEnquiries(false);
    }
  }, [enquiryStatusFilter, enquiryPropertyFilter]);

  // Load reviews from MySQL backend
  const loadOwnerReviews = useCallback(async (propId = reviewPropertyFilter) => {
    setIsLoadingReviews(true);
    setReviewsError(null);
    try {
      const params = { limit: 50 };
      if (propId && propId !== 'all') {
        params.propertyId = propId;
      }
      const res = await fetchOwnerReviews(params);
      if (res.success && Array.isArray(res.data)) {
        setOwnerReviews(res.data);
        if (res.stats) {
          setOwnerReviewStats(res.stats);
        }
      } else {
        setReviewsError(res.message || 'Failed to load property reviews.');
      }
    } catch (err) {
      setReviewsError(err.message || 'Unable to connect to reviews service.');
    } finally {
      setIsLoadingReviews(false);
    }
  }, [reviewPropertyFilter]);

  useEffect(() => {
    loadOwnerListings();
    loadOwnerEnquiries();
    loadOwnerReviews();
  }, [loadOwnerListings, loadOwnerEnquiries, loadOwnerReviews]);

  // Handle Send Host Response
  const handleSendResponse = async (enquiryId) => {
    const text = (replyInputs[enquiryId] || '').trim();
    if (text.length < 2) {
      setEnquiryError('Response message must be at least 2 characters long.');
      return;
    }

    setRespondingId(enquiryId);
    setEnquiryError(null);
    setEnquirySuccessMsg(null);
    try {
      const res = await respondToEnquiry(enquiryId, text);
      if (res.success) {
        setEnquirySuccessMsg('Response delivered successfully to student.');
        setReplyInputs(prev => ({ ...prev, [enquiryId]: '' }));
        loadOwnerEnquiries();
        setTimeout(() => setEnquirySuccessMsg(null), 3500);
      } else {
        setEnquiryError(res.message || 'Failed to submit response.');
      }
    } catch (err) {
      setEnquiryError(err.message || 'Network error sending response.');
    } finally {
      setRespondingId(null);
    }
  };

  // Handle Update Enquiry Status
  const handleUpdateEnquiryStatus = async (enquiryId, nextStatus) => {
    setUpdatingEnquiryStatusId(enquiryId);
    setEnquiryError(null);
    setEnquirySuccessMsg(null);
    try {
      const res = await apiUpdateEnquiryStatus(enquiryId, nextStatus);
      if (res.success) {
        setEnquirySuccessMsg(`Enquiry marked as "${nextStatus}".`);
        loadOwnerEnquiries();
        setTimeout(() => setEnquirySuccessMsg(null), 3500);
      } else {
        setEnquiryError(res.message || 'Failed to update enquiry status.');
      }
    } catch (err) {
      setEnquiryError(err.message || 'Network error updating status.');
    } finally {
      setUpdatingEnquiryStatusId(null);
    }
  };

  // Toggle property active status
  const handleToggleStatus = async (prop) => {
    if (updatingStatusId) return;
    const nextStatus = prop.status === 'unavailable' ? 'pending' : 'unavailable';
    const actionLabel = nextStatus === 'unavailable' ? 'marked as unavailable' : 'submitted for re-review';

    setUpdatingStatusId(prop.id);
    setActionSuccessMessage(null);
    setErrorMessage(null);
    try {
      const res = await updatePropertyStatus(prop.id, nextStatus);
      if (res.success) {
        setActionSuccessMessage(`Listing status ${actionLabel}.`);
        loadOwnerListings();
        setTimeout(() => setActionSuccessMessage(null), 4000);
      } else {
        setErrorMessage(res.message || 'Failed to update property status.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Error communicating with server.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // Delete property
  const handleConfirmDelete = async () => {
    if (!propertyToDelete || isDeleting) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const res = await deleteProperty(propertyToDelete.id);
      if (res.success) {
        setActionSuccessMessage(`Property "${propertyToDelete.title}" deleted.`);
        setPropertyToDelete(null);
        loadOwnerListings();
        setTimeout(() => setActionSuccessMessage(null), 4000);
      } else {
        setErrorMessage(res.message || 'Failed to delete listing.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Error communicating with server.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Profile update handler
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
        business_name: businessName.trim() || null,
        alternate_phone: alternatePhone.trim() || null
      };
      const res = await updateProfile(payload);
      if (res.success) {
        setProfileMessage({ text: 'Host profile updated successfully!', type: 'success' });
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

  const pendingEnquiriesCount = enquiries.filter(e => e.status === 'pending').length;
  const approvedListingsCount = properties.filter(p => p.status === 'approved').length;
  const pendingListingsCount = properties.filter(p => p.status === 'pending').length;
  const rejectedListingsCount = properties.filter(p => p.status === 'rejected').length;
  const unavailableListingsCount = properties.filter(p => p.status === 'unavailable').length;

  const filteredProperties = properties.filter(p => {
    const matchesStatus = propertyFilter === 'all' || p.status === propertyFilter;
    if (!matchesStatus) return false;
    const q = ownerSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return [p.title, p.address, p.city, p.state, p.collegeName]
      .filter(Boolean)
      .some(val => String(val).toLowerCase().includes(q));
  });

  // Sidebar navigation configuration
  const navItems = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'properties', label: 'My Properties', icon: '🏠', badge: properties.length, badgeVariant: 'teal' },
    { id: 'add-property', label: 'Add New Property', icon: '➕' },
    { id: 'photos', label: 'Manage Photos', icon: '📷' },
    { id: 'enquiries', label: 'Enquiries Inbox', icon: '💬', badge: pendingEnquiriesCount, badgeVariant: 'amber' },
    { id: 'reviews', label: 'Property Reviews', icon: '⭐', badge: ownerReviews.length },
    { id: 'profile', label: 'Host Profile', icon: '👤' }
  ];

  const getPageTitle = () => {
    switch (activeTab) {
      case 'overview': return 'Host Workspace Overview';
      case 'properties': return 'My Accommodation Listings';
      case 'add-property': return 'List a New Space';
      case 'photos': return 'Accommodation Photo Gallery';
      case 'enquiries': return 'Student Enquiries & Messages';
      case 'reviews': return 'Student Reviews & Ratings';
      case 'profile': return 'Room Owner Profile';
      default: return 'Workspace';
    }
  };

  const getPageSubtitle = () => {
    switch (activeTab) {
      case 'overview': return `Welcome back, ${user?.fullName || 'Host'}. Manage your student accommodation business.`;
      case 'properties': return 'Review live status, edit details, and control room availability.';
      case 'add-property': return 'Create a verified listing with rent, amenities, and campus proximity.';
      case 'photos': return 'Upload high-resolution photos to attract more student tenants.';
      case 'enquiries': return 'Review incoming student booking requests and reply directly.';
      case 'reviews': return 'Student feedback and community ratings for your accommodations.';
      case 'profile': return 'Update your business name, contact phone numbers, and host info.';
      default: return '';
    }
  };

  return (
    <WorkspaceLayout
      roleTitle="Room Owner Portal"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(tab) => {
        if (tab === 'add-property') {
          setPropertyToEdit(null);
          setIsFormModalOpen(true);
        } else {
          setActiveTab(tab);
        }
      }}
      pageTitle={getPageTitle()}
      pageSubtitle={getPageSubtitle()}
      onNavigate={onNavigate}
      actions={
        activeTab === 'properties' ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setPropertyToEdit(null);
              setIsFormModalOpen(true);
            }}
          >
            ➕ Add New Property
          </button>
        ) : activeTab === 'enquiries' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadOwnerEnquiries()}
            disabled={isLoadingEnquiries}
          >
            🔄 Refresh
          </button>
        ) : null
      }
    >
      {/* Notifications */}
      {actionSuccessMessage && (
        <div className="auth-alert-success" role="status" style={{ marginBottom: '20px' }}>
          <span>✓</span>
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="auth-alert-error" role="alert" style={{ marginBottom: '20px' }}>
          <span>⚠️</span>
          <span>{errorMessage}</span>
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
                  <span className="badge badge-teal">🏠 Room Owner & Host</span>
                  <span className="badge badge-green">Verified Landlord</span>
                </div>
                <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '0 0 6px 0' }}>
                  Welcome, {user?.fullName || 'Host'}!
                </h2>
                <p style={{ color: '#475569', fontSize: '0.92rem', margin: 0 }}>
                  🏢 <strong>Host Entity:</strong> {user?.profile?.businessName || user?.fullName || 'Individual Host'}
                  {user?.phone ? ` • Contact: ${user.phone}` : ''}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setPropertyToEdit(null);
                    setIsFormModalOpen(true);
                  }}
                >
                  ➕ Add New Property
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('enquiries')}
                >
                  💬 View Enquiries
                </button>
              </div>
            </div>
          </div>

          {/* SaaS KPI Stats Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px',
            marginBottom: '28px'
          }}>
            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('properties')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Total Listings</span>
                <span style={{ fontSize: '1.25rem' }}>🏠</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#0f172a' }}>
                {isLoading ? '...' : properties.length}
              </div>
              <div className="saas-stat-sub">Managed accommodations</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => { setPropertyFilter('approved'); setActiveTab('properties'); }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Live & Approved</span>
                <span style={{ fontSize: '1.25rem' }}>✓</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#10b981' }}>
                {isLoading ? '...' : approvedListingsCount}
              </div>
              <div className="saas-stat-sub">Visible to students</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => { setPropertyFilter('pending'); setActiveTab('properties'); }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Pending Review</span>
                <span style={{ fontSize: '1.25rem' }}>⏳</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#f59e0b' }}>
                {isLoading ? '...' : pendingListingsCount}
              </div>
              <div className="saas-stat-sub">Awaiting admin approval</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => { setPropertyFilter('rejected'); setActiveTab('properties'); }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Rejected</span>
                <span style={{ fontSize: '1.25rem' }}>✕</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#dc2626' }}>
                {isLoading ? '...' : rejectedListingsCount}
              </div>
              <div className="saas-stat-sub">Requires revision</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => { setPropertyFilter('unavailable'); setActiveTab('properties'); }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Unavailable</span>
                <span style={{ fontSize: '1.25rem' }}>⏸</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#64748b' }}>
                {isLoading ? '...' : unavailableListingsCount}
              </div>
              <div className="saas-stat-sub">Paused by host</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('enquiries')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Pending Enquiries</span>
                <span style={{ fontSize: '1.25rem' }}>💬</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#2563eb' }}>
                {isLoadingEnquiries ? '...' : pendingEnquiriesCount}
              </div>
              <div className="saas-stat-sub">Awaiting your response</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => setActiveTab('reviews')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Avg Rating</span>
                <span style={{ fontSize: '1.25rem' }}>⭐</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#d97706' }}>
                {ownerReviewStats.averageRating ? `${ownerReviewStats.averageRating} ★` : 'N/A'}
              </div>
              <div className="saas-stat-sub">{ownerReviews.length} student reviews</div>
            </div>
          </div>

          {/* Quick Previews Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
            {/* Recent Enquiries */}
            <div className="saas-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  💬 Urgent Enquiries Awaiting Reply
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
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>No enquiries received yet.</p>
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
                          {enq.student_name || 'Student'} • {enq.property_title || 'Listing'}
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

            {/* Properties Summary */}
            <div className="saas-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  🏠 Your Accommodation Spaces
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('properties')}
                  style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                >
                  Manage ({properties.length})
                </button>
              </div>

              {isLoading ? (
                <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Loading properties...</p>
              ) : properties.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '1.4rem' }}>🏠</p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>No properties listed yet.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {properties.slice(0, 3).map((prop) => (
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
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                          {prop.title}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          ₹{(prop.monthly_rent || prop.rentMonthly || prop.monthlyRent)?.toLocaleString('en-IN')}/mo • {prop.city}
                        </div>
                      </div>
                      <span className={STATUS_BADGE_MAP[prop.status]?.className || 'badge badge-neutral'}>
                        {prop.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODULE 2: MY PROPERTIES
          ========================================================================= */}
      {activeTab === 'properties' && (
        <div>
          {/* Moderation Transparency Banner */}
          <div style={{
            padding: '12px 16px',
            marginBottom: '16px',
            borderRadius: '10px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            fontSize: '0.86rem',
            lineHeight: 1.5
          }}>
            <strong>Moderation Status:</strong> Newly submitted or edited listings stay <strong>Pending Review</strong> until verified by an Admin and are not publicly searchable until approved.
          </div>

          {/* Search & Status Filter Bar */}
          <div className="saas-card" style={{ marginBottom: '20px', padding: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: '12px' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search my listings by title, address, city, or college..."
                value={ownerSearchQuery}
                onChange={(e) => setOwnerSearchQuery(e.target.value)}
                style={{ flex: '1 1 280px', maxWidth: '460px' }}
                aria-label="Search owner room listings"
              />
              {ownerSearchQuery && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setOwnerSearchQuery('')}
                >
                  Clear Search
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {['all', 'approved', 'pending', 'rejected', 'unavailable'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`saas-filter-pill ${propertyFilter === st ? 'active' : ''}`}
                  onClick={() => setPropertyFilter(st)}
                >
                  {st === 'all' ? `All (${properties.length})` : `${st.charAt(0).toUpperCase() + st.slice(1)} (${properties.filter(p => p.status === st).length})`}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading your accommodation listings...</p>
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>🏠</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No listings found</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 20px' }}>
                {propertyFilter === 'all'
                  ? 'You have not added any accommodations yet. Create your first listing to start hosting verified students.'
                  : `No listings with status "${propertyFilter}".`}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPropertyToEdit(null);
                  setIsFormModalOpen(true);
                }}
              >
                ➕ Add New Property
              </button>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
              gap: '20px'
            }}>
              {filteredProperties.map((prop) => {
                const statusMeta = STATUS_BADGE_MAP[prop.status] || { label: prop.status, className: 'badge badge-neutral' };
                return (
                  <div key={prop.id} className="saas-card" style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ position: 'relative', height: '180px', background: '#0f172a' }}>
                      <img
                        src={getImageUrl(prop.primary_image || prop.primary_image_url || prop.primaryImageUrl) || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80'}
                        alt={prop.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80';
                        }}
                      />
                      <div style={{ position: 'absolute', top: '10px', left: '10px' }}>
                        <span className={statusMeta.className} style={{ fontSize: '0.75rem' }}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                        <span className="badge badge-teal" style={{ fontSize: '0.72rem', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(4px)' }}>
                          {PROPERTY_TYPE_LABELS[prop.property_type || prop.propertyType] || prop.property_type || prop.propertyType}
                        </span>
                      </div>
                    </div>

                    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                      <h4 style={{ margin: '0 0 6px 0', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                        {prop.title}
                      </h4>
                      <p style={{ margin: '0 0 6px 0', fontSize: '0.82rem', color: '#64748b' }}>
                        📍 {prop.address}, {prop.city}{prop.state ? `, ${prop.state}` : ''}
                      </p>
                      <p style={{ margin: '0 0 10px 0', fontSize: '0.8rem', color: '#475569' }}>
                        🎓 {prop.collegeName || 'Campus: Not specified'} • 👥 {prop.targetTenant === 'student_only' ? 'Students Only' : prop.targetTenant === 'teacher_only' ? 'Teachers Only' : 'Students & Teachers'}
                      </p>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0d9488' }}>
                            ₹{(prop.monthly_rent || prop.rentMonthly || prop.monthlyRent)?.toLocaleString('en-IN')}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>/month</span>
                        </div>
                        <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>
                          Deposit: {Number(prop.depositAmount || 0) > 0 ? `₹${Number(prop.depositAmount).toLocaleString('en-IN')}` : 'Nil'}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                        {onSelectProperty && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ gridColumn: '1 / -1' }}
                            onClick={() => onSelectProperty(prop)}
                          >
                            👁️ View Details & Photos
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setPropertyToEdit(prop);
                            setIsFormModalOpen(true);
                          }}
                        >
                          ✏️ Edit Details
                        </button>

                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setPropertyForPhotos(prop)}
                        >
                          📷 Photos
                        </button>

                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleToggleStatus(prop)}
                          disabled={updatingStatusId === prop.id}
                        >
                          {prop.status === 'unavailable' ? '▶ Make Available' : '⏸ Pause Listing'}
                        </button>

                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                          onClick={() => setPropertyToDelete(prop)}
                        >
                          🗑️ Delete
                        </button>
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
          MODULE 3: ADD NEW PROPERTY (Launchpad)
          ========================================================================= */}
      {activeTab === 'add-property' && (
        <div style={{ maxWidth: '680px' }}>
          <div className="saas-card" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <p style={{ fontSize: '3rem', margin: '0 0 16px 0' }}>🏠</p>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 10px 0', color: '#0f172a' }}>
              List Your Accommodation on Nivasa Hub
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.92rem', lineHeight: 1.6, maxWidth: '480px', margin: '0 auto 24px' }}>
              Connect directly with verified students and faculty members. Post your room details, rental pricing, deposit rules, amenities, and photos with zero broker commissions.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPropertyToEdit(null);
                setIsFormModalOpen(true);
              }}
              style={{ padding: '12px 28px', fontSize: '1rem' }}
            >
              ➕ Open Property Listing Form
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODULE 4: MANAGE PHOTOS
          ========================================================================= */}
      {activeTab === 'photos' && (
        <div>
          <div className="saas-card" style={{ marginBottom: '24px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Select Accommodation to Manage Images
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0 0 16px 0' }}>
              Upload up to 10 high-resolution photos per property (JPEG, PNG, WebP up to 5MB each). Real image signatures are verified for campus safety.
            </p>
            {properties.length === 0 ? (
              <p style={{ color: '#94a3b8', fontStyle: 'italic' }}>Please create a property first before uploading photos.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '14px' }}>
                {properties.map((p) => (
                  <div key={p.id} style={{
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f172a' }}>{p.title}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{p.city} • ₹{(p.monthly_rent || p.rentMonthly || p.monthlyRent)?.toLocaleString('en-IN')}/mo</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setPropertyForPhotos(p)}
                    >
                      📷 Manage
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODULE 5: ENQUIRIES MANAGEMENT
          ========================================================================= */}
      {activeTab === 'enquiries' && (
        <div>
          {/* Status Filter Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            {['all', 'pending', 'responded', 'closed'].map((st) => (
              <button
                key={st}
                type="button"
                className={`saas-filter-pill ${enquiryStatusFilter === st ? 'active' : ''}`}
                onClick={() => {
                  setEnquiryStatusFilter(st);
                  loadOwnerEnquiries();
                }}
              >
                {st === 'all' ? `All (${enquiries.length})` : `${st.charAt(0).toUpperCase() + st.slice(1)} (${enquiries.filter(e => e.status === st).length})`}
              </button>
            ))}
          </div>

          {enquirySuccessMsg && (
            <div className="auth-alert-success" style={{ marginBottom: '16px' }}>
              <span>✓</span>
              <span>{enquirySuccessMsg}</span>
            </div>
          )}

          {enquiryError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{enquiryError}</span>
            </div>
          )}

          {isLoadingEnquiries ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading student enquiries...</p>
            </div>
          ) : enquiries.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>💬</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No enquiries found</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto' }}>
                When verified students send questions or booking applications regarding your rooms, they will appear here.
              </p>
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
                          Received on {formatDate(enq.created_at)}
                        </span>
                      </div>
                      <h4 style={{ margin: '4px 0', fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                        {enq.student_name || 'Prospective Student'}
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                        📧 {enq.student_email || 'Email provided in thread'}
                        {enq.student_phone && ` • 📞 ${enq.student_phone}`}
                      </p>
                      <div style={{ marginTop: '4px', fontSize: '0.82rem', color: '#0d9488', fontWeight: 600 }}>
                        Regarding: {enq.property_title}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      {enq.status !== 'closed' && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleUpdateEnquiryStatus(enq.id, 'closed')}
                          disabled={updatingEnquiryStatusId === enq.id}
                        >
                          Mark as Closed
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '12px' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Student's Message:
                    </div>
                    <p style={{ margin: 0, color: '#1e293b', fontSize: '0.9rem', lineHeight: 1.5 }}>
                      {enq.message}
                    </p>
                    {enq.preferred_move_in_date && (
                      <div style={{ marginTop: '6px', fontSize: '0.8rem', color: '#0d9488', fontWeight: 600 }}>
                        📅 Desired Move-In Date: {formatDate(enq.preferred_move_in_date)}
                      </div>
                    )}
                  </div>

                  {/* Previous Response or Response Form */}
                  {enq.owner_response ? (
                    <div style={{ background: 'rgba(13, 148, 136, 0.06)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(13, 148, 136, 0.25)', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0d9488', textTransform: 'uppercase' }}>
                          ✓ Your Delivered Response:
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
                  ) : null}

                  {/* Reply Input Box */}
                  <div style={{ marginTop: '8px' }}>
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder={enq.owner_response ? "Send an updated reply to the student..." : "Type your direct reply to the student..."}
                      value={replyInputs[enq.id] || ''}
                      onChange={(e) => setReplyInputs(prev => ({ ...prev, [enq.id]: e.target.value }))}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleSendResponse(enq.id)}
                        disabled={respondingId === enq.id}
                      >
                        {respondingId === enq.id ? 'Sending...' : '💬 Send Reply to Student'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 6: PROPERTY REVIEWS
          ========================================================================= */}
      {activeTab === 'reviews' && (
        <div>
          {reviewsError && (
            <div className="auth-alert-error" style={{ marginBottom: '16px' }}>
              <span>⚠️</span>
              <span>{reviewsError}</span>
            </div>
          )}

          {isLoadingReviews ? (
            <div className="saas-card" style={{ padding: '40px', textAlign: 'center' }}>
              <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
              <p style={{ color: '#64748b', margin: 0 }}>Loading student reviews...</p>
            </div>
          ) : ownerReviews.length === 0 ? (
            <div className="saas-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
              <p style={{ fontSize: '2.5rem', margin: '0 0 12px 0' }}>⭐</p>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 8px 0', color: '#0f172a' }}>No reviews received yet</h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto' }}>
                As students visit and stay at your accommodations, their ratings and verified feedback will be displayed here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {ownerReviews.map((rev) => (
                <div key={rev.id} className="saas-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '8px' }}>
                    <div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                        {rev.property_title || 'Accommodation'}
                      </h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: '#f59e0b', fontSize: '1rem', letterSpacing: '2px' }}>
                          {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          By {rev.student_name || 'Verified Scholar'} • {formatDate(rev.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p style={{ margin: '8px 0 0 0', color: '#334155', fontSize: '0.92rem', lineHeight: 1.6 }}>
                    "{rev.comment}"
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MODULE 7: HOST PROFILE
          ========================================================================= */}
      {activeTab === 'profile' && (
        <div style={{ maxWidth: '720px' }}>
          <div className="saas-card">
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              Room Owner & Business Profile
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0 0 20px 0' }}>
              Keep your contact numbers and legal entity information up to date so students can get in touch promptly.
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
                  Full Name / Landlord Representative *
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
                    Primary Phone Number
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Business / PG / Hostel Name
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Shanti Student Residencies"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Alternate Emergency Phone
                  </label>
                  <input
                    type="tel"
                    className="form-control"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="e.g. 9123456789"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isUpdatingProfile}
                >
                  {isUpdatingProfile ? 'Saving Changes...' : 'Save Host Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Property Form Modal (Create or Edit Listing) */}
      <PropertyFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        propertyToEdit={propertyToEdit}
        onSuccess={(savedProp) => {
          setIsFormModalOpen(false);
          setActionSuccessMessage(
            propertyToEdit
              ? `Listing "${savedProp.title}" updated successfully!`
              : `Listing "${savedProp.title}" submitted for verification!`
          );
          loadOwnerListings();
          setActiveTab('properties');
          setTimeout(() => setActionSuccessMessage(null), 4000);
        }}
      />

      {/* Manage Photos Modal (Stage 12 Multi-Image Manager) */}
      {propertyForPhotos && (
        <ManagePhotosModal
          property={propertyForPhotos}
          onClose={() => setPropertyForPhotos(null)}
          onPhotosUpdated={() => {
            loadOwnerListings();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {propertyToDelete && (
        <div className="modal-backdrop" onClick={() => setPropertyToDelete(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <h3 style={{ margin: '0 0 10px 0', fontSize: '1.2rem', fontWeight: 700, color: '#dc2626' }}>
              Confirm Listing Deletion
            </h3>
            <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.5, margin: '0 0 20px 0' }}>
              Are you sure you want to permanently delete <strong>"{propertyToDelete.title}"</strong>? All associated photos and enquiries will be affected.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPropertyToDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ background: '#dc2626', borderColor: '#dc2626' }}
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
