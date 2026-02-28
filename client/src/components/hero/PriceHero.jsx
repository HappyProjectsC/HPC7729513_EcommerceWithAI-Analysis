import { useState, useEffect } from 'react';
import { personalizationService } from '../../services/personalizationService';
import './Hero.css';

export const PriceHero = () => {
  const [behaviorData, setBehaviorData] = useState(null);

  useEffect(() => {
    const fetchBehaviorData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const data = await personalizationService.getBehaviorData();
          setBehaviorData(data);
        }
      } catch (error) {
        // Silently fail for guest users
        if (error.response?.status !== 401) {
          console.error('Error fetching behavior data:', error);
        }
      }
    };
    fetchBehaviorData();
  }, []);

  const priceSensitivity = behaviorData?.priceSensitivity || 'medium';
  const viewedCount = behaviorData?.viewedCount || 0;

  const getPriceMessage = () => {
    switch (priceSensitivity) {
      case 'high':
        return {
          title: 'Best Value Deals',
          subtitle: 'Smart shopping for budget-conscious buyers',
          badge: 'Budget-Friendly',
        };
      case 'low':
        return {
          title: 'Premium Quality Selection',
          subtitle: 'Discover high-end products with exceptional value',
          badge: 'Premium',
        };
      default:
        return {
          title: 'Smart Price Comparison',
          subtitle: 'Find the best prices across all categories',
          badge: 'Best Prices',
        };
    }
  };

  const message = getPriceMessage();

  return (
    <section className="hero price-hero">
      <div className="hero-content">
        <div className="price-hero-content">
          <h1 className="hero-title">{message.title}</h1>
          <p className="hero-subtitle">{message.subtitle}</p>
          {viewedCount > 0 && (
            <p className="viewed-info">
              Based on {viewedCount} {viewedCount === 1 ? 'product' : 'products'} you've viewed
            </p>
          )}
          <div className="value-badges">
            <span className="badge best-value">{message.badge}</span>
            <span className="badge price-drop">Price Drop</span>
            <span className="badge savings">Save More</span>
            {priceSensitivity === 'high' && (
              <span className="badge clearance">Clearance</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

