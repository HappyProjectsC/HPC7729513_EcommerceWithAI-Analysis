import { useState, useEffect } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import { PersonalizedNav } from '../navigation/PersonalizedNav';
import { personalizationService } from '../../services/personalizationService';
import { PriceFilterProvider, usePriceFilter } from '../../contexts/PriceFilterContext';
import { useUserBehavior } from '../../hooks/useUserBehavior';
import './Layout.css';

const PriceLayoutContent = ({ children }) => {
  const { uiConfig } = usePersonalization();
  const theme = uiConfig?.theme || {};
  const { priceRange, setPriceRange } = usePriceFilter();
  const [showEMI, setShowEMI] = useState(true);
  const { trackPriceFilter } = useUserBehavior();


  const handlePriceFilterChange = (min, max) => {
    const newRange = { min, max };
    setPriceRange(newRange);
    // Track price filter usage for personalization
    if (trackPriceFilter) {
      trackPriceFilter(min, max);
    }
    // Dispatch event for behavior tracking
    window.dispatchEvent(new CustomEvent('price:filter', {
      detail: { minPrice: min, maxPrice: max }
    }));
  };

  return (
    <div 
      className="layout price-layout" 
      style={{
        '--primary-color': theme.primaryColor || '#10b981',
        '--secondary-color': theme.secondaryColor || '#059669',
        '--bg-color': theme.backgroundColor || '#f9fafb',
        '--text-color': theme.textColor || '#1f2937',
        '--accent-color': theme.accentColor || '#3b82f6',
        '--border-radius': theme.borderRadius || '4px',
        '--spacing': theme.spacing === 'compact' ? '0.75rem' : theme.spacing === 'normal' ? '1rem' : '1.5rem',
        '--font-size': theme.fontSize === 'large' ? '1.1rem' : '0.95rem',
        '--font-weight': theme.fontWeight === 'bold' ? '600' : '400',
        '--animation-intensity': theme.animationIntensity || 'low',
        '--gradient': theme.gradient || 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        '--shadow-color': theme.shadowColor || 'rgba(16, 185, 129, 0.15)',
        '--border-width': theme.borderWidth || '1px',
        '--card-bg': theme.cardBackground || '#ffffff',
      }}
    >
      <PersonalizedNav />
      <main className="price-main">
        {/* Prominent Price Filters - Expanded by Default */}
        <section className="price-filters-section">
          <div className="price-filters-header">
            <h3>Filter by Price</h3>
            <span className="filter-badge">Budget-Friendly</span>
          </div>
          <div className="price-range-slider-container">
            <label className="price-range-label">
              Price Range: <strong>₹{priceRange.min.toLocaleString()}</strong> - <strong>₹{priceRange.max.toLocaleString()}</strong>
            </label>
            <div className="price-slider-wrapper">
              <input
                type="range"
                min="0"
                max="50000"
                step="500"
                value={priceRange.min}
                onChange={(e) => handlePriceFilterChange(Number(e.target.value), priceRange.max)}
                className="price-slider"
                aria-label="Minimum price"
              />
              <input
                type="range"
                min="0"
                max="50000"
                step="500"
                value={priceRange.max}
                onChange={(e) => handlePriceFilterChange(priceRange.min, Number(e.target.value))}
                className="price-slider"
                aria-label="Maximum price"
              />
            </div>
            <div className="quick-price-filters">
              <button 
                onClick={() => handlePriceFilterChange(0, 1000)} 
                className={`quick-filter-btn ${priceRange.min === 0 && priceRange.max === 1000 ? 'active' : ''}`}
              >
                Under ₹1,000
              </button>
              <button 
                onClick={() => handlePriceFilterChange(1000, 5000)} 
                className={`quick-filter-btn ${priceRange.min === 1000 && priceRange.max === 5000 ? 'active' : ''}`}
              >
                ₹1,000 - ₹5,000
              </button>
              <button 
                onClick={() => handlePriceFilterChange(5000, 10000)} 
                className={`quick-filter-btn ${priceRange.min === 5000 && priceRange.max === 10000 ? 'active' : ''}`}
              >
                ₹5,000 - ₹10,000
              </button>
              <button 
                onClick={() => handlePriceFilterChange(10000, 50000)} 
                className={`quick-filter-btn ${priceRange.min === 10000 && priceRange.max === 50000 ? 'active' : ''}`}
              >
                Over ₹10,000
              </button>
            </div>
          </div>
          
          {/* EMI Calculator Visibility Toggle */}
          {showEMI && (
            <div className="emi-calculator-section">
              <div className="emi-header">
                <span className="emi-icon">💳</span>
                <h4>EMI Calculator</h4>
              </div>
              <p>Calculate easy monthly installments for your purchase</p>
              <div className="emi-info">
                <span className="emi-amount-display">Starting from ₹500/month</span>
                <span className="emi-note">0% interest on select products</span>
              </div>
            </div>
          )}
        </section>
        
        {/* Savings Banner */}
        <section className="savings-banner">
          <div className="savings-content">
            <span className="savings-icon">💰</span>
            <div>
              <h3>Save More with Smart Shopping</h3>
              <p>Compare prices and find the best deals</p>
            </div>
          </div>
        </section>
        
        {children}
      </main>
    </div>
  );
};

export const PriceLayout = ({ children }) => {
  const [initialRange, setInitialRange] = useState({ min: 0, max: 50000 });

  useEffect(() => {
    const fetchBehaviorData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const data = await personalizationService.getBehaviorData();
          // Set default price range based on price sensitivity
          if (data.priceSensitivity === 'high') {
            setInitialRange({ min: 0, max: 2000 });
          } else if (data.priceSensitivity === 'low') {
            setInitialRange({ min: 2000, max: 50000 });
          }
        }
      } catch (error) {
        if (error.response?.status !== 401) {
          console.error('Error fetching behavior data:', error);
        }
      }
    };
    fetchBehaviorData();
  }, []);

  return (
    <PriceFilterProvider initialRange={initialRange}>
      <PriceLayoutContent>{children}</PriceLayoutContent>
    </PriceFilterProvider>
  );
};
