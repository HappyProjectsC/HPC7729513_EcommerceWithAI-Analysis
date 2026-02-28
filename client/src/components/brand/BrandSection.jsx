import { ProductCard } from '../products/ProductCard';
import './BrandSection.css';

export const BrandSection = ({ brand, products, priority = 0 }) => {
  if (!products || products.length === 0) return null;

  return (
    <section className="brand-section" data-brand={brand} data-priority={priority}>
      <div className="brand-section-header">
        <h2 className="brand-section-title">
          <span className="brand-name">{brand}</span>
          <span className="brand-collection-label">Collection</span>
        </h2>
        <div className="brand-section-meta">
          <span className="product-count">{products.length} {products.length === 1 ? 'item' : 'items'}</span>
          {priority > 0 && (
            <span className="affinity-badge">Your Favorite</span>
          )}
        </div>
      </div>
      <div className="brand-products-grid">
        {products.map((product) => (
          <ProductCard key={product._id || product.id} product={product} />
        ))}
      </div>
    </section>
  );
};

