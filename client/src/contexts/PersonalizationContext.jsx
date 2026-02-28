import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';

export const PersonalizationContext = createContext();

export const PersonalizationProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const isAuthenticated = !!user && !!user.id;

  // CRITICAL FIX 1: Track current user ID to detect user changes and reset state
  const currentUserIdRef = useRef(null);

  const [uiConfig, setUiConfig] = useState({
    mode: 'default',
    userSegment: 'guest',
    priceSensitivity: 'medium',
    recommendations: {},
    isLoading: true,
    error: null
  });

  // CRITICAL FIX 2: Reset all personalization state when user changes or logs out  
  useEffect(() => {
    const newUserId = user?.id || null;

    // If user changed (login, logout, or switch), completely reset state
    if (currentUserIdRef.current !== newUserId) {
      console.log('[PersonalizationContext] User changed, resetting state', {
        prevUser: currentUserIdRef.current,
        newUser: newUserId
      });

      // Reset to default state
      setUiConfig({
        mode: 'default',
        userSegment: 'guest',
        priceSensitivity: 'medium',
        recommendations: {},
        isLoading: true,
        error: null
      });

      currentUserIdRef.current = newUserId;
    }
  }, [user?.id]);

  // Track user behavior
  const trackBehavior = async (action, data = {}) => {
    if (!isAuthenticated) return;

    try {
      await api.post('/enhanced-personalization/track', {
        action,
        ...data,
        timestamp: new Date().toISOString()
      });

      // Update local UI config optimistically
      updateUiOptimistically(action, data);

    } catch (error) {
      console.error('Error tracking behavior:', error);
    }
  };

  // Update UI optimistically based on user action
  const updateUiOptimistically = (action, data) => {
    setUiConfig(prev => {
      const newConfig = { ...prev };

      switch (action) {
        case 'view_product':
          // Update recently viewed
          newConfig.recentlyViewed = [
            { productId: data.productId, timestamp: new Date() },
            ...(newConfig.recentlyViewed || []).slice(0, 9)
          ];
          break;

        case 'add_to_cart':
          // Update cart count
          newConfig.cartCount = (newConfig.cartCount || 0) + (data.quantity || 1);
          break;

        case 'search':
          // Update search history
          newConfig.searchHistory = [
            { query: data.query, timestamp: new Date() },
            ...(newConfig.searchHistory || []).filter(
              (item, index, self) =>
                index === self.findIndex(t => t.query === item.query)
            ).slice(0, 4)
          ];
          break;
      }

      return newConfig;
    });
  };

  // Fetch user's personalization data
  const fetchPersonalizationData = async () => {
    // CRITICAL FIX 3: Verify authentication state before fetching
    if (!isAuthenticated || !user?.id) {
      try {
        const { data } = await api.get('/enhanced-personalization/ui-config/guest');
        setUiConfig(prev => ({
          ...prev,
          ...data,
          isLoading: false
        }));
      } catch (error) {
        console.error('Error fetching guest UI config:', error);
        setUiConfig(prev => ({
          ...prev,
          isLoading: false,
          error: 'Failed to load personalization data'
        }));
      }
      return;
    }

    setUiConfig(prev => ({ ...prev, isLoading: true }));

    try {
      // CRITICAL FIX 4: Fetch data scoped to current user only
      const { data } = await api.get('/enhanced-personalization/ui-config');

      // CRITICAL FIX 5: Verify response matches current user
      if (user?.id === currentUserIdRef.current) {
        setUiConfig(prev => ({
          ...prev,
          ...data,
          isLoading: false,
          error: null
        }));
      } else {
        console.warn('[PersonalizationContext] User changed during fetch, ignoring stale data');
      }
    } catch (error) {
      console.error('Error fetching UI config:', error);
      setUiConfig(prev => ({
        ...prev,
        isLoading: false,
        error: 'Failed to load personalization data'
      }));
    }
  };

  // Fetch recommendations
  const fetchRecommendations = async () => {
    if (!isAuthenticated || !user?.id) return;

    try {
      const { data } = await api.get('/enhanced-personalization/recommendations');

      // CRITICAL FIX 6: Only update if user hasn't changed
      if (user?.id === currentUserIdRef.current) {
        setUiConfig(prev => ({
          ...prev,
          recommendations: data.data || {}
        }));
      }
    } catch (error) {
      console.error('Error fetching recommendations:', error);
    }
  };

  // Initial data load
  useEffect(() => {
    // Don't fetch during auth loading or if user changed
    if (authLoading) return;

    fetchPersonalizationData();

    // Set up refresh interval
    const interval = setInterval(() => {
      fetchPersonalizationData();
      fetchRecommendations();
    }, 300000); // Refresh every 5 minutes

    return () => clearInterval(interval);
  }, [isAuthenticated, user?.id, authLoading]);

  // Fetch recommendations when user segment changes
  useEffect(() => {
    if (uiConfig.userSegment && isAuthenticated) {
      fetchRecommendations();
    }
  }, [uiConfig.userSegment, isAuthenticated]);

  return (
    <PersonalizationContext.Provider
      value={{
        ...uiConfig,
        trackBehavior,
        refreshData: fetchPersonalizationData
      }}
    >
      {children}
    </PersonalizationContext.Provider>
  );
};

export const usePersonalization = () => {
  const context = useContext(PersonalizationContext);
  if (!context) {
    throw new Error('usePersonalization must be used within a PersonalizationProvider');
  }
  return context;
};
