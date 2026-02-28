import { ProductCard } from '../products/ProductCard';
import './OfferBlock.css';

export const OfferBlock = ({ offer, products = [] }) => {
  if (!offer || products.length === 0) return null;

  const applicableProducts = products.filter(p => 
    p.offerId === offer._id || 
    (offer.productBindings && offer.productBindings.includes(p._id)) ||
    (offer.brandBindings && offer.brandBindings.includes(p.brand)) ||
    (offer.categoryBindings && offer.categoryBindings.includes(p.category))
  );

  if (applicableProducts.length === 0) return null;

  return (
    <div className="offer-block">
      <div className="offer-block-header">
        <div className="offer-block-title-section">
          <h3 className="offer-block-title">{offer.name}</h3>
          <div className="offer-block-badge">
            {offer.discount}% OFF
          </div>
        </div>
        {offer.description && (
          <p className="offer-block-description">{offer.description}</p>
        )}
      </div>
      <div className="offer-block-products">
        {applicableProducts.slice(0, 4).map((product) => (
          <ProductCard key={product._id || product.id} product={product} />
        ))}
      </div>
    </div>
  );
};

