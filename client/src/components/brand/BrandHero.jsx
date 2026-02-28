import './BrandHero.css';

export const BrandHero = ({ topBrands = [] }) => {
  if (topBrands.length === 0) return null;

  const primaryBrand = topBrands[0];

  return (
    <section className="brand-hero">
      <div className="brand-hero-content">
        <div className="brand-hero-main">
          <h1 className="brand-hero-title">
            Discover <span className="brand-hero-brand-name">{primaryBrand.brand}</span>
          </h1>
          <p className="brand-hero-subtitle">
            Explore our curated collection of premium {primaryBrand.brand} products
          </p>
          {topBrands.length > 1 && (
            <div className="brand-hero-other-brands">
              <span className="other-brands-label">Also explore:</span>
              {topBrands.slice(1, 4).map(({ brand }) => (
                <span key={brand} className="other-brand-tag">{brand}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

