import { ProductCard } from '../products/ProductCard';
import './BrandOfferBlock.css';

export const BrandOfferBlock = ({ brand, products, offer }) => {
  if (!products || products.length === 0) return null;

  const productsWithOffers = products.filter(p => p.offer || (p.offerId && offer));

  return (
    <div className="brand-offer-block" data-brand={brand}>
      <div className="brand-offer-header">
        <div className="brand-offer-title-section">
          <h3 className="brand-offer-title">
            <span className="brand-name">{brand}</span>
            <span className="offer-label">Special Offers</span>
          </h3>
          {offer && (
            <div className="offer-badge">
              {offer.discount}% OFF
            </div>
          )}
        </div>
        <p className="brand-offer-description">
          Exclusive deals on {brand} products - Limited time only!
        </p>
      </div>
      <div className="brand-offer-products">
        {productsWithOffers.slice(0, 4).map((product) => (
          <ProductCard key={product._id || product.id} product={product} />
        ))}
      </div>
    </div>
  );
};

