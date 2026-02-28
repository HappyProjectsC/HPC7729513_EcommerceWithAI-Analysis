import { usePersonalization } from '../../hooks/usePersonalization';
import { BrandGrid } from './BrandGrid';
import { OfferGrid } from './OfferGrid';
import { PriceGrid } from './PriceGrid';
import { ProductGrid } from './ProductGrid';

export const PersonalizedGrid = ({ products = [], uiReorganization = null }) => {
  const { personalizationMode } = usePersonalization();

  switch (personalizationMode) {
    case 'brand':
      return <BrandGrid products={products} uiReorganization={uiReorganization} />;
    case 'offer':
      return <OfferGrid products={products} uiReorganization={uiReorganization} />;
    case 'price':
      return <PriceGrid products={products} uiReorganization={uiReorganization} />;
    default:
      return <ProductGrid products={products} uiReorganization={uiReorganization} />;
  }
};

