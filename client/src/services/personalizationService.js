import { useCallback } from 'react';
import api from './api.js';

export const personalizationService = {
  async getUIConfig(signal = null) {
    try {
      const response = await api.get('/personalization/ui-config', {
        signal, // Pass AbortSignal to axios
      });

      // CRITICAL FIX: Log with user ID for debugging cross-user issues
      console.log('[PersonalizationService] UI Config received:', {
        userId: response.data?.userId,
        hasAnalysis: !!response.data?.analysis,
        analysisMode: response.data?.analysis?.personalizationMode,
        configMode: response.data?.mode,
        userSegment: response.data?.analysis?.userSegment,
        timestamp: new Date().toISOString()
      });

      // SAFETY: Reject response if userId is missing (should never happen after backend fix)
      if (!response.data?.userId) {
        console.error('[PersonalizationService] CRITICAL: Backend response missing userId!');
        throw new Error('Invalid response: userId missing');
      }

      return response.data;
    } catch (error) {
      // Don't log abort errors (they're expected)
      if (error.name === 'AbortError' || error.name === 'CanceledError') {
        throw error;
      }
      console.error('[PersonalizationService] Error fetching UI config:', error);
      throw error;
    }
  },

  async getGuestUIConfig(signal = null) {
    try {
      const response = await api.get('/personalization/ui-config/guest', {
        signal,
      });
      console.log('[PersonalizationService] Guest config received:', {
        mode: response.data?.mode,
        segment: response.data?.segment,
        timestamp: new Date().toISOString()
      });
      return response.data;
    } catch (error) {
      if (error.name === 'AbortError' || error.name === 'CanceledError') {
        throw error;
      }
      console.error('[PersonalizationService] Error fetching guest config:', error);
      throw error;
    }
  },

  async trackBehavior(action, data = {}, userId = null) {
    try {
      const response = await api.post('/personalization/track', {
        action,
        ...data,
      });

      console.log(`[PersonalizationService] Behavior tracked for user:`, {
        userId: userId || 'current',
        action,
        hasUpdatedConfig: !!response.data?.uiConfig,
        newMode: response.data?.uiConfig?.analysis?.personalizationMode,
        timestamp: new Date().toISOString()
      });

      // CRITICAL FIX: Dispatch event with user ID to prevent cross-user updates
      window.dispatchEvent(new CustomEvent('behavior:changed', {
        detail: {
          action,
          data,
          response: response.data,
          userId: userId  // Include user ID in event
        }
      }));

      return response.data;
    } catch (error) {
      console.error('[PersonalizationService] Error tracking behavior:', error);
      // Don't throw - tracking failures shouldn't break the UI
      return null;
    }
  },

  async getRecommendations(page = 1, limit = 20, filters = {}) {
    const response = await api.get('/personalization/recommendations', {
      params: { page, limit, ...filters },
    });
    return response.data;
  },

  async getBehaviorData() {
    const response = await api.get('/personalization/behavior-data');
    return response.data;
  },
};
