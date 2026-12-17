import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import SearchForm from './components/SearchForm';
import RoleCards from './components/RoleCards';
import FeaturedListings from './components/FeaturedListings';
import HowItWorks from './components/HowItWorks';
import Footer from './components/Footer';
import PropertyModal from './components/PropertyModal';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import StudentDashboard from './pages/StudentDashboard';
import OwnerDashboard from './pages/OwnerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import FindAccommodationPage from './pages/FindAccommodationPage';
import HowItWorksPage from './pages/HowItWorksPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import {
  fetchHealthStatus,
  fetchPublicProperties,
  fetchSavedPropertyIds,
  savePropertyToFavorites,
  removePropertyFromFavorites,
  syncLocalFavorites
} from './services/api';
import { useAuth } from './context/AuthContext';

export default function App() {
  const { user } = useAuth();

  // Navigation view state: 'landing' | 'login' | 'register' | 'dashboard' | 'profile' | 'admin-dashboard'
  const [currentView, setCurrentView] = useState('landing');

  // Preselected role for registration ('student' | 'teacher' | 'room_owner')
  const [registrationInitialRole, setRegistrationInitialRole] = useState('student');

  const handleNavigate = useCallback((view, roleParam) => {
    if (roleParam) {
      setRegistrationInitialRole(roleParam);
    } else if (view === 'register' && !roleParam) {
      setRegistrationInitialRole('student');
    }
    setCurrentView(view);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {}
  }, []);

  // Backend health status state
  const [healthData, setHealthData] = useState(null);
  const [isHealthLoading, setIsHealthLoading] = useState(true);

  // Search and filter states (landing page)
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyType, setPropertyType] = useState('all');
  const [maxBudget, setMaxBudget] = useState('any');
  const [furnishing, setFurnishing] = useState('all');
  const [targetTenant, setTargetTenant] = useState('any');
  const [activeQuickTag, setActiveQuickTag] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Sorting state: 'newest' | 'rent_asc' | 'rent_desc'
  const [sortOption, setSortOption] = useState('newest');

  // Real database properties state
  const [publicProperties, setPublicProperties] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isPropertiesLoading, setIsPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Modal detail view state
  const [selectedPropertyModal, setSelectedPropertyModal] = useState(null);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimeoutRef = useRef(null);

  const showToast = useCallback((msg) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Database-Backed Saved Properties / Favourites (Step 3.7)
  const [savedPropertyIds, setSavedPropertyIds] = useState([]);
  const [savingPropertyIds, setSavingPropertyIds] = useState([]);

  // Fetch saved property IDs from MySQL and migrate legacy local favorites once authenticated
  const loadSavedIds = useCallback(async () => {
    if (!user || (user.role !== 'student' && user.role !== 'teacher')) {
      setSavedPropertyIds([]);
      return;
    }

    // Safe migration from existing local favourites (if any)
    try {
      const localStored = localStorage.getItem('nivasa_saved_properties');
      if (localStored) {
        const parsed = JSON.parse(localStored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const syncRes = await syncLocalFavorites(parsed);
          if (syncRes.success) {
            localStorage.removeItem('nivasa_saved_properties');
            if (syncRes.data?.syncedCount > 0) {
              showToast(`Synced ${syncRes.data.syncedCount} previously bookmarked local stays to your account!`);
            }
          }
        }
      }
    } catch (e) {
      console.error('Local favorites migration check error', e);
    }

    // Fetch verified saved IDs from MySQL
    try {
      const res = await fetchSavedPropertyIds();
      if (res.success && Array.isArray(res.data)) {
        setSavedPropertyIds(res.data);
      }
    } catch (err) {
      console.error('Error fetching saved property IDs', err);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadSavedIds();
  }, [loadSavedIds]);

  // Toggle favorite / bookmark with real backend persistence
  const handleToggleSave = useCallback(async (property) => {
    if (!property?.id) return;

    if (!user) {
      showToast('Please sign in with a Student or Faculty account to save accommodations.');
      return;
    }

    if (user.role !== 'student' && user.role !== 'teacher') {
      showToast(`Accounts with role "${user.role}" cannot bookmark student accommodations.`);
      return;
    }

    if (savingPropertyIds.includes(property.id)) return;

    const isAlreadySaved = savedPropertyIds.includes(property.id);

    setSavingPropertyIds(prev => [...prev, property.id]);

    try {
      if (isAlreadySaved) {
        const res = await removePropertyFromFavorites(property.id);
        if (res.success) {
          setSavedPropertyIds(prev => prev.filter(id => id !== property.id));
          showToast(`Removed "${property.title}" from your saved bookmarks.`);
        } else {
          showToast(res.message || 'Failed to remove from saved stays.');
        }
      } else {
        const res = await savePropertyToFavorites(property.id);
        if (res.success) {
          setSavedPropertyIds(prev => [...prev, property.id]);
          showToast(`Saved "${property.title}" to your personal bookmarks!`);
        } else {
          showToast(res.message || 'Failed to save stay to favorites.');
        }
      }
    } catch (err) {
      showToast(err.message || 'Error updating bookmark status.');
    } finally {
      setSavingPropertyIds(prev => prev.filter(id => id !== property.id));
    }
  }, [user, savedPropertyIds, savingPropertyIds, showToast]);

  // Recently Viewed Properties in localStorage
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const stored = localStorage.getItem('nivasa_recently_viewed');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const handleSelectProperty = useCallback((property) => {
    if (!property) return;
    setSelectedPropertyModal(property);

    // Record to recently viewed (deduplicated, non-sensitive summary, max 6 items)
    setRecentlyViewed((prev) => {
      const summaryItem = {
        id: property.id,
        title: property.title,
        city: property.city,
        state: property.state,
        rentMonthly: property.rentMonthly,
        primaryImageUrl: property.primaryImageUrl,
        propertyType: property.propertyType,
        collegeName: property.collegeName,
        distanceToCollegeKm: property.distanceToCollegeKm,
        viewedAt: Date.now()
      };
      const filtered = prev.filter((item) => item.id !== property.id);
      const updated = [summaryItem, ...filtered].slice(0, 6);
      try {
        localStorage.setItem('nivasa_recently_viewed', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save recently viewed to localStorage', e);
      }
      return updated;
    });
  }, []);

  const handleClearRecentlyViewed = useCallback(() => {
    setRecentlyViewed([]);
    try {
      localStorage.removeItem('nivasa_recently_viewed');
      showToast('Cleared recently viewed properties history.');
    } catch (e) {
      console.error(e);
    }
  }, [showToast]);

  // Poll backend health on initial load
  useEffect(() => {
    let isMounted = true;

    async function checkHealth() {
      setIsHealthLoading(true);
      const res = await fetchHealthStatus();
      if (isMounted) {
        if (res.success && res.data) {
          setHealthData(res.data);
        } else if (res.status === 'ok') {
          setHealthData(res);
        } else {
          setHealthData({
            status: 'offline',
            service: 'nivasa-hub-backend',
            database: {
              connected: false,
              message: res.error || 'Server unreachable'
            }
          });
        }
        setIsHealthLoading(false);
      }
    }

    checkHealth();

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch approved public properties from real MySQL database
  const loadPublicProperties = useCallback(async (paramsOverride = {}) => {
    setIsPropertiesLoading(true);
    setPropertiesError(null);

    const activePage = paramsOverride.page !== undefined ? paramsOverride.page : currentPage;
    const activeType = paramsOverride.property_type !== undefined
      ? paramsOverride.property_type
      : (propertyType !== 'all' ? propertyType : undefined);
    const activeSort = paramsOverride.sort !== undefined ? paramsOverride.sort : sortOption;

    const params = {
      page: activePage,
      limit: 4,
      search: searchQuery.trim() || undefined,
      property_type: activeType,
      max_rent: maxBudget !== 'any' ? maxBudget : undefined,
      furnishing: furnishing !== 'all' ? furnishing : undefined,
      target_tenant: targetTenant !== 'any' ? targetTenant : undefined,
      sort: activeSort,
      ...paramsOverride
    };

    try {
      const res = await fetchPublicProperties(params);
      if (res.success && Array.isArray(res.data)) {
        setPublicProperties(res.data);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      } else {
        const msg = res.message || 'Unable to load verified accommodation listings from server.';
        setPropertiesError(msg);
      }
    } catch (err) {
      setPropertiesError(err.message || 'Error communicating with database service.');
    } finally {
      setIsPropertiesLoading(false);
    }
  }, [currentPage, searchQuery, propertyType, maxBudget, furnishing, targetTenant, sortOption]);

  // Reactive query effect when search filters change (debounced for typing)
  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentPage(1);
      loadPublicProperties({ page: 1 });
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, propertyType, maxBudget, furnishing, targetTenant, sortOption]);

  // Handle page navigation
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    loadPublicProperties({ page: newPage });
    const el = document.getElementById('featured');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Category pill sync with propertyType
  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    setPropertyType(cat);
    setCurrentPage(1);
  };

  // Sorting change handler
  const handleSortChange = (newSort) => {
    setSortOption(newSort);
    setCurrentPage(1);
    loadPublicProperties({ page: 1, sort: newSort });
  };

  // Reset all filters to initial state
  const handleResetFilters = () => {
    setSearchQuery('');
    setPropertyType('all');
    setMaxBudget('any');
    setFurnishing('all');
    setTargetTenant('any');
    setActiveQuickTag('');
    setSelectedCategory('all');
    setSortOption('newest');
    setCurrentPage(1);
    showToast('Filters cleared.');
  };

  // Individual filter removals
  const handleRemoveSearchQuery = () => setSearchQuery('');
  const handleRemovePropertyType = () => {
    setPropertyType('all');
    setSelectedCategory('all');
  };
  const handleRemoveMaxBudget = () => setMaxBudget('any');
  const handleRemoveFurnishing = () => setFurnishing('all');
  const handleRemoveTargetTenant = () => setTargetTenant('any');
  const handleRemoveQuickTag = () => setActiveQuickTag('');

  // Render role-specific dashboard based on authenticated user
  const renderDashboard = () => {
    if (user?.role === 'room_owner') {
      return <OwnerDashboard onNavigate={handleNavigate} onSelectProperty={handleSelectProperty} />;
    }
    if (user?.role === 'admin') {
      return <AdminDashboard onNavigate={handleNavigate} />;
    }
    return (
      <StudentDashboard
        onNavigate={handleNavigate}
        onSelectProperty={handleSelectProperty}
        savedPropertyIds={savedPropertyIds}
        onToggleSave={handleToggleSave}
        onSavedIdsRefresh={loadSavedIds}
      />
    );
  };

  const isWorkspaceView = ['dashboard', 'admin-dashboard', 'owner-dashboard', 'student-dashboard'].includes(currentView);

  return (
    <div className="app-layout">
      {/* Top Navigation – Hidden in full-screen operational workspaces */}
      {!isWorkspaceView && (
        <Navbar
          healthData={healthData}
          isHealthLoading={isHealthLoading}
          currentView={currentView}
          onNavigate={handleNavigate}
        />
      )}

      <main style={{ flex: 1, minHeight: isWorkspaceView ? '100vh' : 'auto' }}>
        <div key={currentView} className="view-enter" style={{ minHeight: isWorkspaceView ? '100vh' : 'auto' }}>
        {/* View 1: Login View */}
        {currentView === 'login' && (
          <LoginPage onNavigate={handleNavigate} />
        )}

        {/* View 2: Registration View */}
        {currentView === 'register' && (
          <RegisterPage
            onNavigate={handleNavigate}
            initialRole={registrationInitialRole}
          />
        )}

        {/* View 3: Protected User Dashboard */}
        {currentView === 'dashboard' && (
          <ProtectedRoute onNavigate={handleNavigate}>
            {renderDashboard()}
          </ProtectedRoute>
        )}

        {/* View 4: Protected User Profile View */}
        {currentView === 'profile' && (
          <ProtectedRoute onNavigate={handleNavigate}>
            <ProfilePage onNavigate={handleNavigate} />
          </ProtectedRoute>
        )}

        {/* View 5: Protected Admin Dashboard */}
        {currentView === 'admin-dashboard' && (
          <ProtectedRoute allowedRoles={['admin']} onNavigate={handleNavigate}>
            <AdminDashboard onNavigate={handleNavigate} />
          </ProtectedRoute>
        )}

        {/* View 5b: Protected Owner Dashboard (Role-Restricted) */}
        {currentView === 'owner-dashboard' && (
          <ProtectedRoute allowedRoles={['room_owner']} onNavigate={handleNavigate}>
            <OwnerDashboard onNavigate={handleNavigate} onSelectProperty={handleSelectProperty} />
          </ProtectedRoute>
        )}

        {/* View 5c: Protected Student/Teacher Dashboard (Role-Restricted) */}
        {currentView === 'student-dashboard' && (
          <ProtectedRoute allowedRoles={['student', 'teacher']} onNavigate={handleNavigate}>
            <StudentDashboard
              onNavigate={handleNavigate}
              onSelectProperty={handleSelectProperty}
              savedPropertyIds={savedPropertyIds}
              onToggleSave={handleToggleSave}
              onSavedIdsRefresh={loadSavedIds}
            />
          </ProtectedRoute>
        )}

        {/* View 6: Public Dedicated Find Accommodation Page */}
        {currentView === 'find-accommodation' && (
          <FindAccommodationPage
            onNavigate={handleNavigate}
            onSelectProperty={handleSelectProperty}
            savedPropertyIds={savedPropertyIds}
            onToggleSave={handleToggleSave}
          />
        )}

        {/* View 7: Public Dedicated How It Works Page */}
        {currentView === 'how-it-works' && (
          <HowItWorksPage onNavigate={handleNavigate} />
        )}

        {/* View 8: Public Dedicated About Us Page */}
        {currentView === 'about' && (
          <AboutPage onNavigate={handleNavigate} />
        )}

        {/* View 9: Public Dedicated Contact Page */}
        {currentView === 'contact' && (
          <ContactPage onNavigate={handleNavigate} />
        )}

        {/* View 10: Public Landing Page */}
        {currentView === 'landing' && (
          <>
            <Hero />

            <SearchForm
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              propertyType={propertyType}
              setPropertyType={(t) => {
                setPropertyType(t);
                setSelectedCategory(t);
              }}
              maxBudget={maxBudget}
              setMaxBudget={setMaxBudget}
              furnishing={furnishing}
              setFurnishing={setFurnishing}
              targetTenant={targetTenant}
              setTargetTenant={setTargetTenant}
              activeQuickTag={activeQuickTag}
              setActiveQuickTag={setActiveQuickTag}
              onResetFilters={handleResetFilters}
              resultCount={pagination ? pagination.total : publicProperties.length}
              isLoading={isPropertiesLoading}
            />

            <RoleCards onNavigate={handleNavigate} />

            <FeaturedListings
              properties={publicProperties}
              pagination={pagination}
              isLoading={isPropertiesLoading}
              errorMessage={propertiesError}
              selectedCategory={selectedCategory}
              setSelectedCategory={handleCategoryChange}
              sortOption={sortOption}
              onSortChange={handleSortChange}
              // Active chips props
              searchQuery={searchQuery}
              onRemoveSearchQuery={handleRemoveSearchQuery}
              propertyType={propertyType}
              onRemovePropertyType={handleRemovePropertyType}
              maxBudget={maxBudget}
              onRemoveMaxBudget={handleRemoveMaxBudget}
              furnishing={furnishing}
              onRemoveFurnishing={handleRemoveFurnishing}
              targetTenant={targetTenant}
              onRemoveTargetTenant={handleRemoveTargetTenant}
              activeQuickTag={activeQuickTag}
              onRemoveQuickTag={handleRemoveQuickTag}
              // Actions
              onSelectProperty={handleSelectProperty}
              onResetFilters={handleResetFilters}
              onRetry={() => loadPublicProperties()}
              onPageChange={handlePageChange}
              // Favorites
              savedPropertyIds={savedPropertyIds}
              savingPropertyIds={savingPropertyIds}
              onToggleSave={handleToggleSave}
              onNavigate={handleNavigate}
              // Recently Viewed
              recentlyViewed={recentlyViewed}
              onClearRecentlyViewed={handleClearRecentlyViewed}
            />

            <HowItWorks />
          </>
        )}
        </div>
      </main>

      {/* Footer – Hidden in operational workspaces */}
      {!isWorkspaceView && <Footer onNavigate={handleNavigate} />}

      {/* Property Details Modal (Real database listing) */}
      <PropertyModal
        property={selectedPropertyModal}
        onClose={() => setSelectedPropertyModal(null)}
        onNavigate={handleNavigate}
      />

      {/* Subtle Toast Feedback Notification */}
      {toastMessage && (
        <div className="toast-notification" role="status" aria-live="polite">
          <span>🔔</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
