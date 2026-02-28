import { useState, useEffect } from 'react';
import { ProductCard } from './ProductCard';
import { BrandSection } from '../brand/BrandSection';
import { BrandOfferBlock } from '../brand/BrandOfferBlock';
import { personalizationService } from '../../services/personalizationService';
import api from '../../services/api';
import './ProductGrid.css';

export const BrandGrid = ({ products = [], uiReorganization = null }) => {
  const [behaviorData, setBehaviorData] = useState(null);
  const [offers, setOffers] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const [behaviorDataResult, offersResult] = await Promise.all([
            personalizationService.getBehaviorData().catch(() => null),
            api.get('/offers?active=true').catch(() => ({ data: { offers: [] } }))
          ]);
          setBehaviorData(behaviorDataResult);
          setOffers(offersResult?.data?.offers || []);
        }
      } catch (error) {
        if (error.response?.status !== 401) {
          console.error('Error fetching data:', error);
        }
      }
    };
    fetchData();
  }, []);

  const topBrands = behaviorData?.topBrands || [];
  const brandAffinity = behaviorData?.brandAffinity || {};
  
  // Group products by brand with priority based on affinity
  const groupedProducts = topBrands.length > 0
    ? topBrands.reduce((acc, { brand }) => {
        const brandProducts = products.filter(p => p.brand === brand);
        if (brandProducts.length > 0) {
          acc[brand] = {
            products: brandProducts,
            priority: brandAffinity[brand] || 0
          };
        }
        return acc;
      }, {})
    : {};

  const hasGroupedProducts = Object.keys(groupedProducts).length > 0;
  const otherProducts = hasGroupedProducts
    ? products.filter(p => !topBrands.some(({ brand }) => brand === p.brand))
    : products;

  // Sort brands by priority
  const sortedBrands = Object.entries(groupedProducts)
    .sort(([, a], [, b]) => b.priority - a.priority);

  return (
    <div className="product-grid product-grid-brand">
      {hasGroupedProducts ? (
        <>
          {sortedBrands.map(([brand, { products: brandProducts, priority }]) => {
            const brandOffers = offers.filter(o => 
              o.brandBindings?.includes(brand) || o.targetBrand === brand
            );
            const primaryOffer = brandOffers[0];

            return (
              <div key={brand}>
                {primaryOffer && (
                  <BrandOfferBlock
                    brand={brand}
                    products={brandProducts}
                    offer={primaryOffer}
                  />
                )}
                <BrandSection
                  brand={brand}
                  products={brandProducts}
                  priority={priority}
                />
              </div>
            );
          })}
          {otherProducts.length > 0 && (
            <BrandSection
              brand="Other Products"
              products={otherProducts}
              priority={0}
            />
          )}
        </>
      ) : (
        <div className="brand-products-grid">
          {products.map((product) => (
            <ProductCard key={product._id || product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};

