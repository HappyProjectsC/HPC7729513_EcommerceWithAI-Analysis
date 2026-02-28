import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUserBehavior } from '../hooks/useUserBehavior';
import api from '../services/api';
import { ProductCard } from '../components/products/ProductCard';
import './WishlistPage.css';

export const WishlistPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { trackRemoveFromWishlist } = useUserBehavior();

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchWishlist();
  }, [user, navigate]);

  const fetchWishlist = async () => {
    try {
      setLoading(true);
      const response = await api.get('/personalization/wishlist');
      setProducts(response.data.products || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load wishlist');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveFromWishlist = async (productId) => {
    try {
      await trackRemoveFromWishlist(productId);
      await fetchWishlist();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to remove from wishlist');
    }
  };

  if (loading) {
    return <div className="wishlist-page loading">Loading wishlist...</div>;
  }

  if (error) {
    return <div className="wishlist-page error">{error}</div>;
  }

  if (products.length === 0) {
    return (
      <div className="wishlist-page empty">
        <h2>Your wishlist is empty</h2>
        <p>Start adding products you love to your wishlist!</p>
        <Link to="/" className="btn-primary">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <div className="wishlist-page">
      <h1>My Wishlist</h1>
      <div className="wishlist-grid">
        {products.map((product) => (
          <div key={product._id} className="wishlist-item">
            <button
              className="remove-wishlist-btn"
              onClick={() => handleRemoveFromWishlist(product._id)}
              aria-label="Remove from wishlist"
            >
              ×
            </button>
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </div>
  );
};



