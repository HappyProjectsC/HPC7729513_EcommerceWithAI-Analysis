import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUserBehavior } from '../hooks/useUserBehavior';
import { cartService } from '../services/cartService';
import api from '../services/api';
import './CartPage.css';

export const CartPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { trackCartAction } = useUserBehavior();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchCart();
  }, [user, navigate]);

  const fetchCart = async () => {
    try {
      setLoading(true);
      const data = await cartService.getCart();
      setCart(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load cart');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateQuantity = async (productId, newQuantity) => {
    if (newQuantity < 1) return;
    try {
      await cartService.updateQuantity(productId, newQuantity);
      trackCartAction('update', productId, newQuantity);
      await fetchCart();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update quantity');
    }
  };

  const handleRemoveItem = async (productId) => {
    if (!window.confirm('Remove this item from cart?')) return;
    try {
      await cartService.removeFromCart(productId);
      trackCartAction('remove', productId);
      await fetchCart();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to remove item');
    }
  };

  const handleCheckout = async () => {
    if (!cart || cart.items.length === 0) return;
    
    try {
      setLoading(true);
      setError(null);
      
      // Move cart items to orders
      for (const item of cart.items) {
        const product = item.productId;
        const price = item.price;
        try {
          await api.post('/personalization/track', {
            action: 'order',
            productId: product._id,
            price: price,
            brand: product.brand,
            quantity: item.quantity,
          });
        } catch (err) {
          // If we get a 401, it means auth failed - don't continue
          if (err.response?.status === 401) {
            throw new Error('Authentication failed. Please log in again.');
          }
          // For other errors, log but continue with other items
          console.error(`Failed to track order for product ${product._id}:`, err);
        }
      }
      
      // Clear cart only if we successfully processed orders
      try {
        await cartService.clearCart();
      } catch (err) {
        // If cart clear fails, log but don't block navigation
        console.error('Failed to clear cart:', err);
      }
      
      // Navigate with success state
      navigate('/orders', { state: { orderPlaced: true, orderTotal: cart.total } });
    } catch (err) {
      const errorMessage = err.message || err.response?.data?.error || 'Failed to place order';
      setError(errorMessage);
      alert(errorMessage);
      
      // If it's an auth error, redirect to login
      if (err.response?.status === 401 || err.message?.includes('Authentication failed')) {
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="cart-page loading">Loading cart...</div>;
  }

  if (error) {
    return <div className="cart-page error">{error}</div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="cart-page empty">
        <h2>Your cart is empty</h2>
        <Link to="/" className="btn-primary">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <h1>Shopping Cart</h1>
      <div className="cart-content">
        <div className="cart-items">
          {cart.items.map((item) => {
            const product = item.productId;
            const discountedPrice = product.offer?.discountedPrice || item.price;
            const originalPrice = product.originalPrice || product.price;
            const hasDiscount = product.offer && discountedPrice < originalPrice;

            return (
              <div key={product._id} className="cart-item">
                <Link to={`/product/${product._id}`} className="cart-item-image">
                  <img
                    src={(() => {
                      const img = product.images?.[0];
                      if (!img) return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
                      if (img.startsWith('http://') || img.startsWith('https://')) return img;
                      if (img.startsWith('data:')) return img;
                      if (img.startsWith('/')) return img;
                      return `/${img}`;
                    })()}
                    alt={product.title}
                    onError={(e) => {
                      e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
                    }}
                  />
                </Link>
                <div className="cart-item-info">
                  <Link to={`/product/${product._id}`}>
                    <h3>{product.title}</h3>
                  </Link>
                  <div className="cart-item-brand">{product.brand}</div>
                  <div className="cart-item-pricing">
                    {hasDiscount && (
                      <span className="original-price">₹{originalPrice.toFixed(2)}</span>
                    )}
                    <span className="current-price">₹{discountedPrice.toFixed(2)}</span>
                  </div>
                </div>
                <div className="cart-item-quantity">
                  <button
                    onClick={() => handleUpdateQuantity(product._id, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                  >
                    −
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    onClick={() => handleUpdateQuantity(product._id, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <div className="cart-item-total">
                  ₹{(discountedPrice * item.quantity).toFixed(2)}
                </div>
                <button
                  className="cart-item-remove"
                  onClick={() => handleRemoveItem(product._id)}
                  aria-label="Remove item"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
        <div className="cart-summary">
          <h2>Order Summary</h2>
          <div className="summary-row">
            <span>Items ({cart.itemCount})</span>
            <span>₹{cart.total.toFixed(2)}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <span>₹{cart.total.toFixed(2)}</span>
          </div>
          <button className="btn-checkout" onClick={handleCheckout}>
            Proceed to Checkout
          </button>
        </div>
      </div>
    </div>
  );
};

