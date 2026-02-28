import { ProductCard } from '../products/ProductCard';
import './DealHighlights.css';

export const DealHighlights = ({ products = [] }) => {
  // Filter products with offers and sort by discount percentage
  const productsWithDeals = products
    .map(product => {
      const discountedPrice = product.offer?.discountedPrice || product.price;
      const originalPrice = product.originalPrice || product.price;
      const hasDiscount = product.offer && discountedPrice < originalPrice;
      const discountPercent = hasDiscount
        ? Math.round(((originalPrice - discountedPrice) / originalPrice) * 100)
        : 0;
      return { ...product, discountPercent };
    })
    .filter(p => p.discountPercent > 0)
    .sort((a, b) => b.discountPercent - a.discountPercent)
    .slice(0, 6);

  if (productsWithDeals.length === 0) return null;

  return (
    <section className="deal-highlights-section">
      <div className="deal-highlights-header">
        <h2 className="deal-highlights-title">
          <span className="deal-icon">🔥</span>
          Hot Deals
        </h2>
        <p className="deal-highlights-subtitle">Best discounts on products you've viewed</p>
      </div>
      <div className="deal-highlights-grid">
        {productsWithDeals.map((product, index) => (
          <div key={`deal-${product._id || product.id || index}`} className="deal-highlight-card-wrapper">
            <div className="deal-badge-top">
              {product.discountPercent}% OFF
            </div>
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
};

