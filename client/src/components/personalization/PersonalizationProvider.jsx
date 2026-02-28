import { createContext, useState, useEffect, useRef, useCallback } from 'react';
import { useUIConfig } from '../../hooks/useUIConfig';
import { useAuth } from '../../hooks/useAuth';

export const PersonalizationContext = createContext(null);

// CRITICAL FIX: REMOVE GLOBAL CACHE - it was shared between all users!
// Cache is now per-component instance (per user session)

export const PersonalizationProvider = ({ children }) => {
  const { uiConfig, loading, refreshConfig } = useUIConfig();
  const { user } = useAuth();

  // CRITICAL FIX: User-specific cache stored in ref (not shared globally)
  const configCacheRef = useRef({
    data: null,
    timestamp: null,
    userId: null,  // Track which user this cache belongs to
    ttl: 3000
  });

  // CRITICAL FIX: Initialize from analysis.personalizationMode, not uiConfig.mode
  // Don't set a default mode initially - wait for server to provide the actual persisted mode
  const [currentMode, setCurrentMode] = useState(() => {
    return uiConfig?.analysis?.personalizationMode || uiConfig?.mode || null;
  });

  const [isTransitioning, setIsTransitioning] = useState(false);
  const pollingIntervalRef = useRef(null);
  const modeTransitionTimeoutRef = useRef(null);

  // CRITICAL FIX: Track last mode from analysis
  // Initialize as null to wait for server response
  const lastModeRef = useRef(uiConfig?.analysis?.personalizationMode || uiConfig?.mode || null);

  // Debounced mode switching to prevent flickering
  const debouncedModeSwitch = useCallback((newMode) => {
    if (modeTransitionTimeoutRef.current) {
      clearTimeout(modeTransitionTimeoutRef.current);
    }

    modeTransitionTimeoutRef.current = setTimeout(() => {
      if (lastModeRef.current !== newMode) {
        console.log(`[PersonalizationProvider] Mode changing for user ${user?.id}: ${lastModeRef.current} → ${newMode}`);
        setIsTransitioning(true);
        setCurrentMode(newMode);
        lastModeRef.current = newMode;

        // Add transition animation class
        document.body.classList.add('ui-mode-transitioning');
        document.body.setAttribute('data-ui-mode', newMode);
        document.body.setAttribute('data-user-id', user?.id || 'guest'); // Track user in DOM

        // Remove transition class after animation completes
        setTimeout(() => {
          setIsTransitioning(false);
          document.body.classList.remove('ui-mode-transitioning');
        }, 300);
      }
    }, 500); // 500ms debounce
  }, [user?.id]);

  // CRITICAL FIX: User-specific cached config fetch with TTL
  const fetchConfigWithCache = useCallback(async (silent = false) => {
    const now = Date.now();
    const currentUserId = user?.id || null;
    const cache = configCacheRef.current;

    // CRITICAL FIX: Only use cache if it belongs to the SAME user
    if (cache.data &&
      cache.timestamp &&
      cache.userId === currentUserId &&  // ← User match check
      (now - cache.timestamp) < cache.ttl) {
      console.log(`[PersonalizationProvider] Using cached config for user: ${currentUserId}`);
      return cache.data;
    }

    try {
      const config = await refreshConfig(silent);

      // CRITICAL FIX: STRICT VALIDATION - Reject config if userId mismatch detected
      if (config && config.userId) {
        if (config.userId !== currentUserId) {
          console.error('[PersonalizationProvider] SECURITY: Config userId mismatch - REJECTING!', {
            configUser: config.userId,
            currentUser: currentUserId,
            timestamp: new Date().toISOString()
          });
          // Don't cache wrong user's data - return null to force re-fetch
          return null;
        }
      } else if (config && currentUserId) {
        // Backend should always send userId - if missing, it's suspicious
        console.warn('[PersonalizationProvider] Backend response missing userId field!', {
          currentUser: currentUserId,
          hasAnalysis: !!config.analysis
        });
      }

      // CRITICAL FIX: Store in cache with user ID ONLY if validation passed
      configCacheRef.current = {
        data: config,
        timestamp: now,
        userId: currentUserId,
        ttl: 3000
      };

      console.log('[PersonalizationProvider] Config fetched & validated for user:', {
        userId: currentUserId,
        analysisMode: config?.analysis?.personalizationMode,
        configMode: config?.mode,
        userSegment: config?.analysis?.userSegment,
        timestamp: new Date().toISOString()
      });

      return config;
    } catch (error) {
      // Don't log abort errors (they're from user switching)
      if (error.name === 'AbortError' || error.name === 'CanceledError') {
        console.log('[PersonalizationProvider] Request cancelled (user switch in progress)');
        return null;
      }
      
      console.error('[PersonalizationProvider] Error fetching config:', error);

      // CRITICAL FIX: Only return cached data if it belongs to THIS user
      if (cache.userId === currentUserId) {
        return cache.data;
      }
      return null;
    }
  }, [refreshConfig, user?.id]);

  // CRITICAL FIX: Reset cache when user changes
  useEffect(() => {
    const currentUserId = user?.id || null;

    // If user changed, invalidate cache and immediately re-fetch
    if (configCacheRef.current.userId !== currentUserId) {
      console.log('[PersonalizationProvider] User changed, force cache clear + immediate re-fetch:', {
        previousUser: configCacheRef.current.userId,
        currentUser: currentUserId,
        timestamp: new Date().toISOString()
      });

      // CRITICAL FIX: Complete cache wipe
      configCacheRef.current = {
        data: null,
        timestamp: null,
        userId: currentUserId,
        ttl: 3000
      };

      // FIXED: Don't reset mode - let loading state show until actual mode is fetched from server
      // This prevents the flash of wrong UI mode on page refresh
      // The server will return the user's actual persisted mode
      setCurrentMode(null); // null = loading state
      lastModeRef.current = null;

      // CRITICAL FIX: Immediately fetch fresh config (non-silent to show loading)
      fetchConfigWithCache(false);
    }
  }, [user?.id, fetchConfigWithCache]);

  useEffect(() => {
    if (user) {
      // Initial config fetch (show loading)
      fetchConfigWithCache(false);

      // Adaptive polling: more frequent after behavior changes
      let pollInterval = 5000; // Default 5 seconds for real-time updates
      let rapidPollCount = 0;

      const poll = async () => {
        await fetchConfigWithCache(true); // Silent polling

        // After significant actions, poll more frequently for 1 minute
        if (rapidPollCount > 0) {
          rapidPollCount--;
          pollInterval = 2000; // 2 seconds during rapid polling
        } else {
          pollInterval = 5000; // Back to 5 seconds
        }
      };

      // Start polling
      const startPolling = () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }
        pollingIntervalRef.current = setInterval(poll, pollInterval);
      };

      startPolling();

      // Listen for behavior change events
      const handleBehaviorChange = (e) => {
        // CRITICAL FIX: Only respond to events for THIS user
        const eventUserId = e.detail?.userId || user?.id;
        if (eventUserId && eventUserId !== user?.id) {
          console.log('[PersonalizationProvider] Ignoring event for different user:', eventUserId);
          return;
        }

        // Only log in development
        if (import.meta.env.DEV) {
          console.log('[PersonalizationProvider] Behavior changed, refreshing config');
        }
        
        // REDUCED: Only do 3 rapid polls at 10-second intervals (30 seconds total)
        rapidPollCount = 3;
        pollInterval = 10000; // 10 seconds instead of 2
        startPolling();

        // CRITICAL FIX: Invalidate cache for THIS user only
        if (configCacheRef.current.userId === user?.id) {
          configCacheRef.current.timestamp = null;
        }

        // Immediately fetch new config (silent update)
        fetchConfigWithCache(true);
      };

      window.addEventListener('behavior:changed', handleBehaviorChange);

      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }
        if (modeTransitionTimeoutRef.current) {
          clearTimeout(modeTransitionTimeoutRef.current);
        }
        window.removeEventListener('behavior:changed', handleBehaviorChange);
      };
    } else {
      // For guest users, use guest config (show loading)
      fetchConfigWithCache(false);
    }
  }, [user?.id, fetchConfigWithCache]);

  // CRITICAL FIX: Update current mode when analysis.personalizationMode changes
  useEffect(() => {
    // Priority: analysis.personalizationMode > mode
    // STRICT VALIDATION: Reject if userId is missing OR mismatched
    if (user && (!uiConfig?.userId || uiConfig.userId !== user.id)) {
      console.warn('[PersonalizationProvider] Config rejected: userId mismatch or missing', {
        expectedUser: user.id,
        receivedUserId: uiConfig?.userId
      });
      return;
    }

    const newMode = uiConfig?.analysis?.personalizationMode || uiConfig?.mode;

    if (newMode && newMode !== currentMode) {
      console.log('[PersonalizationProvider] uiConfig changed, updating mode for user:', {
        userId: user?.id,
        from: currentMode,
        to: newMode,
        source: uiConfig?.analysis?.personalizationMode ? 'analysis' : 'config'
      });
      debouncedModeSwitch(newMode);
    }
  }, [uiConfig?.analysis?.personalizationMode, uiConfig?.mode, currentMode, debouncedModeSwitch, user?.id, uiConfig?.userId]);

  // Get user segment from analysis first (most accurate), then fallback to uiConfig.segment, then determine from user state
  // STRICT VALIDATION: Reject config if userId is missing OR mismatched
  const validatedConfig = (user && (!uiConfig?.userId || uiConfig.userId !== user.id)) ? null : uiConfig;
  const userSegment = validatedConfig?.analysis?.userSegment || validatedConfig?.segment || (user ? 'exploratory' : 'guest');

  const value = {
    uiConfig: validatedConfig,
    loading: loading,
    refreshConfig: fetchConfigWithCache,
    userSegment: userSegment,
    personalizationMode: currentMode, // This is now correctly sourced from analysis
    isTransitioning,
    uiReorganization: validatedConfig?.uiReorganization || null,
    analysis: validatedConfig?.analysis || null,
    currentUserId: user?.id || null, // Expose user ID for debugging
  };

  return (
    <PersonalizationContext.Provider value={value}>
      {children}
    </PersonalizationContext.Provider>
  );
};
