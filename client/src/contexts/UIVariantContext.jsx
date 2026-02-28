import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';

export const UIVariantContext = createContext();

export const UIVariantProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [variant, setVariant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Generate CSS variables from variant styles
  const generateCSSVariables = (variantData) => {
    if (!variantData?.styling) return {};

    const { theme, typography } = variantData.styling;
    return {
      '--primary-color': theme?.primaryColor || '#2563eb',
      '--secondary-color': theme?.secondaryColor || '#4f46e5',
      '--bg-color': theme?.backgroundColor || '#ffffff',
      '--text-color': theme?.textColor || '#1f2937',
      '--border-radius': theme?.borderRadius || '0.5rem',
      '--box-shadow': theme?.boxShadow || '0 1px 3px 0 rgb(0 0 0 / 0.1)',
      '--font-family': typography?.fontFamily || 'system-ui, -apple-system, sans-serif',
      '--price-size': typography?.priceSize || '1.25rem',
      '--price-weight': typography?.priceWeight || 'bold',
    };
  };

  // Apply variant styles to document
  const applyVariantStyles = (variantData) => {
    const root = document.documentElement;
    const cssVars = generateCSSVariables(variantData);

    // Apply CSS variables
    Object.entries(cssVars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });

    // Apply layout classes
    if (variantData?.layout?.type) {
      root.classList.add(`layout-${variantData.layout.type}`);
    }

    // Add variant class
    if (variantData?.name) {
      root.classList.add(`variant-${variantData.name.toLowerCase().replace(/\s+/g, '-')}`);
    }
  };

  // Fetch UI variant for the current user
  const fetchUIVariant = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const response = await api.get('/api/ui-variants/current');

      if (response.data.success) {
        setVariant(response.data.data);
        applyVariantStyles(response.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch UI variant:', err);
      setError('Failed to load UI preferences');
    } finally {
      setLoading(false);
    }
  };

  // Apply variant when it changes
  useEffect(() => {
    if (variant) {
      applyVariantStyles(variant);
    }
  }, [variant]);

  // Fetch variant when user logs in/out
  useEffect(() => {
    fetchUIVariant();
  }, [isAuthenticated, user?._id]);

  // Context value
  const value = {
    variant,
    loading,
    error,
    refreshVariant: fetchUIVariant,
  };

  return (
    <UIVariantContext.Provider value={value}>
      {children}
    </UIVariantContext.Provider>
  );
};

export const useUIVariant = () => {
  const context = useContext(UIVariantContext);
  if (!context) {
    throw new Error('useUIVariant must be used within a UIVariantProvider');
  }
  return context;
};

export default UIVariantContext;
