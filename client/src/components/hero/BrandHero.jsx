import { useState, useEffect } from 'react';
import { personalizationService } from '../../services/personalizationService';
import './Hero.css';

export const BrandHero = () => {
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

  const topBrands = behaviorData?.topBrands || [];
  const hasBrandHistory = topBrands.length > 0;

  return (
    <section className="hero brand-hero">
      <div className="hero-content">
        {hasBrandHistory ? (
          <>
            <h1 className="hero-title">Welcome Back to Your Favorite Brands</h1>
            <p className="hero-subtitle">
              Continue exploring premium collections from brands you love
            </p>
            <div className="brand-showcase">
              <h3>Your Preferred Brands</h3>
              <div className="brand-badges">
                {topBrands.slice(0, 4).map(({ brand, count }) => (
                  <span key={brand} className="brand-badge">
                    {brand} <span className="badge-count">({count})</span>
                  </span>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <h1 className="hero-title">Discover Premium Brands</h1>
            <p className="hero-subtitle">
              Explore curated collections from trusted brands that define excellence
            </p>
            <div className="brand-featured">
              <span>Featured Brands</span>
              <div className="brand-badges">
                <span>Premium</span>
                <span>Luxury</span>
                <span>Exclusive</span>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

