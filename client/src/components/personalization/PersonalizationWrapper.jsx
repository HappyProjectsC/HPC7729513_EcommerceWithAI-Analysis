import React from 'react';
import { usePersonalization } from '../../contexts/PersonalizationContext';
import { BrandFocusedLayout } from './modes/BrandFocusedLayout';
import { OfferFocusedLayout } from './modes/OfferFocusedLayout';
import { PriceSensitiveLayout } from './modes/PriceSensitiveLayout';
import { DefaultLayout } from './modes/DefaultLayout';

export const PersonalizationWrapper = ({ children }) => {
  const { mode, userSegment, priceSensitivity } = usePersonalization();
  
  // Get layout component based on personalization mode
  const getLayoutComponent = () => {
    switch (mode) {
      case 'brand':
        return BrandFocusedLayout;
      case 'offer':
        return OfferFocusedLayout;
      case 'price':
        return PriceSensitiveLayout;
      default:
        return DefaultLayout;
    }
  };

  const Layout = getLayoutComponent();
  
  return (
    <Layout 
      userSegment={userSegment}
      priceSensitivity={priceSensitivity}
    >
      {children}
    </Layout>
  );
};
