import { useState, useEffect, useCallback, useRef } from 'react';
import { personalizationService } from '../services/personalizationService';
import { useAuth } from './useAuth';

export const useUIConfig = () => {
  const [uiConfig, setUIConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { user } = useAuth();
  
  // CRITICAL FIX: AbortController to cancel pending requests
  const abortControllerRef = useRef(null);

  // Removed automatic fetching to prevent race conditions with PersonalizationProvider
  // Data fetching is now controlled by PersonalizationProvider calling refreshConfig

  const refreshConfig = useCallback(async (silent = false) => {
    try {
      // Cancel any pending request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      // Create new AbortController for this request
      abortControllerRef.current = new AbortController();
      
      if (!silent) setLoading(true);
      const config = user
        ? await personalizationService.getUIConfig(abortControllerRef.current.signal)
        : await personalizationService.getGuestUIConfig(abortControllerRef.current.signal);
      
      setUIConfig(config);
      setError(null);
      console.log(`[useUIConfig] Config loaded for user: ${user?.id || 'guest'}`);
    } catch (err) {
      // Ignore abort errors (they're expected when switching users)
      if (err.name === 'AbortError' || err.name === 'CanceledError') {
        console.log(`[useUIConfig] Request cancelled (user switch)`);
        return;
      }
      
      console.error('[useUIConfig] Error refreshing UI config:', err);
      setError(err.message);
      // Fallback to guest config on error
      try {
        const guestConfig = await personalizationService.getGuestUIConfig();
        setUIConfig(guestConfig);
      } catch (guestErr) {
        console.error('[useUIConfig] Error fetching guest fallback:', guestErr);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  // Reset config when user changes to prevent stale data
  useEffect(() => {
    console.log(`[useUIConfig] User changed to: ${user?.id || 'guest'}`);
    setUIConfig(null);
    setLoading(true);
    
    // Cleanup: cancel any pending requests on unmount or user change
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        console.log(`[useUIConfig] Cleanup: Cancelled pending requests`);
      }
    };
  }, [user?.id]);

  return { uiConfig, loading, error, refreshConfig };
};

