import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  fetchCurrentUser,
  loginUser,
  registerUser,
  logoutUser,
  updateUserProfile as apiUpdateProfile
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Check existing session via HTTP-only cookie on application boot
  useEffect(() => {
    let isMounted = true;

    async function checkSession() {
      try {
        const res = await fetchCurrentUser();
        if (isMounted) {
          if (res.success && res.data?.user) {
            setUser(res.data.user);
          } else {
            setUser(null);
            if (typeof localStorage !== 'undefined') {
              localStorage.removeItem('nivasa_auth_token');
            }
          }
        }
      } catch (err) {
        if (isMounted) {
          setUser(null);
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('nivasa_auth_token');
          }
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    checkSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (credentials) => {
    setAuthError(null);
    const res = await loginUser(credentials);
    if (res.success && res.data?.user) {
      setUser(res.data.user);
      return { success: true, user: res.data.user };
    } else {
      const msg = res.message || 'Login failed. Please check your credentials.';
      const errors = Array.isArray(res.errors) && res.errors.length > 0 ? res.errors : [msg];
      setAuthError(msg);
      return { success: false, message: msg, errors };
    }
  };

  const register = async (payload) => {
    setAuthError(null);
    const res = await registerUser(payload);
    if (res.success && res.data?.user) {
      setUser(res.data.user);
      return { success: true, user: res.data.user };
    } else {
      const msg = res.message || 'Registration failed.';
      const errors = Array.isArray(res.errors) && res.errors.length > 0 ? res.errors : [msg];
      setAuthError(msg);
      return {
        success: false,
        message: msg,
        errors
      };
    }
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.warn('Logout API call failed:', err);
    } finally {
      setUser(null);
      setAuthError(null);
    }
  };

  const updateProfile = async (payload) => {
    setAuthError(null);
    const res = await apiUpdateProfile(payload);
    if (res.success && res.data?.profile) {
      setUser(res.data.profile);
      return { success: true, profile: res.data.profile };
    } else {
      const msg = res.message || 'Profile update failed.';
      setAuthError(msg);
      return { success: false, message: msg };
    }
  };

  const clearError = () => setAuthError(null);

  const value = {
    user,
    loading,
    error: authError,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    updateProfile,
    clearError
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
