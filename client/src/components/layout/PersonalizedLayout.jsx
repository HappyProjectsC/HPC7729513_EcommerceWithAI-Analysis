import { usePersonalization } from '../../hooks/usePersonalization';
import { BrandLayout } from './BrandLayout';
import { OfferLayout } from './OfferLayout';
import { PriceLayout } from './PriceLayout';
import { InteractionLayout } from './InteractionLayout';
import { ExplorationLayout } from './ExplorationLayout';
import { PremiumLayout } from './PremiumLayout';
import { ModeIndicator } from '../personalization/ModeIndicator';

export const PersonalizedLayout = ({ children }) => {
  const { personalizationMode, loading } = usePersonalization();

  // Show loading state while fetching config (prevents flash of wrong mode)
  if (loading || !personalizationMode) {
    return <div>Loading personalized experience...</div>;
  }

  const layoutComponent = (() => {
  switch (personalizationMode) {
    case 'brand':
      return <BrandLayout>{children}</BrandLayout>;
    case 'offer':
      return <OfferLayout>{children}</OfferLayout>;
    case 'price':
      return <PriceLayout>{children}</PriceLayout>;
    case 'interaction':
      return <InteractionLayout>{children}</InteractionLayout>;
    case 'exploration':
      return <ExplorationLayout>{children}</ExplorationLayout>;
    case 'premium':
      return <PremiumLayout>{children}</PremiumLayout>;
    default:
      // Fallback to exploration mode for unknown modes
      return <ExplorationLayout>{children}</ExplorationLayout>;
  }
  })();

  return (
    <>
      {layoutComponent}
      <ModeIndicator />
    </>
  );
};

