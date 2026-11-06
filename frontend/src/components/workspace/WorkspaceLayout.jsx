import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

/**
 * WorkspaceLayout – Stage 14 Multi-Role SaaS Shell
 * Powers separate operational workspaces for:
 * 1. Student / Teacher Portal
 * 2. Room Owner Portal
 * 3. Platform Admin Console
 */
export default function WorkspaceLayout({
  roleTitle = 'Workspace',
  navItems = [],
  activeTab,
  onTabChange,
  pageTitle,
  pageSubtitle,
  actions,
  onNavigate,
  children
}) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    if (onNavigate) onNavigate('landing');
  };

  const getInitial = (name) => {
    if (!name || typeof name !== 'string') return 'U';
    return name.trim().charAt(0).toUpperCase();
  };

  return (
    <div className="workspace-layout">
      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div
          className="workspace-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`workspace-sidebar ${sidebarOpen ? 'open' : ''}`}>
        {/* Brand Header */}
        <div className="workspace-sidebar-header">
          <div
            className="workspace-brand-wrap"
            onClick={() => onNavigate && onNavigate('landing')}
            title="Return to Public Home"
          >
            <div className="workspace-brand-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div className="workspace-brand-text">
              <span className="workspace-brand-title">Nivasa Hub</span>
              <span className="workspace-role-tag">{roleTitle}</span>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="workspace-nav">
          <div className="workspace-nav-section-title">Navigation Modules</div>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`workspace-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onTabChange(item.id);
                  setSidebarOpen(false);
                }}
                id={`nav-item-${item.id}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="workspace-nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge !== null && item.badge > 0 && (
                  <span className={`workspace-nav-badge ${item.badgeVariant || 'teal'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Card & Sign Out Footer */}
        <div className="workspace-sidebar-footer">
          <div className="workspace-user-card">
            <div className="workspace-user-avatar">
              {getInitial(user?.fullName)}
            </div>
            <div className="workspace-user-info">
              <span className="workspace-user-name">
                {user?.fullName || 'User'}
              </span>
              <span className="workspace-user-sub">
                {user?.email || 'Authenticated'}
              </span>
            </div>
            <button
              type="button"
              className="workspace-signout-btn"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="workspace-main">
        {/* Sticky Topbar */}
        <header className="workspace-topbar">
          <div className="workspace-topbar-left">
            <button
              type="button"
              className="workspace-mobile-toggle"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation drawer"
            >
              ☰
            </button>
            <div className="workspace-breadcrumbs">
              <h1 className="workspace-page-title">{pageTitle}</h1>
              {pageSubtitle && (
                <span className="workspace-page-subtitle">{pageSubtitle}</span>
              )}
            </div>
          </div>

          <div className="workspace-topbar-right">
            {actions}
            <button
              type="button"
              className="workspace-pill-link"
              onClick={() => onNavigate && onNavigate('landing')}
              title="View Public Campus Website"
            >
              <span>🌐</span> Public Site
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main className="workspace-body">
          {children}
        </main>
      </div>
    </div>
  );
}
