import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
import './OrdersPage.css';

export const OrdersPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [orderTotal, setOrderTotal] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchOrders();
    
    // Check if order was just placed
    if (location.state?.orderPlaced) {
      setShowSuccess(true);
      setOrderTotal(location.state.orderTotal || null);
      // Clear the state after showing success
      window.history.replaceState({}, document.title);
      // Hide success message after 5 seconds
      setTimeout(() => setShowSuccess(false), 5000);
    }
  }, [user, navigate, location]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await api.get('/personalization/orders');
      setOrders(response.data.orders || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return <div className="orders-page loading">Loading orders...</div>;
  }

  if (error) {
    return <div className="orders-page error">{error}</div>;
  }

  if (orders.length === 0) {
    return (
      <div className="orders-page empty">
        <h2>No orders yet</h2>
        <p>Start shopping to see your orders here!</p>
        <Link to="/" className="btn-primary">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <div className="orders-page">
      <div className="orders-header">
        <h1>My Orders</h1>
        {orders.length > 0 && (
          <p className="orders-subtitle">You have {orders.length} {orders.length === 1 ? 'order' : 'orders'}</p>
        )}
      </div>

      {showSuccess && (
        <div className="order-success-banner">
          <div className="success-icon">✓</div>
          <div className="success-content">
            <h2>Order Placed Successfully!</h2>
            <p>Your order has been confirmed and will be processed shortly.</p>
            {orderTotal && (
              <p className="success-total">Total: ₹{orderTotal.toFixed(2)}</p>
            )}
          </div>
          <button className="close-success" onClick={() => setShowSuccess(false)}>×</button>
        </div>
      )}

      <div className="orders-list">
        {orders.map((order, index) => {
          const product = order.productId;
          if (!product) return null;

          return (
            <div key={`${order.productId?._id || index}-${order.orderDate}`} className="order-item">
              <Link to={`/product/${product._id}`} className="order-item-image">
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
              <div className="order-item-info">
                <Link to={`/product/${product._id}`}>
                  <h3>{product.title}</h3>
                </Link>
                <div className="order-item-brand">{product.brand}</div>
                <div className="order-item-meta">
                  <span className="order-date">Ordered on {formatDate(order.orderDate)}</span>
                  <span className="order-quantity">Quantity: {order.quantity || 1}</span>
                </div>
              </div>
              <div className="order-item-price">
                ₹{(order.price * (order.quantity || 1)).toFixed(2)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

