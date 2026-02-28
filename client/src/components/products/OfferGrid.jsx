import { useState, useEffect } from 'react';
import { ProductCard } from './ProductCard';
import { FlashSaleBanner } from '../offers/FlashSaleBanner';
import { DealHighlights } from '../offers/DealHighlights';
import { OfferBlock } from '../offers/OfferBlock';
import { personalizationService } from '../../services/personalizationService';
import api from '../../services/api';
import './ProductGrid.css';

export const OfferGrid = ({ products = [], uiReorganization = null }) => {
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

  // Sort products by discount percentage
  const productsWithDiscounts = products.map(product => {
    const discountedPrice = product.offer?.discountedPrice || product.price;
    const originalPrice = product.originalPrice || product.price;
    const hasDiscount = product.offer && discountedPrice < originalPrice;
    const discountPercent = hasDiscount
      ? Math.round(((originalPrice - discountedPrice) / originalPrice) * 100)
      : 0;
    return { ...product, discountPercent };
  });

  // Separate products with offers and without
  const productsWithOffers = productsWithDiscounts.filter(p => p.discountPercent > 0);
  const productsWithoutOffers = productsWithDiscounts.filter(p => p.discountPercent === 0);

  // Sort by discount percentage (highest first)
  productsWithOffers.sort((a, b) => b.discountPercent - a.discountPercent);

  // Get primary flash sale offer
  const primaryOffer = offers
    .filter(o => o.active && new Date(o.validTo) > new Date())
    .sort((a, b) => b.discount - a.discount)[0];

  const orderCount = behaviorData?.orderCount || 0;
  const showVIPSection = orderCount > 0;

  return (
    <div className="product-grid product-grid-offer">
      {primaryOffer && productsWithOffers.length > 0 && (
        <FlashSaleBanner offer={primaryOffer} products={productsWithOffers} />
      )}
      
      {productsWithOffers.length > 0 && (
        <DealHighlights products={productsWithOffers} />
      )}

      {offers.slice(0, 3).map((offer) => (
        <OfferBlock key={offer._id} offer={offer} products={products} />
      ))}
      
      {showVIPSection && productsWithOffers.length > 0 && (
        <div className="vip-deals-section">
          <div className="vip-banner">
            <span className="vip-icon">👑</span>
            <h2 className="vip-title">VIP Exclusive Deals</h2>
            <p className="vip-subtitle">Special offers for our valued customers</p>
          </div>
          <div className="offer-products-grid flash-deals">
            {/* Use slice(6) to avoid duplicates with DealHighlights which shows first 6 */}
            {productsWithOffers.slice(6, 12).map((product, index) => (
              <ProductCard key={`vip-${product._id || product.id || index}`} product={product} />
            ))}
          </div>
        </div>
      )}

      {productsWithoutOffers.length > 0 && (
        <div className="regular-section">
          <h2 className="section-title">All Products</h2>
          <div className="offer-products-grid">
            {productsWithoutOffers.map((product) => (
              <ProductCard key={product._id || product.id} product={product} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

