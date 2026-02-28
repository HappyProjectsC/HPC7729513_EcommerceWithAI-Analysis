import { useState, useEffect, useRef } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import './ProductImageOverlay.css';

export const ProductImageOverlay = ({ description, features, marketingCopy, alwaysVisible = false, product }) => {
  const { personalizationMode } = usePersonalization();
  const [position, setPosition] = useState('bottom');
  const [showFullDescription, setShowFullDescription] = useState(false);
  const overlayRef = useRef(null);

  useEffect(() => {
    // Determine overlay position based on viewport
    const updatePosition = () => {
      if (overlayRef.current) {
        const rect = overlayRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const cardTop = rect.top;
        const cardBottom = rect.bottom;
        const cardHeight = rect.height;
        
        // Position overlay to stay within viewport
        if (cardTop < viewportHeight * 0.3) {
          setPosition('bottom');
        } else if (cardBottom > viewportHeight * 0.7) {
          setPosition('top');
        } else {
          setPosition('center');
        }
      }
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition, { passive: true });

    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
    };
  }, []);

  // Mode-specific description truncation
  const getTruncationLength = () => {
    switch (personalizationMode) {
      case 'exploration':
        return 300; // Rich, detailed descriptions
      case 'price':
        return 150; // Price-focused, concise
      case 'brand':
        return 200; // Brand story integration
      case 'offer':
        return 180; // Discount-focused
      case 'interaction':
        return 100; // Minimal, quick-view
      case 'premium':
        return 250; // Elegant, detailed
      default:
        return 200;
    }
  };

  const truncationLength = getTruncationLength();
  const truncatedDescription = description?.substring(0, truncationLength) || '';
  const hasMoreText = description && description.length > truncationLength;

  // Calculate savings for price mode
  const savings = product && product.originalPrice && product.offer?.discountedPrice
    ? product.originalPrice - product.offer.discountedPrice
    : null;

  return (
    <div 
      ref={overlayRef}
      className={`product-overlay product-overlay-${personalizationMode} product-overlay-${position} ${alwaysVisible ? 'overlay-always-visible' : ''}`}
      role="dialog"
      aria-label="Product details"
      aria-modal="false"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !alwaysVisible) {
          e.currentTarget.blur();
        }
      }}
    >
      <div className="overlay-content">
        {/* Brand mode: Brand story integration */}
        {personalizationMode === 'brand' && product?.brand && (
          <div className="overlay-brand-story">
            <span className="brand-badge">{product.brand}</span>
          </div>
        )}

        {/* Offer mode: Discount-focused */}
        {personalizationMode === 'offer' && savings && (
          <div className="overlay-savings-highlight">
            <span className="savings-amount">Save ₹{savings.toFixed(2)}</span>
          </div>
        )}

        {/* Price mode: Price comparison */}
        {personalizationMode === 'price' && product && (
          <div className="overlay-price-info">
            {product.originalPrice && product.offer?.discountedPrice && (
              <div className="price-comparison">
                <span className="original-price-overlay">₹{product.originalPrice.toFixed(2)}</span>
                <span className="discounted-price-overlay">₹{product.offer.discountedPrice.toFixed(2)}</span>
                {savings && (
                  <span className="savings-badge">Save ₹{savings.toFixed(2)}</span>
                )}
              </div>
            )}
          </div>
        )}

        {marketingCopy && (
          <div 
            className="overlay-marketing-copy"
            role="heading"
            aria-level="3"
          >
            {marketingCopy}
          </div>
        )}
        <div 
          className="overlay-description"
          role="region"
          aria-label="Product description"
        >
          {showFullDescription ? description : truncatedDescription}
          {hasMoreText && (
            <button
              className="read-more-btn"
              onClick={(e) => {
                e.stopPropagation();
                setShowFullDescription(!showFullDescription);
              }}
              aria-label={showFullDescription ? 'Show less' : 'Show more'}
            >
              {showFullDescription ? 'Show less' : 'Read more...'}
            </button>
          )}
        </div>
        {features && features.length > 0 && (
          <ul 
            className="overlay-features"
            role="list"
            aria-label="Product features"
          >
            {features.slice(0, personalizationMode === 'exploration' ? 5 : 3).map((feature, index) => (
              <li key={index} role="listitem">{feature}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

