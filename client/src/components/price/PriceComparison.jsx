import './PriceComparison.css';

export const PriceComparison = ({ product, competitors = [] }) => {
  if (!product || competitors.length === 0) return null;

  const currentPrice = product.offer?.discountedPrice || product.price;
  const originalPrice = product.originalPrice || product.price;

  return (
    <div className="price-comparison">
      <h4 className="price-comparison-title">Price Comparison</h4>
      <div className="price-comparison-list">
        <div className="price-comparison-item our-price">
          <span className="price-source">Our Price</span>
          <span className="price-value">₹{currentPrice.toFixed(2)}</span>
          {originalPrice > currentPrice && (
            <span className="price-savings">Save ₹{(originalPrice - currentPrice).toFixed(2)}</span>
          )}
        </div>
        {competitors.map((competitor, index) => (
          <div key={index} className="price-comparison-item competitor-price">
            <span className="price-source">{competitor.source || 'Competitor'}</span>
            <span className="price-value">₹{competitor.price.toFixed(2)}</span>
            {competitor.price > currentPrice && (
              <span className="price-difference">+₹{(competitor.price - currentPrice).toFixed(2)}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

