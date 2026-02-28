import { usePersonalization } from '../../hooks/usePersonalization';
import { BrandHero } from './BrandHero';
import { OfferHero } from './OfferHero';
import { PriceHero } from './PriceHero';

export const PersonalizedHero = () => {
  const { personalizationMode } = usePersonalization();

  switch (personalizationMode) {
    case 'brand':
      return <BrandHero />;
    case 'offer':
      return <OfferHero />;
    case 'price':
      return <PriceHero />;
    default:
      return <OfferHero />;
  }
};



