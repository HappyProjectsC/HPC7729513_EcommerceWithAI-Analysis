import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUserBehavior } from '../hooks/useUserBehavior';
import { cartService } from '../services/cartService';
import api from '../services/api';
import { ProductGrid } from '../components/products/ProductGrid';
import './ProductPage.css';

export const ProductPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSimilar, setLoadingSimilar] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const { trackView, trackOrder, trackAddToWishlist, trackCartAction } = useUserBehavior();

  useEffect(() => {
    fetchProduct();
  }, [id]);

  useEffect(() => {
    if (product && product._id) {
      // Only track view once when product is loaded
      trackView(product._id);
      // Fetch similar products when product is loaded
      fetchSimilarProducts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?._id]); // Only depend on product ID, not trackView

  const fetchProduct = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/products/${id}`);
      setProduct(response.data);
    } catch (error) {
      console.error('Error fetching product:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSimilarProducts = async () => {
    try {
      setLoadingSimilar(true);
      const response = await api.get(`/products/${id}/similar`, {
        params: { limit: 8 }
      });
      setSimilarProducts(response.data.products || []);
    } catch (error) {
      console.error('Error fetching similar products:', error);
    } finally {
      setLoadingSimilar(false);
    }
  };

  const handleAddToCart = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!product) return;
    try {
      setAddingToCart(true);
      await cartService.addToCart(product._id, 1);
      trackCartAction('add', product._id, 1);
      alert('Added to cart!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!product) return;
    try {
      setAddingToCart(true);
      await cartService.addToCart(product._id, 1);
      navigate('/cart');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add to cart');
      setAddingToCart(false);
    }
  };

  const handleAddToWishlist = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (product) {
      await trackAddToWishlist(product._id);
      alert('Added to wishlist!');
    }
  };

  const handleOrder = () => {
    if (product) {
      trackOrder(product._id, product.price, product.brand);
      alert('Order placed! (Demo)');
    }
  };

  if (loading) {
    return <div className="loading">Loading product...</div>;
  }

  if (!product) {
    return <div className="error">Product not found</div>;
  }

  const discountedPrice = product.offer?.discountedPrice || product.price;
  const originalPrice = product.originalPrice || product.price;
  const hasDiscount = product.offer && discountedPrice < originalPrice;

  // Fix image path - ensure it's a valid relative or absolute URL
  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
    
    // If it's already a full URL (http/https), use it as-is
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }
    
    // If it starts with '/', it's already a relative path from root
    if (imagePath.startsWith('/')) {
      return imagePath;
    }
    
    // If it starts with 'data:', use as-is (base64 images)
    if (imagePath.startsWith('data:')) {
      return imagePath;
    }
    
    // Otherwise, prepend '/' to make it relative to root
    return `/${imagePath}`;
  };

  return (
    <div className="product-page">
      <div className="product-details">
        <div className="product-images">
          {product.images?.map((image, index) => (
            <img 
              key={index} 
              src={getImageUrl(image)} 
              alt={product.title}
              onError={(e) => {
                e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
              }}
            />
          ))}
        </div>
        <div className="product-info">
          <h1>{product.title}</h1>
          <div className="product-brand">{product.brand}</div>
          <div className="product-pricing">
            {hasDiscount && (
              <span className="original-price">₹{originalPrice.toFixed(2)}</span>
            )}
            <span className="current-price">₹{discountedPrice.toFixed(2)}</span>
            {product.offer && (
              <span className="offer-badge">{product.offer.name}</span>
            )}
          </div>
          <div className="product-description">
            <h3>Description</h3>
            <p>{product.description}</p>
          </div>
          {product.features && product.features.length > 0 && (
            <div className="product-features">
              <h3>Features</h3>
              <ul>
                {product.features.map((feature, index) => (
                  <li key={index}>{feature}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="product-actions">
            <button
              className="btn-add-to-cart"
              onClick={handleAddToCart}
              disabled={addingToCart}
            >
              {addingToCart ? 'Adding...' : 'Add to Cart'}
            </button>
            <button
              className="btn-buy-now"
              onClick={handleBuyNow}
              disabled={addingToCart}
            >
              Buy Now
            </button>
            <button
              className="btn-wishlist"
              onClick={handleAddToWishlist}
            >
              ♥ Add to Wishlist
            </button>
          </div>
        </div>
      </div>
      {similarProducts.length > 0 && (
        <div className="similar-products-section">
          <h2 className="similar-products-title">Similar Products</h2>
          {loadingSimilar ? (
            <div className="loading">Loading similar products...</div>
          ) : (
            <ProductGrid products={similarProducts} />
          )}
        </div>
      )}
    </div>
  );
};

