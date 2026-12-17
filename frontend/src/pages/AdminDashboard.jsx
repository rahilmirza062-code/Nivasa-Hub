import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import WorkspaceLayout from '../components/workspace/WorkspaceLayout';
import {
  fetchAdminProperties,
  updateAdminPropertyStatus,
  fetchAdminReviews,
  moderateReview,
  deleteReviewAdmin,
  fetchAdminUsers,
  fetchAdminUserById,
  updateAdminUserStatus,
  fetchAdminEnquiryStats,
  fetchAdminEnquiries,
  fetchAdminReports,
  fetchAdminReportById,
  updateAdminReportStatus,
  getImageUrl
} from '../services/api';

const ROLE_BADGE_LABELS = {
  student: 'Student',
  teacher: 'Faculty / Teacher',
  room_owner: 'Room Owner',
  admin: 'Administrator'
};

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

const REPORT_STATUS_LABELS = {
  pending: 'Pending',
  investigating: 'Investigating',
  resolved: 'Resolved',
  dismissed: 'Dismissed'
};

export default function AdminDashboard({ onNavigate }) {
  const { user, logout } = useAuth();

  // Core state
  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasPrevPage: false,
    hasNextPage: false
  });
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    unavailable: 0
  });

  // Query & Filter states
  const [statusFilter, setStatusFilter] = useState('pending'); // default to pending queue for immediate moderation
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSessionExpired, setIsSessionExpired] = useState(false);
  const [actionSuccessMessage, setActionSuccessMessage] = useState(null);
  const [actionErrorMessage, setActionErrorMessage] = useState(null);

  // Active dashboard section
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'properties' | 'reviews' | 'users' | 'enquiries' | 'reports' | 'verification' | 'settings'

  // Admin Reviews Moderation state (Stage 7)
  const [adminReviews, setAdminReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState({ total: 0, visible: 0, moderated: 0, averageRating: null });
  const [reviewPagination, setReviewPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [reviewStatusFilter, setReviewStatusFilter] = useState('all'); // 'all' | 'visible' | 'moderated'
  const [reviewSearchTerm, setReviewSearchTerm] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [reviewActionLoadingId, setReviewActionLoadingId] = useState(null);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState(null);
  const [reviewErrorMsg, setReviewErrorMsg] = useState(null);

  // Admin User Management state (Stage 8)
  const [adminUsers, setAdminUsers] = useState([]);
  const [userSummary, setUserSummary] = useState({
    totalUsers: 0,
    students: 0,
    teachers: 0,
    roomOwners: 0,
    admins: 0,
    activeAccounts: 0,
    inactiveAccounts: 0
  });
  const [userPagination, setUserPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasPrevPage: false,
    hasNextPage: false
  });
  const [userRoleFilter, setUserRoleFilter] = useState('all'); // 'all' | 'student' | 'teacher' | 'room_owner' | 'admin'
  const [userStatusFilter, setUserStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userCurrentPage, setUserCurrentPage] = useState(1);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [userActionLoadingId, setUserActionLoadingId] = useState(null);
  const [userSuccessMsg, setUserSuccessMsg] = useState(null);
  const [userErrorMsg, setUserErrorMsg] = useState(null);

  // User Details Modal state
  const [viewUser, setViewUser] = useState(null);
  const [isLoadingUserDetails, setIsLoadingUserDetails] = useState(false);

  // User Status Confirmation Modal state
  const [userStatusModal, setUserStatusModal] = useState(null); // { user: targetUser, nextActive: boolean }
  const [isSubmittingUserStatus, setIsSubmittingUserStatus] = useState(false);

  // Search debounce refs
  const userSearchTimeoutRef = useRef(null);

  // Admin Enquiry Monitoring state (Stage 10)
  const [adminEnquiries, setAdminEnquiries] = useState([]);
  const [enquirySummary, setEnquirySummary] = useState({
    total: 0,
    pending: 0,
    responded: 0,
    accepted: 0,
    rejected: 0,
    closed: 0
  });
  const [enquiryPagination, setEnquiryPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasPrevPage: false,
    hasNextPage: false
  });
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('all'); // 'all' | 'pending' | 'responded' | 'accepted' | 'rejected' | 'closed'
  const [enquirySearchQuery, setEnquirySearchQuery] = useState('');
  const [enquiryCurrentPage, setEnquiryCurrentPage] = useState(1);
  const [isLoadingEnquiries, setIsLoadingEnquiries] = useState(false);
  const [enquiriesErrorMsg, setEnquiriesErrorMsg] = useState(null);
  const [viewingEnquiry, setViewingEnquiry] = useState(null);
  const enquirySearchTimeoutRef = useRef(null);

  // Admin Reports & Grievances state (Stage 13)
  const [adminReports, setAdminReports] = useState([]);
  const [reportSummary, setReportSummary] = useState({
    total: 0,
    pending: 0,
    investigating: 0,
    resolved: 0,
    dismissed: 0
  });
  const [reportPagination, setReportPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasPrevPage: false,
    hasNextPage: false
  });
  const [reportStatusFilter, setReportStatusFilter] = useState('all'); // 'all' | 'pending' | 'investigating' | 'resolved' | 'dismissed'
  const [reportReasonFilter, setReportReasonFilter] = useState('all');
  const [reportSearchQuery, setReportSearchQuery] = useState('');
  const [reportCurrentPage, setReportCurrentPage] = useState(1);
  const [isLoadingReports, setIsLoadingReports] = useState(false);
  const [reportsErrorMsg, setReportsErrorMsg] = useState(null);
  const [viewingReport, setViewingReport] = useState(null);
  const [reportResolutionNotes, setReportResolutionNotes] = useState('');
  const [reportStatusUpdateVal, setReportStatusUpdateVal] = useState('pending');
  const [isUpdatingReportStatus, setIsUpdatingReportStatus] = useState(false);
  const [reportActionSuccess, setReportActionSuccess] = useState(null);
  const [reportActionError, setReportActionError] = useState(null);
  const reportSearchTimeoutRef = useRef(null);

  // Review & Details modal state
  const [reviewProperty, setReviewProperty] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'approve' | 'reject', property: obj }
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Search debounce ref
  const searchTimeoutRef = useRef(null);

  // Fetch properties from backend
  const loadProperties = useCallback(async (overrides = {}) => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsSessionExpired(false);

    const activePage = overrides.page !== undefined ? overrides.page : currentPage;
    const activeStatus = overrides.status !== undefined ? overrides.status : statusFilter;
    const activeSearch = overrides.search !== undefined ? overrides.search : searchQuery;

    const params = {
      page: activePage,
      limit: 20,
      status: activeStatus,
      search: activeSearch.trim() || undefined
    };

    try {
      const res = await fetchAdminProperties(params);
      if (res.success && Array.isArray(res.data)) {
        setProperties(res.data);
        if (res.pagination) {
          setPagination(res.pagination);
        }
        if (res.summary) {
          setSummary(res.summary);
        }
      } else {
        if (res.status === 401) {
          setIsSessionExpired(true);
          setErrorMessage('Your session has expired. Please sign in again as administrator.');
        } else if (res.status === 403) {
          setErrorMessage('Access restricted: You do not possess administrator permissions.');
        } else {
          setErrorMessage(res.message || 'Failed to retrieve moderation listings from database.');
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to connect to the backend database service.');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, statusFilter, searchQuery]);

  // Initial load
  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  // Handle status filter tab switch
  const handleFilterChange = (newStatus) => {
    setStatusFilter(newStatus);
    setCurrentPage(1);
    loadProperties({ status: newStatus, page: 1 });
  };

  // Debounced search handler
  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    searchTimeoutRef.current = setTimeout(() => {
      setCurrentPage(1);
      loadProperties({ search: val, page: 1 });
    }, 350);
  };

  // Open review modal
  const handleOpenReview = (prop) => {
    setReviewProperty(prop);
    setActiveImageIndex(0);
  };

  // Close review modal
  const handleCloseReview = () => {
    setReviewProperty(null);
    setActiveImageIndex(0);
  };

  // Load reviews for moderation
  const loadAdminReviews = useCallback(async (overrides = {}) => {
    setIsLoadingReviews(true);
    setReviewErrorMsg(null);

    const activeFilter = overrides.status !== undefined ? overrides.status : reviewStatusFilter;
    const activePg = overrides.page !== undefined ? overrides.page : reviewPage;
    const activeSearch = overrides.search !== undefined ? overrides.search : reviewSearchTerm;

    try {
      const res = await fetchAdminReviews({
        status: activeFilter,
        page: activePg,
        limit: 20,
        search: activeSearch
      });

      if (res.success && Array.isArray(res.data)) {
        setAdminReviews(res.data);
        if (res.summary) setReviewSummary(res.summary);
        if (res.pagination) setReviewPagination(res.pagination);
      } else {
        setReviewErrorMsg(res.message || 'Failed to retrieve reviews.');
      }
    } catch (err) {
      setReviewErrorMsg(err.message || 'Network error retrieving reviews.');
    } finally {
      setIsLoadingReviews(false);
    }
  }, [reviewStatusFilter, reviewPage, reviewSearchTerm]);

  // Moderate review (hide/restore)
  const handleToggleReviewModeration = async (review, hide) => {
    if (reviewActionLoadingId) return;
    setReviewActionLoadingId(review.id);
    setReviewSuccessMsg(null);
    setReviewErrorMsg(null);

    try {
      const res = await moderateReview(review.id, hide);
      if (res.success) {
        setReviewSuccessMsg(
          hide
            ? `Review #${review.id} has been hidden from public accommodation display.`
            : `Review #${review.id} has been restored to public accommodation display.`
        );
        loadAdminReviews();
        setTimeout(() => setReviewSuccessMsg(null), 4000);
      } else {
        setReviewErrorMsg(res.message || 'Failed to update review moderation status.');
      }
    } catch (err) {
      setReviewErrorMsg(err.message || 'Error updating review moderation.');
    } finally {
      setReviewActionLoadingId(null);
    }
  };

  // Permanently delete review (admin)
  const handleDeleteReviewAdmin = async (review) => {
    if (reviewActionLoadingId) return;
    const confirmDelete = window.confirm(
      `Are you sure you want to permanently delete Review #${review.id} by ${review.reviewerName} on "${review.propertyTitle}"?`
    );
    if (!confirmDelete) return;

    setReviewActionLoadingId(review.id);
    setReviewSuccessMsg(null);
    setReviewErrorMsg(null);

    try {
      const res = await deleteReviewAdmin(review.id);
      if (res.success) {
        setReviewSuccessMsg(`Review #${review.id} permanently deleted.`);
        loadAdminReviews();
        setTimeout(() => setReviewSuccessMsg(null), 4000);
      } else {
        setReviewErrorMsg(res.message || 'Failed to delete review.');
      }
    } catch (err) {
      setReviewErrorMsg(err.message || 'Error deleting review.');
    } finally {
      setReviewActionLoadingId(null);
    }
  };

  // =========================================================================
  // User Management Handlers (Stage 8)
  // =========================================================================

  // Fetch users from backend
  const loadAdminUsers = useCallback(async (overrides = {}) => {
    setIsLoadingUsers(true);
    setUserErrorMsg(null);

    const activePage = overrides.page !== undefined ? overrides.page : userCurrentPage;
    const activeRole = overrides.role !== undefined ? overrides.role : userRoleFilter;
    const activeStatus = overrides.status !== undefined ? overrides.status : userStatusFilter;
    const activeSearch = overrides.search !== undefined ? overrides.search : userSearchQuery;

    const params = {
      page: activePage,
      limit: 20,
      role: activeRole,
      status: activeStatus,
      search: activeSearch.trim() || undefined
    };

    try {
      const res = await fetchAdminUsers(params);
      if (res.success && Array.isArray(res.data)) {
        setAdminUsers(res.data);
        if (res.pagination) {
          setUserPagination(res.pagination);
        }
        if (res.summary) {
          setUserSummary(res.summary);
        }
      } else {
        if (res.status === 401) {
          setIsSessionExpired(true);
          setUserErrorMsg('Your session has expired. Please sign in again as administrator.');
        } else if (res.status === 403) {
          setUserErrorMsg('Access restricted: You do not possess administrator permissions.');
        } else {
          setUserErrorMsg(res.message || 'Failed to retrieve users from database.');
        }
      }
    } catch (err) {
      setUserErrorMsg(err.message || 'Unable to connect to the backend service.');
    } finally {
      setIsLoadingUsers(false);
    }
  }, [userCurrentPage, userRoleFilter, userStatusFilter, userSearchQuery]);

  // Debounced search handler for users
  const handleUserSearchChange = (e) => {
    const val = e.target.value;
    setUserSearchQuery(val);
    if (userSearchTimeoutRef.current) clearTimeout(userSearchTimeoutRef.current);

    userSearchTimeoutRef.current = setTimeout(() => {
      setUserCurrentPage(1);
      loadAdminUsers({ search: val, page: 1 });
    }, 350);
  };

  // Clear all user filters
  const handleClearUserFilters = () => {
    setUserSearchQuery('');
    setUserRoleFilter('all');
    setUserStatusFilter('all');
    setUserCurrentPage(1);
    if (userSearchTimeoutRef.current) clearTimeout(userSearchTimeoutRef.current);
    loadAdminUsers({ search: '', role: 'all', status: 'all', page: 1 });
  };

  // Open User Details modal
  const handleOpenUserDetails = async (targetUser) => {
    setIsLoadingUserDetails(true);
    setViewUser(targetUser);
    try {
      const res = await fetchAdminUserById(targetUser.id);
      if (res.success && res.data) {
        setViewUser(res.data.user || res.data);
      }
    } catch {
      // Retain basic user details already present
    } finally {
      setIsLoadingUserDetails(false);
    }
  };

  const handleCloseUserDetails = () => {
    setViewUser(null);
  };

  // Initiate status change confirmation
  const handleInitiateStatusChange = (targetUser) => {
    // Check if self-deactivation attempt
    if (Number(targetUser.id) === Number(user?.id) && targetUser.isActive) {
      setUserErrorMsg('Action Denied: You cannot deactivate your own administrator account.');
      setTimeout(() => setUserErrorMsg(null), 5000);
      return;
    }
    setUserStatusModal({
      user: targetUser,
      nextActive: !targetUser.isActive
    });
  };

  const handleCloseStatusModal = () => {
    if (isSubmittingUserStatus) return;
    setUserStatusModal(null);
  };

  // Execute status update (Activate / Deactivate)
  const handleExecuteUserStatusChange = async () => {
    if (!userStatusModal || isSubmittingUserStatus) return;

    const { user: targetUser, nextActive } = userStatusModal;
    setIsSubmittingUserStatus(true);
    setUserErrorMsg(null);

    try {
      const res = await updateAdminUserStatus(targetUser.id, nextActive);
      if (res.success) {
        const actionVerb = nextActive ? 'activated' : 'deactivated';
        setUserSuccessMsg(`User ${targetUser.fullName} (${targetUser.email}) has been successfully ${actionVerb}.`);
        setUserStatusModal(null);

        // If viewUser modal is currently open for this user, update its status
        if (viewUser && viewUser.id === targetUser.id) {
          setViewUser(prev => ({
            ...prev,
            isActive: nextActive
          }));
        }

        // Refresh users list
        loadAdminUsers();
        setTimeout(() => setUserSuccessMsg(null), 4500);
      } else {
        setUserErrorMsg(res.message || 'Failed to update user status.');
      }
    } catch (err) {
      setUserErrorMsg(err.message || 'Error updating user status.');
    } finally {
      setIsSubmittingUserStatus(false);
    }
  };

  // Initiate Approve action
  const handleInitiateApprove = (prop) => {
    setConfirmModal({
      type: 'approve',
      property: prop
    });
    setActionErrorMessage(null);
  };

  // Initiate Reject action
  const handleInitiateReject = (prop) => {
    setConfirmModal({
      type: 'reject',
      property: prop
    });
    setRejectionReasonInput('');
    setActionErrorMessage(null);
  };

  // Close confirmation modal
  const handleCloseConfirm = () => {
    if (isSubmittingAction) return;
    setConfirmModal(null);
    setRejectionReasonInput('');
    setActionErrorMessage(null);
  };

  // Confirm and execute status update
  const handleExecuteStatusUpdate = async () => {
    if (!confirmModal || isSubmittingAction) return;

    const { type, property } = confirmModal;
    const newStatus = type === 'approve' ? 'approved' : 'rejected';

    setIsSubmittingAction(true);
    setActionErrorMessage(null);

    try {
      const res = await updateAdminPropertyStatus(
        property.id,
        newStatus,
        type === 'reject' ? rejectionReasonInput : null
      );

      if (res.success) {
        const actionVerb = newStatus === 'approved' ? 'approved and made live' : 'rejected';
        setActionSuccessMessage(`Listing "${property.title}" has been successfully ${actionVerb}.`);
        setConfirmModal(null);
        setRejectionReasonInput('');

        // If review modal was open with this property, update its local status or close it
        if (reviewProperty && reviewProperty.id === property.id) {
          setReviewProperty(prev => ({
            ...prev,
            status: newStatus
          }));
        }

        // Refresh moderation table and summary counts
        loadProperties();

        setTimeout(() => {
          setActionSuccessMessage(null);
        }, 4500);
      } else {
        if (res.status === 401) {
          setIsSessionExpired(true);
          setActionErrorMessage('Your admin session has expired. Please sign in again.');
        } else if (res.status === 403) {
          setActionErrorMessage(res.message || 'Permission denied: Cannot moderate this property.');
        } else {
          setActionErrorMessage(res.message || 'Failed to update property moderation status.');
        }
      }
    } catch (err) {
      setActionErrorMessage(err.message || 'Network error updating property status.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Sign out handler
  const handleLogout = async () => {
    await logout();
    if (onNavigate) onNavigate('landing');
  };

  // Format currency
  const formatINR = (val) => {
    return `₹${Number(val || 0).toLocaleString('en-IN')}`;
  };

  // Format date
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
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

  // Admin Enquiry Monitoring Data Loader (Stage 10)
  const loadAdminEnquiriesData = useCallback(async (overrides = {}) => {
    setIsLoadingEnquiries(true);
    setEnquiriesErrorMsg(null);

    const page = overrides.page !== undefined ? overrides.page : enquiryCurrentPage;
    const status = overrides.status !== undefined ? overrides.status : enquiryStatusFilter;
    const search = overrides.search !== undefined ? overrides.search : enquirySearchQuery;

    try {
      const [statsRes, listRes] = await Promise.all([
        fetchAdminEnquiryStats(),
        fetchAdminEnquiries({ page, limit: 20, status, search })
      ]);

      if (statsRes.success && statsRes.data) {
        setEnquirySummary(statsRes.data);
      }

      if (listRes.success && Array.isArray(listRes.data)) {
        setAdminEnquiries(listRes.data);
        if (listRes.pagination) {
          setEnquiryPagination({
            total: listRes.pagination.total,
            page: listRes.pagination.page,
            limit: listRes.pagination.limit,
            totalPages: listRes.pagination.totalPages,
            hasPrevPage: listRes.pagination.page > 1,
            hasNextPage: listRes.pagination.page < listRes.pagination.totalPages
          });
        }
      } else {
        setEnquiriesErrorMsg(listRes.message || 'Failed to load enquiries for monitoring.');
      }
    } catch (err) {
      setEnquiriesErrorMsg(err.message || 'Network error fetching enquiry telemetry.');
    } finally {
      setIsLoadingEnquiries(false);
    }
  }, [enquiryCurrentPage, enquiryStatusFilter, enquirySearchQuery]);

  const handleEnquirySearchChange = (val) => {
    setEnquirySearchQuery(val);
    if (enquirySearchTimeoutRef.current) {
      clearTimeout(enquirySearchTimeoutRef.current);
    }
    enquirySearchTimeoutRef.current = setTimeout(() => {
      setEnquiryCurrentPage(1);
      loadAdminEnquiriesData({ search: val, page: 1 });
    }, 400);
  };

  const handleEnquiryStatusFilterChange = (newStatus) => {
    setEnquiryStatusFilter(newStatus);
    setEnquiryCurrentPage(1);
    loadAdminEnquiriesData({ status: newStatus, page: 1 });
  };

  // Admin Reports & Grievances Data Loader (Stage 13)
  const loadAdminReportsData = useCallback(async (overrides = {}) => {
    setIsLoadingReports(true);
    setReportsErrorMsg(null);

    const page = overrides.page !== undefined ? overrides.page : reportCurrentPage;
    const status = overrides.status !== undefined ? overrides.status : reportStatusFilter;
    const reason = overrides.reason !== undefined ? overrides.reason : reportReasonFilter;
    const search = overrides.search !== undefined ? overrides.search : reportSearchQuery;

    try {
      const res = await fetchAdminReports({ page, limit: 20, status, reason, search });

      if (res.success && Array.isArray(res.data)) {
        setAdminReports(res.data);
        if (res.summary) {
          setReportSummary(res.summary);
        }
        if (res.pagination) {
          setReportPagination({
            total: res.pagination.total,
            page: res.pagination.page,
            limit: res.pagination.limit,
            totalPages: res.pagination.totalPages,
            hasPrevPage: res.pagination.page > 1,
            hasNextPage: res.pagination.page < res.pagination.totalPages
          });
        }
      } else {
        setReportsErrorMsg(res.message || 'Failed to load reports.');
      }
    } catch (err) {
      setReportsErrorMsg(err.message || 'Network error fetching grievance reports.');
    } finally {
      setIsLoadingReports(false);
    }
  }, [reportCurrentPage, reportStatusFilter, reportReasonFilter, reportSearchQuery]);

  const handleReportSearchChange = (val) => {
    setReportSearchQuery(val);
    if (reportSearchTimeoutRef.current) {
      clearTimeout(reportSearchTimeoutRef.current);
    }
    reportSearchTimeoutRef.current = setTimeout(() => {
      setReportCurrentPage(1);
      loadAdminReportsData({ search: val, page: 1 });
    }, 400);
  };

  const handleReportStatusFilterChange = (newStatus) => {
    setReportStatusFilter(newStatus);
    setReportCurrentPage(1);
    loadAdminReportsData({ status: newStatus, page: 1 });
  };

  const handleReportReasonFilterChange = (newReason) => {
    setReportReasonFilter(newReason);
    setReportCurrentPage(1);
    loadAdminReportsData({ reason: newReason, page: 1 });
  };

  const handleOpenReportModal = (rep) => {
    setViewingReport(rep);
    setReportStatusUpdateVal(rep.status);
    setReportResolutionNotes(rep.resolutionNotes || '');
    setReportActionError(null);
    setReportActionSuccess(null);
  };

  const handleSaveReportStatus = async (e) => {
    if (e) e.preventDefault();
    if (!viewingReport || isUpdatingReportStatus) return;

    setIsUpdatingReportStatus(true);
    setReportActionError(null);
    setReportActionSuccess(null);

    try {
      const res = await updateAdminReportStatus(viewingReport.id, {
        status: reportStatusUpdateVal,
        resolution_notes: reportResolutionNotes.trim()
      });

      if (res.success && res.data) {
        setReportActionSuccess(`Report #${viewingReport.id} status updated to '${reportStatusUpdateVal}'.`);
        setViewingReport(prev => ({
          ...prev,
          ...res.data
        }));
        setAdminReports(prev => prev.map(r => r.id === viewingReport.id ? { ...r, ...res.data } : r));
        loadAdminReportsData();
        setTimeout(() => {
          setViewingReport(null);
          setReportActionSuccess(null);
        }, 1200);
      } else {
        setReportActionError(res.message || 'Failed to update report status.');
      }
    } catch (err) {
      setReportActionError(err.message || 'Network error updating report.');
    } finally {
      setIsUpdatingReportStatus(false);
    }
  };

  // Status Badge Component
  const renderStatusBadge = (st) => {
    switch (st) {
      case 'approved':
        return (
          <span className="badge badge-teal" style={{ background: 'rgba(16, 185, 129, 0.15)', borderColor: '#10b981', color: '#34d399' }}>
            ✓ Approved & Live
          </span>
        );
      case 'pending':
        return (
          <span className="badge badge-demo" style={{ background: 'rgba(245, 158, 11, 0.15)', borderColor: '#f59e0b', color: '#fbbf24' }}>
            ⏳ Pending Review
          </span>
        );
      case 'rejected':
        return (
          <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444', color: '#f87171' }}>
            ✕ Rejected
          </span>
        );
      case 'unavailable':
        return (
          <span className="badge" style={{ background: 'rgba(148, 163, 184, 0.15)', borderColor: '#94a3b8', color: '#cbd5e1' }}>
            ⏸ Unavailable
          </span>
        );
      default:
        return <span className="badge">{st}</span>;
    }
  };

  // Load full platform telemetry on mount for Overview dashboard & badges
  useEffect(() => {
    loadAdminReviews();
    loadAdminUsers();
    loadAdminEnquiriesData();
    loadAdminReportsData();
  }, [loadAdminReviews, loadAdminUsers, loadAdminEnquiriesData, loadAdminReportsData]);

  // Navigation items for the sidebar
  const navItems = [
    { id: 'overview', label: 'Console Overview', icon: '📊' },
    { id: 'properties', label: 'Property Moderation', icon: '🏠', badge: summary.pending, badgeVariant: 'amber' },
    { id: 'users', label: 'User Directory', icon: '👥', badge: userSummary.totalUsers },
    { id: 'enquiries', label: 'Enquiry Monitoring', icon: '💬', badge: enquirySummary.pending, badgeVariant: 'amber' },
    { id: 'reviews', label: 'Reviews Moderation', icon: '⭐', badge: reviewSummary.moderated, badgeVariant: 'amber' },
    { id: 'reports', label: 'Reports & Grievances', icon: '🚩', badge: reportSummary.pending, badgeVariant: 'red' },
    { id: 'verification', label: 'Property Verification', icon: '🛡️', badge: 'Soon', badgeVariant: 'teal' },
    { id: 'settings', label: 'System Settings', icon: '⚙️' }
  ];

  const getPageTitle = () => {
    switch (activeTab) {
      case 'overview': return 'Platform Console Overview';
      case 'properties': return 'Property Moderation Queue';
      case 'users': return 'User Directory & Account Controls';
      case 'enquiries': return 'Student Enquiry Telemetry';
      case 'reviews': return 'Student Reviews & Ratings Moderation';
      case 'reports': return 'Campus Reports & Grievance Desk';
      case 'verification': return 'Physical Verification & Inspection';
      case 'settings': return 'Platform Configuration & Settings';
      default: return 'Administrator Console';
    }
  };

  const getPageSubtitle = () => {
    switch (activeTab) {
      case 'overview': return 'Global campus housing metrics, moderation queues, and operational status.';
      case 'properties': return 'Review incoming student accommodation submissions before public visibility.';
      case 'users': return 'Manage student, teacher, and host accounts across the institution.';
      case 'enquiries': return 'Monitor communication flow, response rates, and student inquiries.';
      case 'reviews': return 'Audit student reviews for authenticity and community guidelines compliance.';
      case 'reports': return 'Investigate student complaints, fraudulent listings, and harassment reports.';
      case 'verification': return 'Stage 15 Preview: On-site physical inspection and campus badge verification.';
      case 'settings': return 'Core platform configuration, database health, and operational parameters.';
      default: return '';
    }
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'properties') loadProperties();
    if (tabId === 'reviews') loadAdminReviews();
    if (tabId === 'users') loadAdminUsers();
    if (tabId === 'enquiries') loadAdminEnquiriesData();
    if (tabId === 'reports') loadAdminReportsData();
  };

  const renderTopActions = () => {
    if (activeTab === 'properties') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => loadProperties()}
          disabled={isLoading}
        >
          🔄 Refresh Queue
        </button>
      );
    }
    if (activeTab === 'users') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => loadAdminUsers()}
          disabled={isLoadingUsers}
        >
          🔄 Refresh Users
        </button>
      );
    }
    if (activeTab === 'enquiries') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => loadAdminEnquiriesData()}
          disabled={isLoadingEnquiries}
        >
          🔄 Refresh Enquiries
        </button>
      );
    }
    if (activeTab === 'reports') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => loadAdminReportsData()}
          disabled={isLoadingReports}
        >
          🔄 Refresh Reports
        </button>
      );
    }
    if (activeTab === 'reviews') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => loadAdminReviews()}
          disabled={isLoadingReviews}
        >
          🔄 Refresh Reviews
        </button>
      );
    }
    return (
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => {
          loadProperties();
          loadAdminReviews();
          loadAdminUsers();
          loadAdminEnquiriesData();
          loadAdminReportsData();
        }}
      >
        🔄 Refresh Console
      </button>
    );
  };

  return (
    <WorkspaceLayout
      roleTitle="Platform Admin Console"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      pageTitle={getPageTitle()}
      pageSubtitle={getPageSubtitle()}
      actions={renderTopActions()}
      onNavigate={onNavigate}
    >
      {/* Global Notifications */}
      {actionSuccessMessage && (
        <div className="auth-alert-success" role="status" style={{ marginBottom: '20px' }}>
          <span>✓</span>
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {actionErrorMessage && (
        <div className="auth-alert-error" role="alert" style={{ marginBottom: '20px' }}>
          <span>⚠️</span>
          <span>{actionErrorMessage}</span>
        </div>
      )}

      {/* =========================================================================
          MODULE 0: CONSOLE OVERVIEW
          ========================================================================= */}
      {activeTab === 'overview' && (
        <div>
          {/* Welcome Banner */}
          <div className="saas-card" style={{
            background: 'linear-gradient(135deg, rgba(30, 58, 138, 0.08) 0%, rgba(248, 250, 252, 0.95) 100%)',
            border: '1px solid rgba(59, 130, 246, 0.25)',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span className="badge badge-teal" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#2563eb', borderColor: '#3b82f6' }}>
                    🛡️ Platform Governance
                  </span>
                  <span className="badge badge-green">Administrator Active</span>
                </div>
                <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '0 0 6px 0' }}>
                  Platform Administration Console
                </h2>
                <p style={{ color: '#475569', fontSize: '0.92rem', margin: 0 }}>
                  Logged in as <strong>{user?.fullName}</strong> ({user?.email}) • Authorized governance authority across Nivasa Hub.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleTabChange('properties')}
                >
                  🏠 Review Properties ({summary.pending})
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleTabChange('reports')}
                >
                  🚩 Investigate Reports ({reportSummary.pending})
                </button>
              </div>
            </div>
          </div>

          {/* Global KPI Stat Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px',
            marginBottom: '28px'
          }}>
            <div
              className="saas-stat-card"
              onClick={() => handleTabChange('users')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Total Users</span>
                <span style={{ fontSize: '1.25rem' }}>👥</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#0f172a' }}>
                {userSummary.totalUsers || '...'}
              </div>
              <div className="saas-stat-sub">
                {userSummary.students || 0} students • {userSummary.roomOwners || 0} hosts
              </div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => handleTabChange('properties')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Accommodations</span>
                <span style={{ fontSize: '1.25rem' }}>🏠</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#0d9488' }}>
                {summary.total || '...'}
              </div>
              <div className="saas-stat-sub">
                {summary.approved || 0} approved • {summary.unavailable || 0} paused
              </div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => handleTabChange('properties')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Pending Approval</span>
                <span style={{ fontSize: '1.25rem' }}>⏳</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#f59e0b' }}>
                {summary.pending || 0}
              </div>
              <div className="saas-stat-sub">Awaiting verification</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => handleTabChange('reports')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Open Grievances</span>
                <span style={{ fontSize: '1.25rem' }}>🚩</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#dc2626' }}>
                {reportSummary.pending || 0}
              </div>
              <div className="saas-stat-sub">Complaints to resolve</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => handleTabChange('enquiries')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Total Enquiries</span>
                <span style={{ fontSize: '1.25rem' }}>💬</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#2563eb' }}>
                {enquirySummary.total || 0}
              </div>
              <div className="saas-stat-sub">Student-host connections</div>
            </div>

            <div
              className="saas-stat-card"
              onClick={() => handleTabChange('reviews')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="saas-stat-label">Reviews Moderated</span>
                <span style={{ fontSize: '1.25rem' }}>⭐</span>
              </div>
              <div className="saas-stat-value" style={{ color: '#d97706' }}>
                {reviewSummary.moderated || 0}
              </div>
              <div className="saas-stat-sub">Hidden from public view</div>
            </div>
          </div>

          {/* Previews Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', marginBottom: '24px' }}>
            {/* Pending Listings Preview */}
            <div className="saas-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  ⏳ Urgent Property Approvals
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleTabChange('properties')}
                  style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                >
                  View Queue ({summary.pending})
                </button>
              </div>

              {properties.filter(p => p.status === 'pending').length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p style={{ margin: '0 0 6px 0', fontSize: '1.4rem' }}>✓</p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>All listings have been reviewed and approved!</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {properties.filter(p => p.status === 'pending').slice(0, 3).map((prop) => (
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
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>{prop.title}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          ₹{(prop.monthlyRent || prop.rentMonthly || prop.monthly_rent)?.toLocaleString('en-IN')}/mo • {prop.city}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                        onClick={() => {
                          handleTabChange('properties');
                          handleOpenReview(prop);
                        }}
                      >
                        Inspect
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Grievance Reports Preview */}
            <div className="saas-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  🚩 Unresolved Grievances
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleTabChange('reports')}
                  style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                >
                  View All ({reportSummary.pending})
                </button>
              </div>

              {adminReports.filter(r => r.status === 'pending').length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px' }}>
                  <p style={{ margin: '0 0 6px 0', fontSize: '1.4rem' }}>🛡️</p>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>No pending grievance complaints reported.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {adminReports.filter(r => r.status === 'pending').slice(0, 3).map((rep) => (
                    <div key={rep.id} style={{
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
                          #{rep.id}: {REPORT_REASON_LABELS[rep.reason] || rep.reason}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          By {rep.reporterName || 'Scholar'} • {formatDate(rep.created_at || rep.createdAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.78rem', padding: '4px 10px', color: '#dc2626', borderColor: '#fca5a5' }}
                        onClick={() => {
                          handleTabChange('reports');
                          handleOpenReportModal(rep);
                        }}
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* System Diagnostics Snapshot */}
          <div className="saas-card">
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: '0 0 14px 0', color: '#0f172a' }}>
              ⚙️ Platform Infrastructure & Health Snapshot
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Database Connection</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#10b981', marginTop: '4px' }}>● MySQL 8 (nivasa_hub_db)</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Port 3306 • UTF-8 Unicode</div>
              </div>

              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>API Gateway</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#10b981', marginTop: '4px' }}>● Express Server Live</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Port 5001 • REST Endpoints Active</div>
              </div>

              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Image Storage Engine</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0d9488', marginTop: '4px' }}>● Local Disk Provider</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Magic byte signature verified</div>
              </div>

              <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Security Isolation</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#2563eb', marginTop: '4px' }}>● RBAC & Rate Limiting</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Dedicated tenant isolation</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODULE 7: PROPERTY VERIFICATION (STAGE 15 PREVIEW)
          ========================================================================= */}
      {activeTab === 'verification' && (
        <div style={{ maxWidth: '800px' }}>
          <div className="saas-card" style={{ padding: '36px', textAlign: 'center' }}>
            <div style={{ display: 'inline-block', padding: '12px 24px', borderRadius: '30px', background: 'rgba(13, 148, 136, 0.1)', color: '#0d9488', fontWeight: 700, fontSize: '0.85rem', marginBottom: '16px' }}>
              🛡️ Stage 15 Feature Preview: In Development
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: '0 0 12px 0' }}>
              On-Site Property Verification & Badge Issuance Engine
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.95rem', lineHeight: 1.6, maxWidth: '580px', margin: '0 auto 28px' }}>
              Stage 15 will introduce an end-to-end physical verification workflow empowering campus field inspectors to audit accommodation safety, sanitation, and proximity before awarding the exclusive "Campus Verified Stay" trust badge.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', textAlign: 'left', marginBottom: '28px' }}>
              <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '1.4rem', marginBottom: '8px' }}>📋</div>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>Standardized Checklist</h4>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  25-point safety inspection covering fire exits, water supply, Wi-Fi speed, and security measures.
                </p>
              </div>

              <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '1.4rem', marginBottom: '8px' }}>📍</div>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>GPS Proximity Audit</h4>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  Precise campus gate distance verification preventing false claims regarding walking distances.
                </p>
              </div>

              <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '1.4rem', marginBottom: '8px' }}>🪪</div>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>Landlord KYC Verification</h4>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  Government identity document upload and cross-verification ensuring accountable hosts.
                </p>
              </div>
            </div>

            <div style={{ padding: '14px', background: 'rgba(245, 158, 11, 0.08)', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.25)', color: '#b45309', fontSize: '0.85rem' }}>
              📌 Note: This feature is scheduled for Stage 15 rollout. Existing properties continue to be moderated through the Property Moderation queue.
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODULE 8: SYSTEM SETTINGS
          ========================================================================= */}
      {activeTab === 'settings' && (
        <div style={{ maxWidth: '820px' }}>
          <div className="saas-card" style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 6px 0', color: '#0f172a' }}>
              Platform Configuration & Governance Parameters
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0 0 20px 0' }}>
              Core operational constraints enforced across all Nivasa Hub modules.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Database Instance</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>nivasa_hub_db</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Strict isolation from edustay_db</div>
              </div>

              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Media Upload Restrictions</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>Max 10 Images / Listing</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>5MB max per image • JPEG, PNG, WebP</div>
              </div>

              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Grievance Resolution SLA</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>48 Hours Standard</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Student safety grievances prioritized</div>
              </div>

              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Authentication Strategy</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>Stateless JWT Token</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Bcrypt password hashing (salt round 10)</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'properties' && (
      <div>

      {/* Summary Metric Cards (Interactive filters) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '18px',
        marginBottom: '32px'
      }}>
        {/* Pending Moderation Card */}
        <div
          className={`admin-stat-card ${statusFilter === 'pending' ? 'active-stat' : ''}`}
          onClick={() => handleFilterChange('pending')}
          title="Click to view pending moderation queue"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Pending Moderation
            </span>
            <span style={{ fontSize: '1.2rem' }}>⏳</span>
          </div>
          <p style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--amber-400)', margin: '10px 0' }}>
            {isLoading && !summary.total ? '...' : summary.pending}
          </p>
          <span style={{ fontSize: '0.78rem', color: 'var(--amber-300)' }}>
            Requires verification before public release
          </span>
        </div>

        {/* Approved Listings Card */}
        <div
          className={`admin-stat-card ${statusFilter === 'approved' ? 'active-stat' : ''}`}
          onClick={() => handleFilterChange('approved')}
          title="Click to view approved listings"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Approved & Live
            </span>
            <span style={{ fontSize: '1.2rem' }}>✓</span>
          </div>
          <p style={{ fontSize: '2.2rem', fontWeight: 800, color: '#34d399', margin: '10px 0' }}>
            {isLoading && !summary.total ? '...' : summary.approved}
          </p>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
            Active and searchable by students
          </span>
        </div>

        {/* Rejected Listings Card */}
        <div
          className={`admin-stat-card ${statusFilter === 'rejected' ? 'active-stat' : ''}`}
          onClick={() => handleFilterChange('rejected')}
          title="Click to view rejected listings"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Rejected Listings
            </span>
            <span style={{ fontSize: '1.2rem' }}>✕</span>
          </div>
          <p style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f87171', margin: '10px 0' }}>
            {isLoading && !summary.total ? '...' : summary.rejected}
          </p>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
            Blocked from public discovery
          </span>
        </div>

        {/* Total Listings Card */}
        <div
          className={`admin-stat-card ${statusFilter === 'all' ? 'active-stat' : ''}`}
          onClick={() => handleFilterChange('all')}
          title="Click to view all accommodations"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Accommodations
            </span>
            <span style={{ fontSize: '1.2rem' }}>🏢</span>
          </div>
          <p style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '10px 0' }}>
            {isLoading && !summary.total ? '...' : summary.total}
          </p>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
            All platform accommodation records
          </span>
        </div>
      </div>

      {/* Global Success / Feedback Banner */}
      {actionSuccessMessage && (
        <div className="auth-alert-success" role="status" style={{ marginBottom: '24px' }}>
          <span>✓</span>
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="auth-alert-error" role="alert" style={{ marginBottom: '24px' }}>
          <span>⚠️</span>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '10px' }}>
            <span>{errorMessage}</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              {isSessionExpired ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onNavigate && onNavigate('login')}
                >
                  Sign In Again
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => loadProperties()}
                >
                  Retry
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filter and Search Controls Toolbar */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-medium)',
        borderRadius: 'var(--radius-lg)',
        padding: '20px 24px',
        marginBottom: '24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        {/* Status Filter Tabs */}
        <div className="admin-filter-tabs">
          <button
            type="button"
            className={`admin-filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => handleFilterChange('all')}
          >
            All Listings
            <span className="admin-filter-badge">{summary.total}</span>
          </button>

          <button
            type="button"
            className={`admin-filter-btn ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => handleFilterChange('pending')}
          >
            ⏳ Pending Review
            <span className="admin-filter-badge" style={{ background: statusFilter === 'pending' ? 'var(--amber-500)' : undefined }}>
              {summary.pending}
            </span>
          </button>

          <button
            type="button"
            className={`admin-filter-btn ${statusFilter === 'approved' ? 'active' : ''}`}
            onClick={() => handleFilterChange('approved')}
          >
            ✓ Approved
            <span className="admin-filter-badge">{summary.approved}</span>
          </button>

          <button
            type="button"
            className={`admin-filter-btn ${statusFilter === 'rejected' ? 'active' : ''}`}
            onClick={() => handleFilterChange('rejected')}
          >
            ✕ Rejected
            <span className="admin-filter-badge">{summary.rejected}</span>
          </button>

          <button
            type="button"
            className={`admin-filter-btn ${statusFilter === 'unavailable' ? 'active' : ''}`}
            onClick={() => handleFilterChange('unavailable')}
          >
            ⏸ Unavailable
            <span className="admin-filter-badge">{summary.unavailable}</span>
          </button>
        </div>

        {/* Search input */}
        <div className="admin-search-box">
          <span className="admin-search-icon">🔍</span>
          <input
            type="text"
            className="admin-search-input"
            placeholder="Search title, city, or owner..."
            value={searchQuery}
            onChange={handleSearchChange}
          />
        </div>
      </div>

      {/* Main Table / Listings Content */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-medium)',
        borderRadius: 'var(--radius-lg)',
        padding: '24px',
        boxShadow: 'var(--shadow-sm)'
      }}>
        {/* Header summary info */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>
              {statusFilter === 'all' && 'All Accommodations'}
              {statusFilter === 'pending' && '⏳ Moderation Queue (Pending Review)'}
              {statusFilter === 'approved' && '✓ Approved Accommodations'}
              {statusFilter === 'rejected' && '✕ Rejected Listings'}
              {statusFilter === 'unavailable' && '⏸ Unavailable Listings'}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '4px' }}>
              Showing {properties.length} of {pagination.total} listings
              {searchQuery ? ` matching "${searchQuery}"` : ''}
            </p>
          </div>

          {pagination.totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const p = currentPage - 1;
                  setCurrentPage(p);
                  loadProperties({ page: p });
                }}
                disabled={!pagination.hasPrevPage || isLoading}
              >
                ← Prev
              </button>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const p = currentPage + 1;
                  setCurrentPage(p);
                  loadProperties({ page: p });
                }}
                disabled={!pagination.hasNextPage || isLoading}
              >
                Next →
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {isLoading && (
          <div style={{ padding: '60px 20px', textAlign: 'center' }}>
            <div className="status-dot online" style={{ width: '18px', height: '18px', margin: '0 auto 16px' }}></div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Loading listings from Nivasa Hub database...
            </p>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && properties.length === 0 && (
          <div style={{
            padding: '50px 24px',
            textAlign: 'center',
            background: 'rgba(255, 255, 255, 0.02)',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border-medium)'
          }}>
            <p style={{ fontSize: '2.8rem', marginBottom: '14px' }}>
              {statusFilter === 'pending' ? '🎉' : '🔍'}
            </p>
            <h4 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>
              {statusFilter === 'pending'
                ? 'Queue is Clear! No Pending Listings'
                : 'No Listings Found'}
            </h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '480px', margin: '0 auto 18px', lineHeight: 1.6 }}>
              {statusFilter === 'pending'
                ? 'All accommodation listings have been reviewed. New landlord submissions will appear here automatically.'
                : 'No properties matched the current status filter and search criteria.'}
            </p>
            {statusFilter !== 'all' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleFilterChange('all')}
              >
                View All Listings
              </button>
            )}
          </div>
        )}

        {/* Property Moderation Table */}
        {!isLoading && properties.length > 0 && (
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Location</th>
                  <th>Rent & Deposit</th>
                  <th>Landlord / Owner</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Moderation Actions</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((prop) => (
                  <tr key={prop.id}>
                    {/* Property Thumbnail & Title */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div style={{
                          width: '64px',
                          height: '52px',
                          borderRadius: 'var(--radius-sm)',
                          overflow: 'hidden',
                          background: 'var(--bg-card-subtle)',
                          position: 'relative',
                          flexShrink: 0
                        }}>
                          {prop.primaryImageUrl ? (
                            <img
                              src={getImageUrl(prop.primaryImageUrl)}
                              alt={prop.title}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=80';
                              }}
                            />
                          ) : (
                            <div style={{
                              width: '100%',
                              height: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.2rem'
                            }}>
                              🏠
                            </div>
                          )}
                          {prop.imagesCount > 0 && (
                            <span style={{
                              position: 'absolute',
                              bottom: '2px',
                              right: '2px',
                              background: 'rgba(0,0,0,0.75)',
                              fontSize: '0.62rem',
                              padding: '1px 4px',
                              borderRadius: '4px',
                              fontWeight: 600
                            }}>
                              {prop.imagesCount}
                            </span>
                          )}
                        </div>

                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {prop.title}
                          </div>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            <span className="badge badge-navy" style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                              {PROPERTY_TYPE_LABELS[prop.propertyType] || prop.propertyType}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                              ID #{prop.id}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Location */}
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                        {prop.city}, {prop.state}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {prop.address}
                      </div>
                      {prop.college?.name && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--teal-400)', marginTop: '2px' }}>
                          Near: {prop.college.name}
                        </div>
                      )}
                    </td>

                    {/* Rent & Deposit */}
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--teal-400)', fontSize: '0.92rem' }}>
                        {formatINR(prop.rentMonthly)}<span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>/mo</span>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>
                        Deposit: {formatINR(prop.depositAmount)}
                      </div>
                    </td>

                    {/* Owner Info */}
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                        {prop.owner?.fullName || 'Host Account'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {prop.owner?.email}
                      </div>
                      {prop.owner?.phone && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                          📞 {prop.owner.phone}
                        </div>
                      )}
                      {prop.owner?.businessName && (
                        <div style={{ fontSize: '0.7rem', color: '#60a5fa' }}>
                          🏢 {prop.owner.businessName}
                        </div>
                      )}
                    </td>

                    {/* Submission Date */}
                    <td>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                        {formatDate(prop.createdAt)}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                        Updated: {formatDate(prop.updatedAt)}
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td>
                      {renderStatusBadge(prop.status)}
                    </td>

                    {/* Moderation Actions */}
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="admin-btn-review"
                          onClick={() => handleOpenReview(prop)}
                          title="Review full listing details and photos"
                        >
                          👁️ Details
                        </button>

                        {prop.status !== 'approved' && (
                          <button
                            type="button"
                            className="admin-btn-approve"
                            onClick={() => handleInitiateApprove(prop)}
                            title="Approve listing for public search"
                          >
                            ✓ Approve
                          </button>
                        )}

                        {prop.status !== 'rejected' && (
                          <button
                            type="button"
                            className="admin-btn-reject"
                            onClick={() => handleInitiateReject(prop)}
                            title="Reject listing"
                          >
                            ✕ Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom Pagination */}
        {pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '24px', flexWrap: 'wrap', gap: '12px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Showing Page {pagination.page} of {pagination.totalPages} ({pagination.total} total listings)
            </span>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const p = currentPage - 1;
                  setCurrentPage(p);
                  loadProperties({ page: p });
                }}
                disabled={!pagination.hasPrevPage || isLoading}
              >
                ← Previous
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const p = currentPage + 1;
                  setCurrentPage(p);
                  loadProperties({ page: p });
                }}
                disabled={!pagination.hasNextPage || isLoading}
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
      </div>
      )}

      {/* =====================================================================
          Review Moderation Queue (Stage 7)
          ===================================================================== */}
      {activeTab === 'reviews' && (
        <div>
          {/* Notifications */}
          {reviewSuccessMsg && (
            <div className="auth-alert-success" role="status" style={{ marginBottom: '24px' }}>
              <span>✓</span>
              <span>{reviewSuccessMsg}</span>
            </div>
          )}
          {reviewErrorMsg && (
            <div className="auth-alert-error" role="alert" style={{ marginBottom: '24px' }}>
              <span>⚠️</span>
              <span>{reviewErrorMsg}</span>
            </div>
          )}

          {/* Metric Summary Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '18px',
            marginBottom: '32px'
          }}>
            <div
              className={`admin-stat-card ${reviewStatusFilter === 'all' ? 'active-stat' : ''}`}
              onClick={() => {
                setReviewStatusFilter('all');
                setReviewPage(1);
                loadAdminReviews({ status: 'all', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>All Reviews</span>
                <span style={{ fontSize: '1.2rem' }}>📝</span>
              </div>
              <p style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--teal-400)', margin: '10px 0' }}>
                {reviewSummary.total}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>Total reviews in database</span>
            </div>

            <div
              className={`admin-stat-card ${reviewStatusFilter === 'visible' ? 'active-stat' : ''}`}
              onClick={() => {
                setReviewStatusFilter('visible');
                setReviewPage(1);
                loadAdminReviews({ status: 'visible', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Publicly Visible</span>
                <span style={{ fontSize: '1.2rem' }}>✓</span>
              </div>
              <p style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--teal-300)', margin: '10px 0' }}>
                {reviewSummary.visible}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--teal-400)' }}>Active community reviews</span>
            </div>

            <div
              className={`admin-stat-card ${reviewStatusFilter === 'moderated' ? 'active-stat' : ''}`}
              onClick={() => {
                setReviewStatusFilter('moderated');
                setReviewPage(1);
                loadAdminReviews({ status: 'moderated', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Moderated / Hidden</span>
                <span style={{ fontSize: '1.2rem' }}>🛡️</span>
              </div>
              <p style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f87171', margin: '10px 0' }}>
                {reviewSummary.moderated}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#f87171' }}>Removed from accommodation display</span>
            </div>

            <div className="admin-stat-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Average Rating</span>
                <span style={{ fontSize: '1.2rem' }}>⭐</span>
              </div>
              <p style={{ fontSize: '2.2rem', fontWeight: 800, color: '#fbbf24', margin: '10px 0' }}>
                {reviewSummary.averageRating !== null ? Number(reviewSummary.averageRating).toFixed(1) : '—'}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>Across approved properties</span>
            </div>
          </div>

          {/* Controls Bar */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            boxShadow: 'var(--shadow-sm)',
            marginBottom: '32px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🛡️</span> Review Moderation Queue
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                  Inspect community ratings, moderate abusive/fake reviews, and maintain campus housing integrity.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                {['all', 'visible', 'moderated'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn ${reviewStatusFilter === st ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                    onClick={() => {
                      setReviewStatusFilter(st);
                      setReviewPage(1);
                      loadAdminReviews({ status: st, page: 1 });
                    }}
                    style={{ textTransform: 'capitalize', fontSize: '0.82rem' }}
                  >
                    {st === 'all' ? 'All Reviews' : st}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => loadAdminReviews()}
                  disabled={isLoadingReviews}
                  style={{ fontSize: '0.82rem' }}
                >
                  🔄 Refresh
                </button>
              </div>
            </div>

            {/* Search Bar for Reviews */}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={reviewSearchTerm}
                onChange={(e) => setReviewSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setReviewPage(1);
                    loadAdminReviews({ search: reviewSearchTerm, page: 1 });
                  }
                }}
                placeholder="Search accommodation, reviewer, or comment text..."
                className="form-control"
                style={{
                  flex: '1',
                  minWidth: '240px',
                  maxWidth: '450px',
                  padding: '8px 14px',
                  fontSize: '0.86rem',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-primary)'
                }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setReviewPage(1);
                  loadAdminReviews({ search: reviewSearchTerm, page: 1 });
                }}
                style={{ fontSize: '0.82rem' }}
              >
                🔍 Search
              </button>
              {reviewSearchTerm && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setReviewSearchTerm('');
                    setReviewPage(1);
                    loadAdminReviews({ search: '', page: 1 });
                  }}
                  style={{ fontSize: '0.82rem' }}
                >
                  ✕ Clear
                </button>
              )}
            </div>

            {/* Reviews Table / List */}
            {isLoadingReviews ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading platform reviews...</p>
              </div>
            ) : adminReviews.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px', background: 'rgba(255,255,255,0.01)', border: '1px dashed var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '2rem', display: 'block', marginBottom: '8px' }}>📝</span>
                <p style={{ color: 'var(--text-secondary)', fontWeight: 600, margin: '0 0 4px' }}>No reviews found</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0 }}>There are currently no reviews matching the "{reviewStatusFilter}" filter.</p>
              </div>
            ) : (
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px' }}>ID</th>
                      <th>Accommodation</th>
                      <th>Reviewer</th>
                      <th style={{ width: '120px' }}>Rating</th>
                      <th>Comment</th>
                      <th style={{ width: '110px' }}>Date</th>
                      <th style={{ width: '110px' }}>Status</th>
                      <th style={{ textAlign: 'right', width: '220px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminReviews.map((rev) => (
                      <tr key={rev.id}>
                        <td>#{rev.id}</td>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.88rem' }}>
                            {rev.propertyTitle}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            📍 {rev.propertyCity} · Listing #{rev.propertyId}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                            {rev.reviewerName}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {rev.reviewerEmail}
                          </div>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '2px' }}>
                            <span className="badge" style={{ fontSize: '0.68rem', padding: '1px 6px', background: 'rgba(20, 184, 166, 0.1)', color: 'var(--teal-300)' }}>
                              {rev.reviewerRole}
                            </span>
                            {rev.hasEnquiry && (
                              <span className="badge badge-teal" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>
                                ✓ Verified Inquirer
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ color: '#fbbf24', fontSize: '0.95rem' }}>
                            {'★'.repeat(rev.rating) + '☆'.repeat(5 - rev.rating)}
                          </div>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>
                            {rev.rating} / 5
                          </span>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', maxWidth: '280px', lineHeight: 1.45 }}>
                            {rev.comment}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {formatDate(rev.createdAt)}
                          </div>
                        </td>
                        <td>
                          {rev.isModerated ? (
                            <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)', fontSize: '0.72rem' }}>
                              Hidden
                            </span>
                          ) : (
                            <span className="badge badge-teal" style={{ fontSize: '0.72rem' }}>
                              Visible
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                            {rev.isModerated ? (
                              <button
                                type="button"
                                className="btn btn-outline-teal btn-sm"
                                style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                                onClick={() => handleToggleReviewModeration(rev, false)}
                                disabled={reviewActionLoadingId === rev.id}
                              >
                                {reviewActionLoadingId === rev.id ? '...' : '✓ Restore'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{
                                  background: 'rgba(245, 158, 11, 0.12)',
                                  color: 'var(--amber-400)',
                                  border: '1px solid rgba(245, 158, 11, 0.3)',
                                  fontSize: '0.74rem',
                                  padding: '4px 10px'
                                }}
                                onClick={() => handleToggleReviewModeration(rev, true)}
                                disabled={reviewActionLoadingId === rev.id}
                              >
                                {reviewActionLoadingId === rev.id ? '...' : '🛡️ Hide'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(239, 68, 68, 0.12)',
                                color: '#f87171',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                fontSize: '0.74rem',
                                padding: '4px 10px'
                              }}
                              onClick={() => handleDeleteReviewAdmin(rev)}
                              disabled={reviewActionLoadingId === rev.id}
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Review Pagination */}
            {reviewPagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Showing Page {reviewPagination.page} of {reviewPagination.totalPages} ({reviewPagination.total} reviews)
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = reviewPage - 1;
                      setReviewPage(p);
                      loadAdminReviews({ page: p });
                    }}
                    disabled={!reviewPagination.hasPrevPage || isLoadingReviews}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = reviewPage + 1;
                      setReviewPage(p);
                      loadAdminReviews({ page: p });
                    }}
                    disabled={!reviewPagination.hasNextPage || isLoadingReviews}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          User Management Module (Stage 8)
          ===================================================================== */}
      {activeTab === 'users' && (
        <div>
          {/* Summary Metric Cards (Interactive filters) */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px',
            marginBottom: '32px'
          }}>
            {/* Total Users */}
            <div
              className={`admin-stat-card ${userRoleFilter === 'all' && userStatusFilter === 'all' ? 'active-stat' : ''}`}
              onClick={() => {
                setUserRoleFilter('all');
                setUserStatusFilter('all');
                setUserCurrentPage(1);
                loadAdminUsers({ role: 'all', status: 'all', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
              title="Click to view all platform users"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Total Users
                </span>
                <span style={{ fontSize: '1.2rem' }}>👥</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '10px 0' }}>
                {isLoadingUsers && !userSummary.totalUsers ? '...' : userSummary.totalUsers}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Registered campus accounts
              </span>
            </div>

            {/* Students */}
            <div
              className={`admin-stat-card ${userRoleFilter === 'student' ? 'active-stat' : ''}`}
              onClick={() => {
                setUserRoleFilter('student');
                setUserCurrentPage(1);
                loadAdminUsers({ role: 'student', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
              title="Click to filter students"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Students
                </span>
                <span style={{ fontSize: '1.2rem' }}>🎓</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--teal-400)', margin: '10px 0' }}>
                {isLoadingUsers && !userSummary.totalUsers ? '...' : userSummary.students}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--teal-300)' }}>
                Student tenants
              </span>
            </div>

            {/* Teachers */}
            <div
              className={`admin-stat-card ${userRoleFilter === 'teacher' ? 'active-stat' : ''}`}
              onClick={() => {
                setUserRoleFilter('teacher');
                setUserCurrentPage(1);
                loadAdminUsers({ role: 'teacher', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
              title="Click to filter teachers / faculty"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Teachers / Faculty
                </span>
                <span style={{ fontSize: '1.2rem' }}>👨‍🏫</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#60a5fa', margin: '10px 0' }}>
                {isLoadingUsers && !userSummary.totalUsers ? '...' : userSummary.teachers}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#93c5fd' }}>
                Faculty tenants
              </span>
            </div>

            {/* Room Owners */}
            <div
              className={`admin-stat-card ${userRoleFilter === 'room_owner' ? 'active-stat' : ''}`}
              onClick={() => {
                setUserRoleFilter('room_owner');
                setUserCurrentPage(1);
                loadAdminUsers({ role: 'room_owner', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
              title="Click to filter room owners"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Room Owners
                </span>
                <span style={{ fontSize: '1.2rem' }}>🏡</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--amber-400)', margin: '10px 0' }}>
                {isLoadingUsers && !userSummary.totalUsers ? '...' : userSummary.roomOwners}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--amber-300)' }}>
                Property providers
              </span>
            </div>

            {/* Active Accounts */}
            <div
              className={`admin-stat-card ${userStatusFilter === 'active' ? 'active-stat' : ''}`}
              onClick={() => {
                setUserStatusFilter('active');
                setUserCurrentPage(1);
                loadAdminUsers({ status: 'active', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
              title="Click to filter active accounts"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Active Accounts
                </span>
                <span style={{ fontSize: '1.2rem' }}>✅</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#34d399', margin: '10px 0' }}>
                {isLoadingUsers && !userSummary.totalUsers ? '...' : userSummary.activeAccounts}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#6ee7b7' }}>
                Full system access
              </span>
            </div>

            {/* Inactive Accounts */}
            <div
              className={`admin-stat-card ${userStatusFilter === 'inactive' ? 'active-stat' : ''}`}
              onClick={() => {
                setUserStatusFilter('inactive');
                setUserCurrentPage(1);
                loadAdminUsers({ status: 'inactive', page: 1 });
              }}
              style={{ cursor: 'pointer' }}
              title="Click to filter deactivated / inactive accounts"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Inactive Accounts
                </span>
                <span style={{ fontSize: '1.2rem' }}>⛔</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#f87171', margin: '10px 0' }}>
                {isLoadingUsers && !userSummary.totalUsers ? '...' : userSummary.inactiveAccounts}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#fca5a5' }}>
                Access suspended
              </span>
            </div>
          </div>

          {/* Notifications */}
          {userSuccessMsg && (
            <div className="auth-alert-success" role="status" style={{ marginBottom: '24px' }}>
              <span>✓</span>
              <span>{userSuccessMsg}</span>
            </div>
          )}
          {userErrorMsg && (
            <div className="auth-alert-error" role="alert" style={{ marginBottom: '24px' }}>
              <span>⚠️</span>
              <span>{userErrorMsg}</span>
            </div>
          )}

          {/* Controls Bar */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            boxShadow: 'var(--shadow-sm)',
            marginBottom: '32px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>👥</span> User Account Management
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                  Search and inspect student, faculty, and room owner accounts. Manage platform access and account activation.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => loadAdminUsers()}
                  disabled={isLoadingUsers}
                  title="Reload users list"
                >
                  🔄 Refresh
                </button>
              </div>
            </div>

            {/* Filter / Search Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', alignItems: 'center' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase' }}>
                  Search Users
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by name, email, phone..."
                  value={userSearchQuery}
                  onChange={handleUserSearchChange}
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.88rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase' }}>
                  Filter by Role
                </label>
                <select
                  className="form-control"
                  value={userRoleFilter}
                  onChange={(e) => {
                    const r = e.target.value;
                    setUserRoleFilter(r);
                    setUserCurrentPage(1);
                    loadAdminUsers({ role: r, page: 1 });
                  }}
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.88rem' }}
                >
                  <option value="all">All Roles</option>
                  <option value="student">Students</option>
                  <option value="teacher">Teachers / Faculty</option>
                  <option value="room_owner">Room Owners</option>
                  <option value="admin">Administrators</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase' }}>
                  Filter by Status
                </label>
                <select
                  className="form-control"
                  value={userStatusFilter}
                  onChange={(e) => {
                    const s = e.target.value;
                    setUserStatusFilter(s);
                    setUserCurrentPage(1);
                    loadAdminUsers({ status: s, page: 1 });
                  }}
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.88rem' }}
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive / Deactivated Only</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', paddingTop: '18px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleClearUserFilters}
                  style={{ height: '38px', width: '100%', fontSize: '0.85rem' }}
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>

          {/* Users Table */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            boxShadow: 'var(--shadow-sm)'
          }}>
            {isLoadingUsers ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '2rem', marginBottom: '12px' }}>⏳</div>
                <p>Loading users from database...</p>
              </div>
            ) : adminUsers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔍</div>
                <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '8px' }}>
                  No User Accounts Found
                </h3>
                <p style={{ maxWidth: '420px', margin: '0 auto 16px', fontSize: '0.88rem' }}>
                  No registered accounts match your current search query or role/status filter criteria.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleClearUserFilters}
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-medium)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      <th style={{ padding: '12px 14px' }}>User / ID</th>
                      <th style={{ padding: '12px 14px' }}>Email</th>
                      <th style={{ padding: '12px 14px' }}>Role</th>
                      <th style={{ padding: '12px 14px' }}>Affiliation</th>
                      <th style={{ padding: '12px 14px' }}>Registered</th>
                      <th style={{ padding: '12px 14px' }}>Status</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsers.map((u) => {
                      const isCurrentUser = Number(u.id) === Number(user?.id);
                      return (
                        <tr key={u.id} style={{ borderBottom: '1px solid var(--border-medium)' }}>
                          <td style={{ padding: '14px' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.92rem' }}>
                              {u.fullName}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              ID #{u.id} {u.phone ? `· ${u.phone}` : ''}
                            </div>
                          </td>
                          <td style={{ padding: '14px' }}>
                            <div style={{ color: 'var(--text-primary)', wordBreak: 'break-all' }}>
                              {u.email}
                            </div>
                            {u.isVerified ? (
                              <span style={{ fontSize: '0.72rem', color: 'var(--teal-400)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                ✓ Verified
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                Unverified
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '14px' }}>
                            <span
                              className="badge"
                              style={{
                                fontSize: '0.74rem',
                                padding: '3px 8px',
                                background:
                                  u.role === 'admin'
                                    ? 'rgba(59, 130, 246, 0.2)'
                                    : u.role === 'room_owner'
                                    ? 'rgba(245, 158, 11, 0.15)'
                                    : u.role === 'teacher'
                                    ? 'rgba(147, 51, 234, 0.15)'
                                    : 'rgba(20, 184, 166, 0.15)',
                                color:
                                  u.role === 'admin'
                                    ? '#60a5fa'
                                    : u.role === 'room_owner'
                                    ? '#fbbf24'
                                    : u.role === 'teacher'
                                    ? '#c084fc'
                                    : 'var(--teal-300)',
                                borderColor:
                                  u.role === 'admin'
                                    ? '#3b82f6'
                                    : u.role === 'room_owner'
                                    ? '#f59e0b'
                                    : u.role === 'teacher'
                                    ? '#a855f7'
                                    : 'var(--teal-400)'
                              }}
                            >
                              {ROLE_BADGE_LABELS[u.role] || u.role}
                            </span>
                          </td>
                          <td style={{ padding: '14px' }}>
                            <div style={{ color: 'var(--text-secondary)', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {u.role === 'admin'
                                ? 'Platform Admin'
                                : u.affiliation || '—'}
                            </div>
                          </td>
                          <td style={{ padding: '14px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {formatDate(u.createdAt)}
                          </td>
                          <td style={{ padding: '14px' }}>
                            {u.isActive ? (
                              <span
                                className="badge badge-teal"
                                style={{ background: 'rgba(16, 185, 129, 0.15)', borderColor: '#10b981', color: '#34d399', fontSize: '0.72rem' }}
                              >
                                ● Active
                              </span>
                            ) : (
                              <span
                                className="badge"
                                style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444', color: '#f87171', fontSize: '0.72rem' }}
                              >
                                ○ Inactive
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '14px', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                                onClick={() => handleOpenUserDetails(u)}
                              >
                                View Details
                              </button>

                              {isCurrentUser ? (
                                <span
                                  className="badge"
                                  style={{
                                    fontSize: '0.72rem',
                                    padding: '4px 8px',
                                    background: 'rgba(148, 163, 184, 0.12)',
                                    color: 'var(--text-muted)',
                                    border: '1px solid var(--border-medium)'
                                  }}
                                  title="Self-deactivation is prohibited by safety policy"
                                >
                                  Admin (Self)
                                </span>
                              ) : u.isActive ? (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  style={{
                                    background: 'rgba(239, 68, 68, 0.12)',
                                    color: '#f87171',
                                    border: '1px solid rgba(239, 68, 68, 0.3)',
                                    fontSize: '0.74rem',
                                    padding: '4px 10px'
                                  }}
                                  onClick={() => handleInitiateStatusChange(u)}
                                  disabled={userActionLoadingId === u.id}
                                >
                                  Deactivate
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-outline-teal btn-sm"
                                  style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                                  onClick={() => handleInitiateStatusChange(u)}
                                  disabled={userActionLoadingId === u.id}
                                >
                                  Activate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* User Pagination */}
            {userPagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Showing Page {userPagination.page} of {userPagination.totalPages} ({userPagination.total} accounts)
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = userCurrentPage - 1;
                      setUserCurrentPage(p);
                      loadAdminUsers({ page: p });
                    }}
                    disabled={!userPagination.hasPrevPage || isLoadingUsers}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = userCurrentPage + 1;
                      setUserCurrentPage(p);
                      loadAdminUsers({ page: p });
                    }}
                    disabled={!userPagination.hasNextPage || isLoadingUsers}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          Enquiry Monitoring Module (Stage 10)
          ===================================================================== */}
      {activeTab === 'enquiries' && (
        <div>
          {/* Summary Metric Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px',
            marginBottom: '32px'
          }}>
            {/* Total Enquiries */}
            <div
              className={`admin-stat-card ${enquiryStatusFilter === 'all' ? 'active-stat' : ''}`}
              onClick={() => handleEnquiryStatusFilterChange('all')}
              style={{ cursor: 'pointer' }}
              title="Click to view all platform enquiries"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Total Enquiries
                </span>
                <span style={{ fontSize: '1.2rem' }}>📬</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '10px 0' }}>
                {isLoadingEnquiries && !enquirySummary.total ? '...' : enquirySummary.total}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Across all listings
              </span>
            </div>

            {/* Pending Enquiries */}
            <div
              className={`admin-stat-card ${enquiryStatusFilter === 'pending' ? 'active-stat' : ''}`}
              onClick={() => handleEnquiryStatusFilterChange('pending')}
              style={{ cursor: 'pointer' }}
              title="Click to view pending enquiries"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Pending
                </span>
                <span style={{ fontSize: '1.2rem' }}>⏳</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--amber-400)', margin: '10px 0' }}>
                {isLoadingEnquiries && !enquirySummary.total ? '...' : enquirySummary.pending}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--amber-300)' }}>
                Awaiting host response
              </span>
            </div>

            {/* Responded */}
            <div
              className={`admin-stat-card ${enquiryStatusFilter === 'responded' ? 'active-stat' : ''}`}
              onClick={() => handleEnquiryStatusFilterChange('responded')}
              style={{ cursor: 'pointer' }}
              title="Click to view responded enquiries"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Responded
                </span>
                <span style={{ fontSize: '1.2rem' }}>💬</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--teal-400)', margin: '10px 0' }}>
                {isLoadingEnquiries && !enquirySummary.total ? '...' : enquirySummary.responded}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--teal-300)' }}>
                Host replied to student
              </span>
            </div>

            {/* Accepted */}
            <div
              className={`admin-stat-card ${enquiryStatusFilter === 'accepted' ? 'active-stat' : ''}`}
              onClick={() => handleEnquiryStatusFilterChange('accepted')}
              style={{ cursor: 'pointer' }}
              title="Click to view accepted enquiries"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Accepted
                </span>
                <span style={{ fontSize: '1.2rem' }}>✅</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#34d399', margin: '10px 0' }}>
                {isLoadingEnquiries && !enquirySummary.total ? '...' : enquirySummary.accepted}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#10b981' }}>
                Confirmed booking request
              </span>
            </div>

            {/* Rejected */}
            <div
              className={`admin-stat-card ${enquiryStatusFilter === 'rejected' ? 'active-stat' : ''}`}
              onClick={() => handleEnquiryStatusFilterChange('rejected')}
              style={{ cursor: 'pointer' }}
              title="Click to view declined enquiries"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Rejected
                </span>
                <span style={{ fontSize: '1.2rem' }}>❌</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#fb7185', margin: '10px 0' }}>
                {isLoadingEnquiries && !enquirySummary.total ? '...' : enquirySummary.rejected}
              </p>
              <span style={{ fontSize: '0.78rem', color: '#f43f5e' }}>
                Declined by host
              </span>
            </div>

            {/* Closed */}
            <div
              className={`admin-stat-card ${enquiryStatusFilter === 'closed' ? 'active-stat' : ''}`}
              onClick={() => handleEnquiryStatusFilterChange('closed')}
              style={{ cursor: 'pointer' }}
              title="Click to view closed enquiries"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Closed
                </span>
                <span style={{ fontSize: '1.2rem' }}>🔒</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-muted)', margin: '10px 0' }}>
                {isLoadingEnquiries && !enquirySummary.total ? '...' : enquirySummary.closed}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Archived thread
              </span>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="step-card" style={{ padding: '20px 24px', marginBottom: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', flex: '1', minWidth: '280px' }}>
                {/* Search Input */}
                <div style={{ position: 'relative', flex: '1', minWidth: '240px' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    🔍
                  </span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search student, host, listing title, phone, or message..."
                    value={enquirySearchQuery}
                    onChange={(e) => handleEnquirySearchChange(e.target.value)}
                    style={{ paddingLeft: '36px', fontSize: '0.86rem' }}
                  />
                  {enquirySearchQuery && (
                    <button
                      type="button"
                      onClick={() => handleEnquirySearchChange('')}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        fontSize: '0.85rem'
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Status Filter Dropdown */}
                <div style={{ minWidth: '160px' }}>
                  <select
                    className="form-control"
                    value={enquiryStatusFilter}
                    onChange={(e) => handleEnquiryStatusFilterChange(e.target.value)}
                    style={{ fontSize: '0.86rem' }}
                  >
                    <option value="all">All Statuses ({enquirySummary.total})</option>
                    <option value="pending">⏳ Pending ({enquirySummary.pending})</option>
                    <option value="responded">💬 Responded ({enquirySummary.responded})</option>
                    <option value="accepted">✅ Accepted ({enquirySummary.accepted})</option>
                    <option value="rejected">❌ Rejected ({enquirySummary.rejected})</option>
                    <option value="closed">🔒 Closed ({enquirySummary.closed})</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                {(enquiryStatusFilter !== 'all' || enquirySearchQuery) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEnquiryStatusFilter('all');
                      setEnquirySearchQuery('');
                      setEnquiryCurrentPage(1);
                      loadAdminEnquiriesData({ status: 'all', search: '', page: 1 });
                    }}
                    style={{ fontSize: '0.82rem' }}
                  >
                    Clear Filters
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => loadAdminEnquiriesData()}
                  disabled={isLoadingEnquiries}
                  style={{ fontSize: '0.82rem' }}
                  title="Refresh enquiries telemetry"
                >
                  {isLoadingEnquiries ? 'Refreshing...' : '↻ Refresh'}
                </button>
              </div>
            </div>
          </div>

          {/* Enquiries Error Banner */}
          {enquiriesErrorMsg && (
            <div className="auth-alert-error" role="alert" style={{ marginBottom: '24px' }}>
              <span>⚠️</span>
              <span>{enquiriesErrorMsg}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => loadAdminEnquiriesData()}
                style={{ marginLeft: 'auto' }}
              >
                Retry
              </button>
            </div>
          )}

          {/* Main Enquiries Table or Empty State */}
          <div className="step-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>📬</span> Platform Enquiries
                  <span className="badge badge-teal" style={{ fontSize: '0.78rem', padding: '2px 8px' }}>
                    {enquiryPagination.total} Total
                  </span>
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: '4px 0 0' }}>
                  Monitor student-to-host accommodation requests, response latency, and booking outcomes.
                </p>
              </div>
            </div>

            {isLoadingEnquiries ? (
              <div style={{ padding: '60px 20px', textAlign: 'center' }}>
                <div className="spinner" style={{ margin: '0 auto 16px auto' }} />
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Loading platform enquiries...
                </p>
              </div>
            ) : adminEnquiries.length === 0 ? (
              <div style={{ padding: '60px 20px', textAlign: 'center' }}>
                <div style={{ fontSize: '3rem', marginBottom: '14px' }}>📭</div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 8px 0' }}>
                  No Enquiries Found
                </h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '440px', margin: '0 auto 20px auto' }}>
                  {enquiryStatusFilter !== 'all' || enquirySearchQuery
                    ? 'No enquiries match the current filter or search criteria.'
                    : 'No student enquiries have been submitted on the platform yet.'}
                </p>
                {(enquiryStatusFilter !== 'all' || enquirySearchQuery) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEnquiryStatusFilter('all');
                      setEnquirySearchQuery('');
                      setEnquiryCurrentPage(1);
                      loadAdminEnquiriesData({ status: 'all', search: '', page: 1 });
                    }}
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="admin-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-medium)', textAlign: 'left' }}>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>ID / Date</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Listing</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Student / Inquirer</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Room Owner</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Message Excerpt</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminEnquiries.map((enq) => (
                      <tr key={enq.id} style={{ borderBottom: '1px solid var(--border-subtle)', transition: 'background var(--transition-fast)' }}>
                        {/* ID / Date */}
                        <td style={{ padding: '14px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--teal-300)' }}>#{enq.id}</span>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '3px' }}>
                            {formatDate(enq.created_at)}
                          </div>
                        </td>

                        {/* Listing */}
                        <td style={{ padding: '14px' }}>
                          <strong style={{ color: 'var(--text-primary)', display: 'block', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {enq.property_title}
                          </strong>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            📍 {enq.city}, {enq.state} · ₹{Number(enq.rent_monthly).toLocaleString('en-IN')}/mo
                          </div>
                        </td>

                        {/* Student */}
                        <td style={{ padding: '14px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {enq.student_name}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {enq.student_email}
                          </div>
                          {enq.contact_phone && (
                            <div style={{ fontSize: '0.74rem', color: 'var(--teal-400)', marginTop: '2px' }}>
                              📞 {enq.contact_phone}
                            </div>
                          )}
                        </td>

                        {/* Owner */}
                        <td style={{ padding: '14px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {enq.owner_name}
                          </div>
                          {enq.owner_business_name && (
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>
                              🏢 {enq.owner_business_name}
                            </div>
                          )}
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {enq.owner_phone || enq.owner_email}
                          </div>
                        </td>

                        {/* Message Excerpt */}
                        <td style={{ padding: '14px', maxWidth: '240px' }}>
                          <p style={{
                            margin: 0,
                            fontSize: '0.82rem',
                            color: 'var(--text-secondary)',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            lineHeight: 1.4
                          }}>
                            {enq.message}
                          </p>
                          {enq.owner_response && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--teal-300)', display: 'block', marginTop: '4px' }}>
                              💬 Replied by host
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td style={{ padding: '14px' }}>
                          {enq.status === 'pending' && (
                            <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--amber-400)', border: '1px solid rgba(245, 158, 11, 0.3)', padding: '4px 10px', fontSize: '0.75rem' }}>
                              ⏳ Pending
                            </span>
                          )}
                          {enq.status === 'responded' && (
                            <span className="badge badge-teal" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                              💬 Responded
                            </span>
                          )}
                          {enq.status === 'accepted' && (
                            <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '4px 10px', fontSize: '0.75rem' }}>
                              ✅ Accepted
                            </span>
                          )}
                          {enq.status === 'rejected' && (
                            <span className="badge" style={{ background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185', border: '1px solid rgba(244, 63, 94, 0.35)', padding: '4px 10px', fontSize: '0.75rem' }}>
                              ❌ Declined
                            </span>
                          )}
                          {enq.status === 'closed' && (
                            <span className="badge" style={{ background: 'rgba(148, 163, 184, 0.12)', color: 'var(--text-muted)', border: '1px solid var(--border-medium)', padding: '4px 10px', fontSize: '0.75rem' }}>
                              🔒 Closed
                            </span>
                          )}
                        </td>

                        {/* Action */}
                        <td style={{ padding: '14px', textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.78rem', padding: '5px 12px' }}
                            onClick={() => setViewingEnquiry(enq)}
                            title="Inspect enquiry details without impersonation"
                          >
                            🔍 Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {enquiryPagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Showing Page {enquiryPagination.page} of {enquiryPagination.totalPages} ({enquiryPagination.total} enquiries)
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = enquiryCurrentPage - 1;
                      setEnquiryCurrentPage(p);
                      loadAdminEnquiriesData({ page: p });
                    }}
                    disabled={!enquiryPagination.hasPrevPage || isLoadingEnquiries}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = enquiryCurrentPage + 1;
                      setEnquiryCurrentPage(p);
                      loadAdminEnquiriesData({ page: p });
                    }}
                    disabled={!enquiryPagination.hasNextPage || isLoadingEnquiries}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          Reports & Grievance Management Section (Stage 13)
          ===================================================================== */}
      {activeTab === 'reports' && (
        <div>
          {/* Summary Metric Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px',
            marginBottom: '32px'
          }}>
            {/* Total Reports */}
            <div
              className={`admin-stat-card ${reportStatusFilter === 'all' ? 'active-stat' : ''}`}
              onClick={() => handleReportStatusFilterChange('all')}
              style={{ cursor: 'pointer' }}
              title="Click to view all reports"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Total Grievances
                </span>
                <span style={{ fontSize: '1.2rem' }}>🚩</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '10px 0' }}>
                {isLoadingReports && !reportSummary.total ? '...' : reportSummary.total}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Across all listings & platform
              </span>
            </div>

            {/* Pending Reports */}
            <div
              className={`admin-stat-card ${reportStatusFilter === 'pending' ? 'active-stat' : ''}`}
              onClick={() => handleReportStatusFilterChange('pending')}
              style={{ cursor: 'pointer', borderColor: reportSummary.pending > 0 ? '#dc2626' : undefined }}
              title="Click to view pending reports awaiting moderation"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Awaiting Review
                </span>
                <span style={{ fontSize: '1.2rem' }}>⏳</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#f87171', margin: '10px 0' }}>
                {isLoadingReports && !reportSummary.pending ? '...' : reportSummary.pending}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Immediate action queue
              </span>
            </div>

            {/* Investigating Reports */}
            <div
              className={`admin-stat-card ${reportStatusFilter === 'investigating' ? 'active-stat' : ''}`}
              onClick={() => handleReportStatusFilterChange('investigating')}
              style={{ cursor: 'pointer' }}
              title="Click to view reports under active investigation"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Investigating
                </span>
                <span style={{ fontSize: '1.2rem' }}>🔍</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#60a5fa', margin: '10px 0' }}>
                {isLoadingReports && !reportSummary.investigating ? '...' : reportSummary.investigating}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Under review by staff
              </span>
            </div>

            {/* Resolved Reports */}
            <div
              className={`admin-stat-card ${reportStatusFilter === 'resolved' ? 'active-stat' : ''}`}
              onClick={() => handleReportStatusFilterChange('resolved')}
              style={{ cursor: 'pointer' }}
              title="Click to view resolved reports"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Resolved
                </span>
                <span style={{ fontSize: '1.2rem' }}>✅</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: '#34d399', margin: '10px 0' }}>
                {isLoadingReports && !reportSummary.resolved ? '...' : reportSummary.resolved}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Action completed & closed
              </span>
            </div>

            {/* Dismissed Reports */}
            <div
              className={`admin-stat-card ${reportStatusFilter === 'dismissed' ? 'active-stat' : ''}`}
              onClick={() => handleReportStatusFilterChange('dismissed')}
              style={{ cursor: 'pointer' }}
              title="Click to view dismissed reports"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Dismissed
                </span>
                <span style={{ fontSize: '1.2rem' }}>❌</span>
              </div>
              <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-muted)', margin: '10px 0' }}>
                {isLoadingReports && !reportSummary.dismissed ? '...' : reportSummary.dismissed}
              </p>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                Invalid or duplicate
              </span>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 24px',
            marginBottom: '24px',
            boxShadow: 'var(--shadow-sm)'
          }}>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', flex: 1, minWidth: '280px' }}>
                {/* Search Input */}
                <div style={{ position: 'relative', flex: '1 1 240px' }}>
                  <input
                    type="text"
                    value={reportSearchQuery}
                    onChange={(e) => handleReportSearchChange(e.target.value)}
                    placeholder="Search by reporter name, email, property title, or description..."
                    className="form-control"
                    style={{
                      width: '100%',
                      padding: '9px 14px 9px 36px',
                      fontSize: '0.86rem',
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: '1px solid var(--border-medium)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--text-primary)'
                    }}
                  />
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    🔍
                  </span>
                </div>

                {/* Reason Dropdown Filter */}
                <select
                  value={reportReasonFilter}
                  onChange={(e) => handleReportReasonFilterChange(e.target.value)}
                  className="form-control"
                  style={{
                    padding: '9px 14px',
                    fontSize: '0.86rem',
                    background: 'rgba(15, 23, 42, 0.6)',
                    border: '1px solid var(--border-medium)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">All Grievance Categories</option>
                  <option value="misleading_listing">Misleading Listing</option>
                  <option value="inappropriate_content">Inappropriate Content</option>
                  <option value="scam_or_fraud">Scam or Fraud</option>
                  <option value="incorrect_pricing">Incorrect Pricing</option>
                  <option value="unsafe_conditions">Unsafe Conditions</option>
                  <option value="harassment">Harassment</option>
                  <option value="property_unavailable">Property Unavailable</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {/* Refresh Action */}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => loadAdminReportsData()}
                disabled={isLoadingReports}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span>🔄</span> Refresh
              </button>
            </div>
          </div>

          {/* Error Message */}
          {reportsErrorMsg && (
            <div className="auth-alert-error" role="alert" style={{ marginBottom: '20px' }}>
              <span>⚠️</span>
              <span>{reportsErrorMsg}</span>
            </div>
          )}

          {/* Table Container */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            boxShadow: 'var(--shadow-sm)'
          }}>
            {isLoadingReports ? (
              <div style={{ textAlign: 'center', padding: '48px 24px' }}>
                <div className="status-dot online" style={{ width: '16px', height: '16px', margin: '0 auto 12px' }}></div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading grievance reports...</p>
              </div>
            ) : adminReports.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px' }}>
                <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '12px' }}>🛡️</span>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '6px' }}>No Grievance Reports Found</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  {reportStatusFilter !== 'all' || reportReasonFilter !== 'all' || reportSearchQuery
                    ? 'No reports match your active search and filter criteria.'
                    : 'The grievance queue is clean. No safety reports or listing violations have been submitted.'}
                </p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-medium)', textAlign: 'left' }}>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>ID / Date</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Category</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Subject / Property</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Reporter</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600 }}>Resolution</th>
                      <th style={{ padding: '12px 14px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminReports.map((rep) => (
                      <tr key={rep.id} style={{ borderBottom: '1px solid var(--border-subtle)', transition: 'background var(--transition-fast)' }}>
                        <td style={{ padding: '14px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--teal-300)' }}>#{rep.id}</span>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '3px' }}>
                            {formatDate(rep.createdAt)}
                          </div>
                        </td>
                        <td style={{ padding: '14px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {REPORT_REASON_LABELS[rep.reason] || rep.reason}
                          </span>
                        </td>
                        <td style={{ padding: '14px', maxWidth: '240px' }}>
                          {rep.propertyId ? (
                            <div>
                              <strong style={{ color: 'var(--text-primary)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {rep.propertyTitle || `Property #${rep.propertyId}`}
                              </strong>
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                {rep.propertyCity ? `📍 ${rep.propertyCity}` : ''} #{rep.propertyId}
                              </span>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-subtle)', fontStyle: 'italic' }}>
                              General Platform Grievance
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {rep.reporterName || 'Unknown User'}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {rep.reporterEmail} · <span style={{ textTransform: 'capitalize' }}>{rep.reporterRole}</span>
                          </div>
                        </td>
                        <td style={{ padding: '14px' }}>
                          {rep.status === 'pending' && (
                            <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '4px 10px' }}>
                              ⏳ Pending
                            </span>
                          )}
                          {rep.status === 'investigating' && (
                            <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.35)', padding: '4px 10px' }}>
                              🔍 Investigating
                            </span>
                          )}
                          {rep.status === 'resolved' && (
                            <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '4px 10px' }}>
                              ✅ Resolved
                            </span>
                          )}
                          {rep.status === 'dismissed' && (
                            <span className="badge" style={{ background: 'rgba(148, 163, 184, 0.12)', color: 'var(--text-muted)', border: '1px solid var(--border-medium)', padding: '4px 10px' }}>
                              ❌ Dismissed
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px', maxWidth: '200px' }}>
                          {rep.resolutionNotes ? (
                            <span style={{ fontSize: '0.8rem', color: '#34d399', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {rep.resolutionNotes}
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.76rem', color: 'var(--text-subtle)', fontStyle: 'italic' }}>
                              No notes added
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px', textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ fontSize: '0.78rem', padding: '5px 12px' }}
                            onClick={() => handleOpenReportModal(rep)}
                            title="Inspect report and update resolution status"
                          >
                            🛡️ Review & Resolve
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {reportPagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Showing Page {reportPagination.page} of {reportPagination.totalPages} ({reportPagination.total} reports)
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = reportCurrentPage - 1;
                      setReportCurrentPage(p);
                      loadAdminReportsData({ page: p });
                    }}
                    disabled={!reportPagination.hasPrevPage || isLoadingReports}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const p = reportCurrentPage + 1;
                      setReportCurrentPage(p);
                      loadAdminReportsData({ page: p });
                    }}
                    disabled={!reportPagination.hasNextPage || isLoadingReports}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          Detailed Review & Moderation Modal
          ===================================================================== */}
      {reviewProperty && (
        <div
          className="modal-backdrop"
          onClick={handleCloseReview}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-admin-review-title"
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '840px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.2rem' }}>🛡️</span>
                <div>
                  <h3 id="modal-admin-review-title" style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>
                    Listing Moderation Inspection
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Property ID #{reviewProperty.id} · Submitted {formatDate(reviewProperty.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseReview}
                aria-label="Close review modal"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="modal-body" style={{ overflowY: 'auto', padding: '24px' }}>
              {/* Photo Gallery Viewer */}
              {reviewProperty.images && reviewProperty.images.length > 0 ? (
                <div style={{ marginBottom: '24px' }}>
                  <div style={{
                    width: '100%',
                    height: '320px',
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    background: '#090d16',
                    marginBottom: '12px',
                    position: 'relative'
                  }}>
                    <img
                      src={getImageUrl(reviewProperty.images[activeImageIndex]?.imageUrl || reviewProperty.primaryImageUrl)}
                      alt={reviewProperty.title}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                      }}
                    />
                    <div style={{
                      position: 'absolute',
                      bottom: '10px',
                      left: '12px',
                      background: 'rgba(0, 0, 0, 0.75)',
                      padding: '4px 10px',
                      borderRadius: 'var(--radius-pill)',
                      fontSize: '0.75rem',
                      color: '#ffffff'
                    }}>
                      Photo {activeImageIndex + 1} of {reviewProperty.images.length}
                      {reviewProperty.images[activeImageIndex]?.caption ? ` — ${reviewProperty.images[activeImageIndex].caption}` : ''}
                    </div>
                  </div>

                  {reviewProperty.images.length > 1 && (
                    <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
                      {reviewProperty.images.map((img, idx) => (
                        <button
                          key={img.id || idx}
                          type="button"
                          onClick={() => setActiveImageIndex(idx)}
                          style={{
                            width: '70px',
                            height: '52px',
                            borderRadius: 'var(--radius-sm)',
                            overflow: 'hidden',
                            border: idx === activeImageIndex ? '2px solid var(--teal-400)' : '1px solid var(--border-medium)',
                            background: '#0f172a',
                            cursor: 'pointer',
                            padding: 0,
                            flexShrink: 0
                          }}
                        >
                          <img
                            src={getImageUrl(img.imageUrl)}
                            alt=""
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80';
                            }}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : reviewProperty.primaryImageUrl ? (
                <div style={{
                  width: '100%',
                  height: '280px',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  background: '#090d16',
                  marginBottom: '20px'
                }}>
                  <img
                    src={getImageUrl(reviewProperty.primaryImageUrl)}
                    alt={reviewProperty.title}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
                    }}
                  />
                </div>
              ) : (
                <div style={{
                  padding: '30px',
                  textAlign: 'center',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '20px',
                  border: '1px dashed var(--border-medium)'
                }}>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>⚠️ No listing photographs uploaded by owner.</p>
                </div>
              )}

              {/* Status and Title */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                    {renderStatusBadge(reviewProperty.status)}
                    <span className="badge badge-navy">
                      {PROPERTY_TYPE_LABELS[reviewProperty.propertyType] || reviewProperty.propertyType}
                    </span>
                  </div>
                  <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: 0 }}>
                    {reviewProperty.title}
                  </h2>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--teal-400)' }}>
                    {formatINR(reviewProperty.rentMonthly)}
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}> / month</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
                    Deposit: {formatINR(reviewProperty.depositAmount)}
                  </div>
                </div>
              </div>

              {/* Landlord Contact Box */}
              <div style={{
                background: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                borderRadius: 'var(--radius-md)',
                padding: '16px 20px',
                marginBottom: '20px'
              }}>
                <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#93c5fd', marginBottom: '8px' }}>
                  👤 Landlord / Host Verification Info
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', fontSize: '0.85rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Name: </span>
                    <strong>{reviewProperty.owner?.fullName || 'N/A'}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Email: </span>
                    <strong>{reviewProperty.owner?.email || 'N/A'}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Phone: </span>
                    <strong>{reviewProperty.owner?.phone || 'Not provided'}</strong>
                  </div>
                  {reviewProperty.owner?.businessName && (
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Business: </span>
                      <strong>{reviewProperty.owner.businessName}</strong>
                    </div>
                  )}
                  {reviewProperty.owner?.alternatePhone && (
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Alt Phone: </span>
                      <strong>{reviewProperty.owner.alternatePhone}</strong>
                    </div>
                  )}
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Owner ID: </span>
                    <code>#{reviewProperty.owner?.id}</code>
                  </div>
                </div>
              </div>

              {/* Key Specs Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
                marginBottom: '20px'
              }}>
                <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Location</span>
                  <p style={{ fontWeight: 600, fontSize: '0.88rem', margin: '4px 0 0' }}>
                    {reviewProperty.city}, {reviewProperty.state}
                  </p>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Target Tenant</span>
                  <p style={{ fontWeight: 600, fontSize: '0.88rem', margin: '4px 0 0' }}>
                    {TARGET_TENANT_LABELS[reviewProperty.targetTenant] || reviewProperty.targetTenant}
                  </p>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Furnishing</span>
                  <p style={{ fontWeight: 600, fontSize: '0.88rem', margin: '4px 0 0' }}>
                    {FURNISHING_LABELS[reviewProperty.furnishing] || reviewProperty.furnishing}
                  </p>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Available From</span>
                  <p style={{ fontWeight: 600, fontSize: '0.88rem', margin: '4px 0 0' }}>
                    {formatDate(reviewProperty.availableFrom) || 'Immediate'}
                  </p>
                </div>
              </div>

              {/* Address & Campus Proximity */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Street Address
                </h4>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                  {reviewProperty.address}, {reviewProperty.city}, {reviewProperty.state} {reviewProperty.postalCode ? `- ${reviewProperty.postalCode}` : ''}
                </p>
                {reviewProperty.college?.name && (
                  <p style={{ fontSize: '0.84rem', color: 'var(--teal-400)', marginTop: '4px' }}>
                    📍 Campus Connection: {reviewProperty.college.name} ({reviewProperty.college.city})
                    {reviewProperty.distanceToCollegeKm ? ` · Approx ${reviewProperty.distanceToCollegeKm} km` : ''}
                  </p>
                )}
              </div>

              {/* Full Description */}
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Description
                </h4>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                  {reviewProperty.description}
                </p>
              </div>

              {/* House Rules */}
              {reviewProperty.rulesAndRestrictions && (
                <div style={{ marginBottom: '20px' }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                    Rules & Restrictions
                  </h4>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {reviewProperty.rulesAndRestrictions}
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer Moderation Controls */}
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseReview}
              >
                Close
              </button>

              <div style={{ display: 'flex', gap: '10px' }}>
                {reviewProperty.status !== 'rejected' && (
                  <button
                    type="button"
                    className="admin-btn-reject"
                    style={{ padding: '9px 18px', fontSize: '0.88rem' }}
                    onClick={() => handleInitiateReject(reviewProperty)}
                  >
                    ✕ Reject Listing
                  </button>
                )}

                {reviewProperty.status !== 'approved' && (
                  <button
                    type="button"
                    className="admin-btn-approve"
                    style={{ padding: '9px 18px', fontSize: '0.88rem' }}
                    onClick={() => handleInitiateApprove(reviewProperty)}
                  >
                    ✓ Approve Listing
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          Moderation Action Confirmation Modal
          ===================================================================== */}
      {confirmModal && (
        <div
          className="modal-backdrop"
          onClick={handleCloseConfirm}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-confirm-title"
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '520px', padding: '28px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <span style={{ fontSize: '2.5rem' }}>
                {confirmModal.type === 'approve' ? '✅' : '⛔'}
              </span>
              <h3 id="modal-confirm-title" style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '8px' }}>
                {confirmModal.type === 'approve' ? 'Approve Accommodation Listing?' : 'Reject Accommodation Listing?'}
              </h3>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', textAlign: 'center', marginBottom: '20px', lineHeight: 1.6 }}>
              {confirmModal.type === 'approve' ? (
                <>
                  Are you sure you want to approve <strong>"{confirmModal.property.title}"</strong>?
                  Once approved, this listing will become immediately searchable and visible to campus students and faculty on the public site.
                </>
              ) : (
                <>
                  Are you sure you want to reject <strong>"{confirmModal.property.title}"</strong>?
                  This listing will be hidden from public discovery. The host will see the listing marked as rejected in their dashboard.
                </>
              )}
            </p>

            {/* Optional rejection reason input */}
            {confirmModal.type === 'reject' && (
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Rejection Reason / Internal Note (Optional):
                </label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="e.g. Incomplete photos, unverified contact number, or rent discrepancy..."
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  style={{ width: '100%', resize: 'vertical' }}
                  maxLength={500}
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', display: 'block', marginTop: '4px' }}>
                  Note: Logged for administrative audit. Persistent DB schema migration deferred.
                </span>
              </div>
            )}

            {/* Inline Action Error Alert */}
            {actionErrorMessage && (
              <div className="auth-alert-error" role="alert" style={{ marginBottom: '16px', fontSize: '0.85rem' }}>
                <span>⚠️</span>
                <span>{actionErrorMessage}</span>
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseConfirm}
                disabled={isSubmittingAction}
              >
                Cancel
              </button>

              <button
                type="button"
                className={confirmModal.type === 'approve' ? 'btn btn-primary' : 'btn'}
                style={confirmModal.type === 'reject' ? { background: '#ef4444', color: '#ffffff' } : {}}
                onClick={handleExecuteStatusUpdate}
                disabled={isSubmittingAction}
              >
                {isSubmittingAction
                  ? 'Updating Status...'
                  : confirmModal.type === 'approve'
                    ? 'Yes, Approve Listing'
                    : 'Yes, Reject Listing'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          User Profile Details Modal (Stage 8)
          ===================================================================== */}
      {viewUser && (
        <div
          className="modal-backdrop"
          onClick={handleCloseUserDetails}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-admin-user-title"
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '680px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.3rem' }}>👤</span>
                <div>
                  <h3 id="modal-admin-user-title" style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>
                    User Account Details
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    User ID #{viewUser.id} · Registered {formatDate(viewUser.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseUserDetails}
                aria-label="Close user modal"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="modal-body" style={{ overflowY: 'auto', padding: '24px' }}>
              {/* Profile Card Summary */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-md)',
                padding: '20px',
                marginBottom: '20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '14px'
              }}>
                <div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                    <span className="badge badge-teal" style={{ fontSize: '0.74rem' }}>
                      {ROLE_BADGE_LABELS[viewUser.role] || viewUser.role}
                    </span>
                    {viewUser.isActive ? (
                      <span className="badge badge-teal" style={{ background: 'rgba(16, 185, 129, 0.15)', borderColor: '#10b981', color: '#34d399', fontSize: '0.72rem' }}>
                        ● Active Account
                      </span>
                    ) : (
                      <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444', color: '#f87171', fontSize: '0.72rem' }}>
                        ○ Deactivated Account
                      </span>
                    )}
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '4px 0' }}>
                    {viewUser.fullName}
                  </h2>
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    {viewUser.email}
                  </div>
                </div>

                {isLoadingUserDetails && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--teal-300)' }}>
                    Refreshing details...
                  </span>
                )}
              </div>

              {/* Contact Information */}
              <div style={{
                background: 'rgba(59, 130, 246, 0.06)',
                border: '1px solid rgba(59, 130, 246, 0.2)',
                borderRadius: 'var(--radius-md)',
                padding: '16px 20px',
                marginBottom: '20px'
              }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#93c5fd', marginBottom: '10px' }}>
                  📞 Contact Details
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', fontSize: '0.85rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Primary Phone</span>
                    <strong>{viewUser.phone || 'Not provided'}</strong>
                  </div>
                  {viewUser.profile?.alternatePhone && (
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Alternate Phone</span>
                      <strong>{viewUser.profile.alternatePhone}</strong>
                    </div>
                  )}
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Email Verification</span>
                    <strong style={{ color: viewUser.isVerified ? 'var(--teal-400)' : 'var(--text-muted)' }}>
                      {viewUser.isVerified ? 'Verified' : 'Pending verification'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Role Affiliation Info */}
              {(viewUser.role === 'student' || viewUser.role === 'teacher') && (
                <div style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px 20px',
                  marginBottom: '20px'
                }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--teal-300)', marginBottom: '10px' }}>
                    🎓 Academic Affiliation
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>College / University</span>
                      <strong>{viewUser.profile?.collegeName || viewUser.affiliation || 'Not specified'}</strong>
                      {viewUser.profile?.collegeCity && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)' }}>
                          {viewUser.profile.collegeCity}{viewUser.profile?.collegeState ? `, ${viewUser.profile.collegeState}` : ''}
                        </div>
                      )}
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Department / Branch</span>
                      <strong>{viewUser.profile?.department || 'Not specified'}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>
                        {viewUser.role === 'student' ? 'Academic Year' : 'Designation'}
                      </span>
                      <strong>{viewUser.profile?.academicYearOrDesignation || 'Not specified'}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Campus ID Verified</span>
                      <strong style={{ color: viewUser.profile?.isCollegeVerified ? 'var(--teal-400)' : 'var(--text-muted)' }}>
                        {viewUser.profile?.isCollegeVerified ? 'Yes' : 'No'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {viewUser.role === 'room_owner' && (
                <div style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px 20px',
                  marginBottom: '20px'
                }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fbbf24', marginBottom: '10px' }}>
                    🏡 Host / Property Business Information
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', fontSize: '0.85rem' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Business / Entity Name</span>
                      <strong>{viewUser.profile?.businessName || 'Independent Landlord'}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.74rem' }}>Operating Address</span>
                      <strong>{viewUser.profile?.address || 'Not specified'}</strong>
                    </div>
                  </div>
                </div>
              )}

              {viewUser.role === 'admin' && (
                <div style={{
                  background: 'rgba(59, 130, 246, 0.1)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px 20px',
                  marginBottom: '20px'
                }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#93c5fd', marginBottom: '6px' }}>
                    🛡️ System Administrator
                  </h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                    This account possesses platform governance access, listing approval, review moderation, and user management authority.
                  </p>
                </div>
              )}

              {/* Activity & Platform Metrics */}
              {viewUser.counts && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '12px',
                  marginBottom: '20px'
                }}>
                  {viewUser.role === 'room_owner' && (
                    <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Properties Listed</span>
                      <p style={{ fontWeight: 800, fontSize: '1.25rem', margin: '4px 0 0', color: 'var(--teal-400)' }}>
                        {viewUser.counts.propertiesListed}
                      </p>
                    </div>
                  )}

                  <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Enquiries</span>
                    <p style={{ fontWeight: 800, fontSize: '1.25rem', margin: '4px 0 0', color: '#60a5fa' }}>
                      {viewUser.counts.enquiriesSent}
                    </p>
                  </div>

                  <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Reviews Submitted</span>
                    <p style={{ fontWeight: 800, fontSize: '1.25rem', margin: '4px 0 0', color: '#fbbf24' }}>
                      {viewUser.counts.reviewsSubmitted}
                    </p>
                  </div>
                </div>
              )}

              {/* Security & Audit Notice */}
              <div style={{
                background: 'rgba(20, 184, 166, 0.06)',
                border: '1px solid rgba(20, 184, 166, 0.2)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px 16px',
                fontSize: '0.76rem',
                color: 'var(--teal-300)',
                lineHeight: 1.5
              }}>
                🔒 <strong>Security Notice:</strong> In compliance with Nivasa Hub security standards, authentication tokens and password hashes are never retrieved or exposed in administrative inspection.
              </div>
            </div>

            {/* Modal Footer Controls */}
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseUserDetails}
              >
                Close
              </button>

              <div>
                {Number(viewUser.id) === Number(user?.id) ? (
                  <span
                    className="badge"
                    style={{
                      fontSize: '0.76rem',
                      padding: '6px 12px',
                      background: 'rgba(148, 163, 184, 0.12)',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border-medium)'
                    }}
                  >
                    Logged In Admin (Protected)
                  </span>
                ) : viewUser.isActive ? (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '8px 16px' }}
                    onClick={() => {
                      handleInitiateStatusChange(viewUser);
                    }}
                  >
                    Deactivate Account
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline-teal btn-sm"
                    style={{ padding: '8px 16px' }}
                    onClick={() => {
                      handleInitiateStatusChange(viewUser);
                    }}
                  >
                    Activate Account
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          User Status Change Confirmation Modal (Stage 8)
          ===================================================================== */}
      {userStatusModal && (
        <div
          className="modal-backdrop"
          onClick={handleCloseStatusModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-user-status-title"
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '520px', padding: '28px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <span style={{ fontSize: '2.5rem' }}>
                {userStatusModal.nextActive ? '✅' : '⛔'}
              </span>
              <h3 id="modal-user-status-title" style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '8px' }}>
                {userStatusModal.nextActive ? 'Activate User Account?' : 'Deactivate User Account?'}
              </h3>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', textAlign: 'center', marginBottom: '20px', lineHeight: 1.6 }}>
              {userStatusModal.nextActive ? (
                <>
                  Are you sure you want to activate the account for <strong>"{userStatusModal.user.fullName}"</strong> ({userStatusModal.user.email})?
                  Once activated, this user will regain full access to sign in, search accommodations, and submit listings or enquiries on Nivasa Hub.
                </>
              ) : (
                <>
                  Are you sure you want to deactivate the account for <strong>"{userStatusModal.user.fullName}"</strong> ({userStatusModal.user.email})?
                  Once deactivated, the user will be immediately blocked from signing in. All existing listings and records remain safely preserved in the database.
                </>
              )}
            </p>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseStatusModal}
                disabled={isSubmittingUserStatus}
              >
                Cancel
              </button>

              <button
                type="button"
                className={userStatusModal.nextActive ? 'btn btn-primary' : 'btn'}
                style={!userStatusModal.nextActive ? { background: '#ef4444', color: '#ffffff' } : {}}
                onClick={handleExecuteUserStatusChange}
                disabled={isSubmittingUserStatus}
              >
                {isSubmittingUserStatus
                  ? 'Updating Status...'
                  : userStatusModal.nextActive
                  ? 'Yes, Activate Account'
                  : 'Yes, Deactivate Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          Enquiry Inspection Modal (Stage 10)
          Non-impersonating administrative inspection view
          ===================================================================== */}
      {viewingEnquiry && (
        <div
          className="modal-backdrop"
          onClick={() => setViewingEnquiry(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-enquiry-inspect-title"
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '780px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.25rem' }}>📬</span>
                <div>
                  <h3 id="modal-enquiry-inspect-title" style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>
                    Enquiry Details #{viewingEnquiry.id}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Submitted on {formatDate(viewingEnquiry.created_at)}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {viewingEnquiry.status === 'pending' && (
                  <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--amber-400)', border: '1px solid rgba(245, 158, 11, 0.3)', padding: '5px 12px' }}>
                    ⏳ Pending
                  </span>
                )}
                {viewingEnquiry.status === 'responded' && (
                  <span className="badge badge-teal" style={{ padding: '5px 12px' }}>
                    💬 Responded
                  </span>
                )}
                {viewingEnquiry.status === 'accepted' && (
                  <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '5px 12px' }}>
                    ✅ Accepted
                  </span>
                )}
                {viewingEnquiry.status === 'rejected' && (
                  <span className="badge" style={{ background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185', border: '1px solid rgba(244, 63, 94, 0.35)', padding: '5px 12px' }}>
                    ❌ Declined
                  </span>
                )}
                {viewingEnquiry.status === 'closed' && (
                  <span className="badge" style={{ background: 'rgba(148, 163, 184, 0.12)', color: 'var(--text-muted)', border: '1px solid var(--border-medium)', padding: '5px 12px' }}>
                    🔒 Closed
                  </span>
                )}
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setViewingEnquiry(null)}
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="modal-body" style={{ overflowY: 'auto', padding: '24px' }}>
              {/* Context Cards: Student & Owner side-by-side */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '16px',
                marginBottom: '20px'
              }}>
                {/* Student Inquirer Card */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '1rem' }}>🎓</span>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--teal-300)' }}>Applicant / Inquirer</strong>
                  </div>
                  <div style={{ fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div><span style={{ color: 'var(--text-muted)' }}>Name:</span> <strong>{viewingEnquiry.student_name}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Email:</span> {viewingEnquiry.student_email}</div>
                    {viewingEnquiry.contact_phone && (
                      <div><span style={{ color: 'var(--text-muted)' }}>Contact Provided:</span> <strong style={{ color: 'var(--teal-400)' }}>{viewingEnquiry.contact_phone}</strong></div>
                    )}
                    {viewingEnquiry.student_phone && viewingEnquiry.student_phone !== viewingEnquiry.contact_phone && (
                      <div><span style={{ color: 'var(--text-muted)' }}>Profile Phone:</span> {viewingEnquiry.student_phone}</div>
                    )}
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Role:</span>{' '}
                      <span className="badge badge-teal" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                        {viewingEnquiry.student_role === 'teacher' ? 'Faculty' : 'Student'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Host / Owner Card */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '1rem' }}>🏠</span>
                    <strong style={{ fontSize: '0.9rem', color: '#60a5fa' }}>Property Host</strong>
                  </div>
                  <div style={{ fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div><span style={{ color: 'var(--text-muted)' }}>Name:</span> <strong>{viewingEnquiry.owner_name}</strong></div>
                    {viewingEnquiry.owner_business_name && (
                      <div><span style={{ color: 'var(--text-muted)' }}>Business:</span> {viewingEnquiry.owner_business_name}</div>
                    )}
                    <div><span style={{ color: 'var(--text-muted)' }}>Email:</span> {viewingEnquiry.owner_email || 'N/A'}</div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Phone:</span> {viewingEnquiry.owner_phone || 'Not provided'}</div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Owner ID:</span> <code>#{viewingEnquiry.owner_id}</code></div>
                  </div>
                </div>
              </div>

              {/* Property Details Snapshot */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-md)',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '1rem' }}>📍</span>
                  <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>Accommodation Reference</strong>
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
                  {viewingEnquiry.property_title}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Location: {viewingEnquiry.city}, {viewingEnquiry.state} · Rent: ₹{Number(viewingEnquiry.rent_monthly).toLocaleString('en-IN')}/mo · Status: {viewingEnquiry.property_status}
                </div>
              </div>

              {/* Enquiry Message */}
              <div style={{ marginBottom: '20px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '6px' }}>
                  Student Enquiry Message:
                </span>
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  borderLeft: '3px solid var(--teal-500)',
                  padding: '14px 18px',
                  borderRadius: '0 var(--radius-md) var(--radius-md) 0'
                }}>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                    {viewingEnquiry.message}
                  </p>
                </div>
              </div>

              {/* Host Response */}
              <div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '6px' }}>
                  Host Reply / Feedback:
                </span>
                {viewingEnquiry.owner_response ? (
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(20, 184, 166, 0.08) 0%, rgba(15, 23, 42, 0.7) 100%)',
                    border: '1px solid rgba(20, 184, 166, 0.3)',
                    borderRadius: 'var(--radius-md)',
                    padding: '14px 18px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.85rem', color: 'var(--teal-300)' }}>
                        ✓ Response from {viewingEnquiry.owner_name}
                      </strong>
                      {viewingEnquiry.updated_at && (
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {formatDate(viewingEnquiry.updated_at)}
                        </span>
                      )}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                      {viewingEnquiry.owner_response}
                    </p>
                  </div>
                ) : (
                  <div style={{
                    padding: '14px 18px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px dashed var(--border-medium)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.86rem',
                    color: 'var(--text-muted)'
                  }}>
                    ⏳ No reply recorded yet from host. Enquiry is pending review.
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setViewingEnquiry(null)}
              >
                Close Inspection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          Grievance Report Inspection & Resolution Modal (Stage 13)
          ===================================================================== */}
      {viewingReport && (
        <div
          className="modal-backdrop"
          onClick={() => setViewingReport(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-report-inspect-title"
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '780px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.25rem' }}>🚩</span>
                <div>
                  <h3 id="modal-report-inspect-title" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                    Grievance Report #{viewingReport.id}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Submitted on {formatDate(viewingReport.createdAt)}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {viewingReport.status === 'pending' && (
                  <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '5px 12px' }}>
                    ⏳ Pending Review
                  </span>
                )}
                {viewingReport.status === 'investigating' && (
                  <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.35)', padding: '5px 12px' }}>
                    🔍 Investigating
                  </span>
                )}
                {viewingReport.status === 'resolved' && (
                  <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '5px 12px' }}>
                    ✅ Resolved
                  </span>
                )}
                {viewingReport.status === 'dismissed' && (
                  <span className="badge" style={{ background: 'rgba(148, 163, 184, 0.12)', color: 'var(--text-muted)', border: '1px solid var(--border-medium)', padding: '5px 12px' }}>
                    ❌ Dismissed
                  </span>
                )}
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setViewingReport(null)}
                  aria-label="Close dialog"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="modal-body" style={{ overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Feedback messages */}
              {reportActionSuccess && (
                <div className="auth-alert-success" role="status">
                  <span>✓</span>
                  <span>{reportActionSuccess}</span>
                </div>
              )}
              {reportActionError && (
                <div className="auth-alert-error" role="alert">
                  <span>⚠️</span>
                  <span>{reportActionError}</span>
                </div>
              )}

              {/* Two-Column Metadata */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                {/* Reporter Card */}
                <div style={{
                  padding: '16px',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)'
                }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', fontWeight: 700 }}>
                    👤 Reporter Information
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.88rem' }}>
                    <div><span style={{ color: 'var(--text-muted)' }}>Name:</span> <strong>{viewingReport.reporterName || 'Anonymous Scholar'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Email:</span> {viewingReport.reporterEmail || 'N/A'}</div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Role:</span> <strong style={{ textTransform: 'capitalize' }}>{viewingReport.reporterRole || 'student'}</strong></div>
                  </div>
                </div>

                {/* Target Property Card */}
                <div style={{
                  padding: '16px',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)'
                }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', fontWeight: 700 }}>
                    🏠 Reported Subject
                  </div>
                  {viewingReport.propertyId ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.88rem' }}>
                      <div><span style={{ color: 'var(--text-muted)' }}>Property:</span> <strong>{viewingReport.propertyTitle || `Property #${viewingReport.propertyId}`}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Location:</span> {viewingReport.propertyCity || 'Campus Area'}</div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Property ID:</span> #{viewingReport.propertyId}</div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', paddingTop: '8px' }}>
                      🛡️ <strong>General Platform Grievance</strong>
                      <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
                        This report was filed regarding platform safety or general conduct rather than a single listing.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Grievance Category & Description */}
              <div style={{
                padding: '16px',
                background: 'rgba(220, 38, 38, 0.05)',
                border: '1px solid rgba(220, 38, 38, 0.2)',
                borderRadius: 'var(--radius-md)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.74rem', color: '#f87171', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                    Reported Violation Category:
                  </span>
                  <span className="badge" style={{ background: 'rgba(220, 38, 38, 0.2)', color: '#fca5a5', padding: '2px 8px', fontSize: '0.78rem' }}>
                    {REPORT_REASON_LABELS[viewingReport.reason] || viewingReport.reason}
                  </span>
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                  {viewingReport.description || 'No additional written details provided by reporter.'}
                </div>
              </div>

              {/* Administrative Resolution Form */}
              <form onSubmit={handleSaveReportStatus} style={{
                padding: '20px',
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
              }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--teal-300)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🛡️</span> Moderation Decision & Resolution Notes
                </div>

                {/* Status Selector */}
                <div>
                  <label htmlFor="report-status-select" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                    Resolution Status <span style={{ color: 'var(--teal-400)' }}>*</span>
                  </label>
                  <select
                    id="report-status-select"
                    value={reportStatusUpdateVal}
                    onChange={(e) => setReportStatusUpdateVal(e.target.value)}
                    className="form-control"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      fontSize: '0.88rem',
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: '1px solid var(--border-medium)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="pending">⏳ Pending (Awaiting Review)</option>
                    <option value="investigating">🔍 Investigating (Under Active Review)</option>
                    <option value="resolved">✅ Resolved (Action Taken & Verified)</option>
                    <option value="dismissed">❌ Dismissed (Invalid or Inapplicable)</option>
                  </select>
                </div>

                {/* Resolution Notes Textarea */}
                <div>
                  <label htmlFor="report-notes-textarea" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                    Resolution Notes <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Visible to reporter for transparency)</span>
                  </label>
                  <textarea
                    id="report-notes-textarea"
                    rows={4}
                    value={reportResolutionNotes}
                    onChange={(e) => setReportResolutionNotes(e.target.value)}
                    placeholder="Enter official resolution details, findings, actions taken (e.g., contacted landlord, listing corrected, user advised)..."
                    className="form-control"
                    maxLength={2000}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      fontSize: '0.88rem',
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: '1px solid var(--border-medium)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--text-primary)',
                      resize: 'vertical'
                    }}
                  />
                  <div style={{ textAlign: 'right', fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: '4px' }}>
                    {reportResolutionNotes.length} / 2000 characters
                  </div>
                </div>

                {/* Submit Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setViewingReport(null)}
                    disabled={isUpdatingReportStatus}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={isUpdatingReportStatus}
                    style={{ minWidth: '160px' }}
                  >
                    {isUpdatingReportStatus ? 'Saving Resolution...' : 'Save Resolution & Update'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
