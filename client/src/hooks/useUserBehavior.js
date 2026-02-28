import { useCallback, useRef } from 'react';
import { personalizationService } from '../services/personalizationService';
import { useAuth } from './useAuth';

export const useUserBehavior = () => {
  const { user } = useAuth();
  const trackedViews = useRef(new Set());
  const viewTimeoutRef = useRef(null);
  const dwellTimeTrackers = useRef(new Map()); // Track dwell time per product
  const trackingQueue = useRef(new Map()); // Queue for debouncing tracking requests
  const trackingBatchTimeout = useRef(null);

  // Batch and debounce tracking requests to avoid rate limiting
  const queueTrackingRequest = useCallback((action, data) => {
    // CRITICAL FIX: Ensure user exists before tracking
    if (!user) return;

    const key = `${action}-${data.productId || data.query || 'other'}`;
    const userId = user.id; // Capture current user ID

    trackingQueue.current.set(key, { action, data, userId, timestamp: Date.now() });

    // Clear existing timeout
    if (trackingBatchTimeout.current) {
      clearTimeout(trackingBatchTimeout.current);
    }

    // Process queue after 300ms of inactivity (debounce)
    trackingBatchTimeout.current = setTimeout(() => {
      const queue = Array.from(trackingQueue.current.values());
      trackingQueue.current.clear();

      // Process each queued request (fire and forget)
      queue.forEach(({ action, data, userId }) => {
        // CRITICAL FIX: Pass userId to service
        personalizationService.trackBehavior(action, data, userId).catch(() => {
          // Silently ignore errors - rate limiting and auth errors are expected
        });
      });
    }, 300);
  }, [user]); // Add user dependency

  // Track view with dwell time measurement
  const trackView = useCallback(async (productId, elementRef = null) => {
    if (!productId) return;

    // Don't track if user is not authenticated
    if (!user) return;

    // If already tracking this product, don't start a new tracker
    if (dwellTimeTrackers.current.has(productId)) {
      return;
    }

    const startTime = Date.now();
    dwellTimeTrackers.current.set(productId, { startTime, elementRef });

    // Track initial view (debounced to avoid rate limiting)
    if (!trackedViews.current.has(productId)) {
      trackedViews.current.add(productId);
      // Use debounced queue instead of immediate API call
      queueTrackingRequest('view', { productId });
    }

    // CRITICAL FIX: Debounce config refresh so layout reacts within ~2s of new views
    if (viewTimeoutRef.current) {
      clearTimeout(viewTimeoutRef.current);
    }
    viewTimeoutRef.current = setTimeout(() => {
      // Hint personalization to check for a possible mode change
      console.log('[useUserBehavior] Dispatching behavior:changed event after view');
      window.dispatchEvent(new CustomEvent('behavior:changed', {
        detail: { action: 'view', productId, userId: user.id } // CRITICAL FIX: Include userId
      }));
    }, 2000);
  }, [user, queueTrackingRequest]);

  const trackSearch = useCallback(async (query) => {
    if (!user) return;

    try {
      // CRITICAL FIX: Pass userId
      await personalizationService.trackBehavior('search', { query }, user.id);
      console.log(`[useUserBehavior] Search tracked: "${query}"`);
      // Trigger config refresh on search
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('behavior:changed', {
          detail: { action: 'search', query, userId: user.id } // CRITICAL FIX: Include userId
        }));
      }, 1000);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking search:', error);
    }
  }, [user]);

  const trackCategoryEngagement = useCallback(async (category, timeSpent = 0) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('categoryEngagement', {
        category,
        timeSpent
      }, user.id);
      console.log(`[useUserBehavior] Category engagement tracked: ${category}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking category engagement:', error);
    }
  }, [user]);

  const trackAddToWishlist = useCallback(async (productId) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('addToWishlist', { productId }, user.id);
      console.log(`[useUserBehavior] Wishlist add tracked: ${productId}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking wishlist:', error);
    }
  }, [user]);

  const trackRemoveFromWishlist = useCallback(async (productId) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('removeFromWishlist', { productId }, user.id);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking wishlist removal:', error);
    }
  }, [user]);

  const trackOrder = useCallback(async (productId, price, brand) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('order', { productId, price, brand }, user.id);
      console.log(`[useUserBehavior] Order tracked: ${productId}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking order:', error);
    }
  }, [user]);

  const trackPriceFilter = useCallback(async (minPrice, maxPrice) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('priceFilter', { minPrice, maxPrice }, user.id);
      console.log(`[useUserBehavior] Price filter tracked: ${minPrice}-${maxPrice}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking price filter:', error);
    }
  }, [user]);

  const trackBrandFilter = useCallback(async (brand) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('brandFilter', { brand }, user.id);
      console.log(`[useUserBehavior] Brand filter tracked: ${brand}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking brand filter:', error);
    }
  }, [user]);

  const trackClickPattern = useCallback(async (clickType, productId) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('clickPattern', { clickType, productId }, user.id);
      // Don't refresh on every click to avoid too many updates
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking click pattern:', error);
    }
  }, [user]);

  const trackScrollDepth = useCallback(async (depth) => {
    if (!user) return;

    try {
      await personalizationService.trackBehavior('scrollDepth', { depth }, user.id);
      // Don't refresh on scroll depth changes
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429) {
        return;
      }
      console.error('Error tracking scroll depth:', error);
    }
  }, [user]);

  const trackCartAction = useCallback(async (action, productId, quantity = 1) => {
    if (!user) return;
    try {
      await personalizationService.trackBehavior(`cart-${action}`, { productId, quantity }, user.id);
      console.log(`[useUserBehavior] Cart action tracked: ${action}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429 || error.response?.status === 500) {
        // Silently handle these errors
      } else {
        console.error('Error tracking cart action:', error);
      }
    }
  }, [user]);

  const trackSortChange = useCallback(async (sortType) => {
    if (!user) return;
    try {
      await personalizationService.trackBehavior('sort-change', { sortType }, user.id);
      console.log(`[useUserBehavior] Sort change tracked: ${sortType}`);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 429 || error.response?.status === 500) {
        // Silently handle these errors
      } else {
        console.error('Error tracking sort change:', error);
      }
    }
  }, [user]);

  const stopTrackingDwellTime = useCallback((productId) => {
    const tracker = dwellTimeTrackers.current.get(productId);
    if (tracker?.observer) {
      tracker.observer.disconnect();
    }
    dwellTimeTrackers.current.delete(productId);
  }, []);

  return {
    trackView,
    trackSearch,
    trackAddToWishlist,
    trackRemoveFromWishlist,
    trackOrder,
    stopTrackingDwellTime,
    trackCategoryEngagement,
    trackPriceFilter,
    trackBrandFilter,
    trackClickPattern,
    trackScrollDepth,
    trackCartAction,
    trackSortChange,
  };
};
