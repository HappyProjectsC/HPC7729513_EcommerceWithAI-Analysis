import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { usePersonalization } from '../../hooks/usePersonalization';
import { useUserBehavior } from '../../hooks/useUserBehavior';
import { cartService } from '../../services/cartService';
import { ProductImageOverlay } from './ProductImageOverlay';
import './ProductCard.css';

export const ProductCard = ({ product, cardProminence = null }) => {
  const [showOverlay, setShowOverlay] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const cardRef = useRef(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { personalizationMode } = usePersonalization();
  const { trackView, trackAddToWishlist, stopTrackingDwellTime, trackCartAction } = useUserBehavior();
  
  // Determine card prominence - prioritize prop, then mode default
  const effectiveProminence = cardProminence || (() => {
    switch (personalizationMode) {
      case 'brand': return 'featured';
      case 'offer': return 'featured';
      case 'price': return 'normal';
      case 'interaction': return 'normal';
      case 'exploration': return 'featured';
      default: return 'normal';
    }
  })();

  // Set up dwell time tracking when component mounts
  useEffect(() => {
    const productId = product._id || product.id;
    if (productId) {
      trackView(productId, cardRef);
    }
    
    // Cleanup: stop tracking when component unmounts
    return () => {
      if (productId) {
        stopTrackingDwellTime(productId);
      }
    };
  }, [product._id, product.id, trackView, stopTrackingDwellTime]);

  const handleMouseEnter = () => {
    setShowOverlay(true);
    // Dwell time tracking is handled by useEffect with IntersectionObserver
  };

  const handleMouseLeave = () => {
    setShowOverlay(false);
  };

  const handleWishlistClick = (e) => {
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    if (product._id || product.id) {
      trackAddToWishlist(product._id || product.id);
    }
  };

  const handleAddToCart = async (e) => {
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      setAddingToCart(true);
      const productId = product._id || product.id;
      await cartService.addToCart(productId, 1);
      // Track cart action for personalization
      trackCartAction('add', productId, 1);
      alert('Added to cart!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  const discountedPrice = product.offer?.discountedPrice || product.price;
  const originalPrice = product.originalPrice || product.price;
  const hasDiscount = product.offer && discountedPrice < originalPrice;
  const discountPercent = hasDiscount
    ? Math.round(((originalPrice - discountedPrice) / originalPrice) * 100)
    : 0;

  // Fix image path - ensure it's a valid relative or absolute URL
  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
    
    // If it's already a full URL (http/https), use it as-is
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }
    
    // If it starts with '/', it's already a relative path from root - use as-is
    if (imagePath.startsWith('/')) {
      return imagePath;
    }
    
    // If it starts with 'data:', use as-is (base64 images)
    if (imagePath.startsWith('data:')) {
      return imagePath;
    }
    
    // Otherwise, prepend '/' to make it relative to root
    // This handles cases where path is stored as "images/products/..." without leading slash
    return `/${imagePath}`;
  };

  const [imageError, setImageError] = useState(false);
  const imageUrl = imageError 
    ? 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==' 
    : getImageUrl(product.images?.[0]);

  const handleImageError = () => {
    setImageError(true);
  };

  const handleCardClick = () => {
    navigate(`/product/${product._id || product.id}`);
  };

  const cardClass = `product-card product-card-${personalizationMode} product-card-prominence-${effectiveProminence}`;

  // Determine if description should always be visible based on mode and prominence
  const alwaysShowDescription = ['exploration', 'price'].includes(personalizationMode) || effectiveProminence === 'hero';
  const showDescriptionOnHover = ['brand', 'offer', 'interaction', 'premium'].includes(personalizationMode) || effectiveProminence === 'featured';

  return (
    <div
      ref={cardRef}
      className={cardClass}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleCardClick}
    >
      <div className="product-image-container">
        <img
          src={imageUrl}
          alt={product.title}
          className="product-image"
          onError={handleImageError}
          loading="lazy"
        />
        {(alwaysShowDescription || (showDescriptionOnHover && showOverlay)) && (
          <ProductImageOverlay
            description={product.description}
            features={product.features}
            marketingCopy={product.aiGenerated?.marketingCopy || product.marketingCopy}
            alwaysVisible={alwaysShowDescription}
            product={product}
          />
        )}
        {hasDiscount && (
          <div className="discount-badge">
            {discountPercent}% OFF
          </div>
        )}
        <button className="wishlist-btn" onClick={handleWishlistClick} aria-label="Add to wishlist">
          ♥
        </button>
      </div>
      <div className="product-info">
        <h3 className="product-title">{product.title}</h3>
        <div className="product-brand">{product.brand}</div>
        <div className="product-pricing">
          {hasDiscount && (
            <span className="original-price">₹{originalPrice.toFixed(2)}</span>
          )}
          <span className="current-price">₹{discountedPrice.toFixed(2)}</span>
          {product.offer && (
            <span className="offer-label">{product.offer.name}</span>
          )}
        </div>
        {personalizationMode === 'price' && (
          <div className="value-indicator">
            {discountedPrice < 1000 && <span className="value-badge">Best Value</span>}
            {discountedPrice > 5000 && <span className="premium-badge">Premium</span>}
          </div>
        )}
        <button
          className="add-to-cart-btn"
          onClick={handleAddToCart}
          disabled={addingToCart}
          aria-label={`Add ${product.title} to cart`}
        >
          {addingToCart ? 'Adding...' : 'Add to Cart'}
        </button>
      </div>
    </div>
  );
};

