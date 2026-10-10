import React, { useState, useEffect, useMemo } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import SearchForm from './components/SearchForm';
import RoleCards from './components/RoleCards';
import FeaturedListings from './components/FeaturedListings';
import HowItWorks from './components/HowItWorks';
import Footer from './components/Footer';
import PropertyModal from './components/PropertyModal';
import { DEMO_PROPERTIES } from './utils/demoData';
import { fetchHealthStatus } from './services/api';

export default function App() {
  // Backend health status state
  const [healthData, setHealthData] = useState(null);
  const [isHealthLoading, setIsHealthLoading] = useState(true);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyType, setPropertyType] = useState('all');
  const [maxBudget, setMaxBudget] = useState('any');
  const [activeQuickTag, setActiveQuickTag] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPropertyModal, setSelectedPropertyModal] = useState(null);

  // Poll backend health on initial load
  useEffect(() => {
    let isMounted = true;

    async function checkHealth() {
      setIsHealthLoading(true);
      const res = await fetchHealthStatus();
      if (isMounted) {
        if (res.success) {
          setHealthData(res.data);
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

  // Sync category pill with dropdown if user switches category
  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    if (cat !== 'all') {
      setPropertyType(cat);
    } else {
      setPropertyType('all');
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setPropertyType('all');
    setMaxBudget('any');
    setActiveQuickTag('');
    setSelectedCategory('all');
  };

  // Reactive filtering of demo accommodation items
  const filteredProperties = useMemo(() => {
    return DEMO_PROPERTIES.filter((prop) => {
      // 1. Text search on college name, title, or location
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesQuery =
          prop.collegeName.toLowerCase().includes(q) ||
          prop.title.toLowerCase().includes(q) ||
          prop.locationArea.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      // 2. Accommodation Type Filter
      const activeType = propertyType !== 'all' ? propertyType : selectedCategory;
      if (activeType !== 'all' && prop.propertyType !== activeType) {
        return false;
      }

      // 3. Maximum Budget Filter
      if (maxBudget !== 'any') {
        const budgetLimit = Number(maxBudget);
        if (prop.rentMonthly > budgetLimit) return false;
      }

      // 4. Quick tag filter
      if (activeQuickTag) {
        if (activeQuickTag.includes('Walking Distance')) {
          if (!prop.distanceToCollege.includes('meters') && !prop.distanceToCollege.includes('300') && !prop.distanceToCollege.includes('450')) {
            return false;
          }
        } else if (activeQuickTag.includes('Meals')) {
          const hasMeals = prop.amenities.some(a => a.toLowerCase().includes('meal'));
          if (!hasMeals) return false;
        } else if (activeQuickTag.includes('Faculty')) {
          if (prop.targetTenant !== 'teacher_only' && prop.targetTenant !== 'any') {
            return false;
          }
        } else if (activeQuickTag.includes('Under ₹6,000')) {
          if (prop.rentMonthly > 6000) return false;
        } else if (activeQuickTag.includes('Attached Washroom')) {
          const hasWashroom = prop.amenities.some(a => a.toLowerCase().includes('washroom'));
          if (!hasWashroom) return false;
        }
      }

      return true;
    });
  }, [searchQuery, propertyType, selectedCategory, maxBudget, activeQuickTag]);

  return (
    <div className="app-layout">
      {/* Top Navigation */}
      <Navbar healthData={healthData} isHealthLoading={isHealthLoading} />

      <main>
        {/* Hero Section */}
        <Hero />

        {/* Search & Quick Filters */}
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
          activeQuickTag={activeQuickTag}
          setActiveQuickTag={setActiveQuickTag}
          onResetFilters={handleResetFilters}
          resultCount={filteredProperties.length}
        />

        {/* Roles Presentation */}
        <RoleCards />

        {/* Featured Sample Listings */}
        <FeaturedListings
          properties={filteredProperties}
          selectedCategory={selectedCategory}
          setSelectedCategory={handleCategoryChange}
          onSelectProperty={setSelectedPropertyModal}
          onResetFilters={handleResetFilters}
        />

        {/* How It Works Workflow */}
        <HowItWorks />
      </main>

      {/* Footer */}
      <Footer />

      {/* Property Details Modal */}
      <PropertyModal
        property={selectedPropertyModal}
        onClose={() => setSelectedPropertyModal(null)}
      />
    </div>
  );
}
