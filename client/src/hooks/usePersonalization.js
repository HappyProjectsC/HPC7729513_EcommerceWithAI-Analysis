import { useState, useEffect, useContext, useMemo } from 'react';
import { PersonalizationContext } from '../components/personalization/PersonalizationProvider';

export const usePersonalization = () => {
  const context = useContext(PersonalizationContext);
  if (!context) {
    throw new Error('usePersonalization must be used within PersonalizationProvider');
  }
  
  // Memoize context values to prevent unnecessary re-renders
  return useMemo(() => context, [
    context.uiConfig,
    context.personalizationMode,
    context.userSegment,
    context.loading,
    context.uiReorganization,
    context.analysis,
  ]);
};

