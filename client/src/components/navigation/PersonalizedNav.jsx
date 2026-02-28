import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { usePersonalization } from '../../hooks/usePersonalization';
import { personalizationService } from '../../services/personalizationService';
import { AuthNav } from '../layout/AuthNav';
import { SearchBar } from '../search/SearchBar';
import './PersonalizedNav.css';

export const PersonalizedNav = () => {
  const { personalizationMode, uiConfig } = usePersonalization();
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

  const theme = uiConfig?.theme || {};

  switch (personalizationMode) {
    case 'brand':
      return (
        <BrandNav behaviorData={behaviorData} theme={theme} />
      );
    case 'offer':
      return (
        <OfferNav behaviorData={behaviorData} theme={theme} />
      );
    case 'price':
      return (
        <PriceNav behaviorData={behaviorData} theme={theme} />
      );
    case 'interaction':
      return (
        <InteractionNav behaviorData={behaviorData} theme={theme} />
      );
    case 'exploration':
      return (
        <ExplorationNav behaviorData={behaviorData} theme={theme} />
      );
    case 'premium':
      return (
        <PremiumNav behaviorData={behaviorData} theme={theme} />
      );
    default:
      return (
        <OfferNav behaviorData={behaviorData} theme={theme} />
      );
  }
};

const BrandNav = ({ behaviorData, theme }) => {
  const topBrands = behaviorData?.topBrands || [];
  const topCategories = behaviorData?.topCategories || [];

  return (
    <header className="brand-header" style={{
      '--primary-color': theme.primaryColor || '#667eea',
      '--secondary-color': theme.secondaryColor || '#764ba2',
    }}>
      <nav className="brand-navigation">
        <div className="nav-brand-section">
          <div className="brand-logo-section">
            <h1 className="brand-logo">Premium Collection</h1>
            <p className="brand-tagline">Curated Excellence</p>
          </div>
          <div className="brand-links">
            <Link to="/">Home</Link>
            {topBrands.length > 0 && (
              <>
                {topBrands.slice(0, 2).map(({ brand }) => (
                  <Link key={brand} to={`/?brand=${brand}`}>{brand}</Link>
                ))}
              </>
            )}
            {topCategories.length > 0 && (
              <Link to={`/?category=${topCategories[0].category}`}>
                {topCategories[0].category}
              </Link>
            )}
          </div>
          <SearchBar className="brand-search" />
          <AuthNav />
        </div>
      </nav>
    </header>
  );
};

const OfferNav = ({ behaviorData, theme }) => {
  const recentSearches = behaviorData?.recentSearches || [];
  const orderCount = behaviorData?.orderCount || 0;

  return (
    <header className="offer-header" style={{
      '--primary-color': theme.primaryColor || '#dc2626',
      '--secondary-color': theme.secondaryColor || '#f5576c',
    }}>
      <div className="offer-top-banner">
        <span className="flash-text">⚡ FLASH SALE ⚡</span>
        {orderCount > 0 && (
          <span className="customer-badge">VIP Customer - {orderCount} Orders</span>
        )}
        <span className="sale-text">UP TO 70% OFF</span>
      </div>
      <nav className="offer-navigation">
        <div className="nav-offer-section">
          <h1 className="offer-logo">MEGA DEALS</h1>
          <div className="offer-links">
            <Link to="/" className="deal-link">Home</Link>
            {recentSearches.length > 0 && (
              <Link to={`/?search=${recentSearches[0]}`} className="deal-link">
                {recentSearches[0]}
              </Link>
            )}
          </div>
          <SearchBar className="offer-search" />
          <AuthNav />
        </div>
      </nav>
    </header>
  );
};

const PriceNav = ({ behaviorData, theme }) => {
  const topCategories = behaviorData?.topCategories || [];
  const priceSensitivity = behaviorData?.priceSensitivity || 'medium';

  const getPriceRangeOptions = () => {
    if (priceSensitivity === 'high') {
      return [
        { label: 'Under ₹500', value: '0-500' },
        { label: '₹500 - ₹1,000', value: '500-1000' },
        { label: '₹1,000 - ₹2,000', value: '1000-2000' },
      ];
    } else if (priceSensitivity === 'low') {
      return [
        { label: '₹2,000 - ₹5,000', value: '2000-5000' },
        { label: '₹5,000 - ₹10,000', value: '5000-10000' },
        { label: 'Over ₹10,000', value: '10000+' },
      ];
    }
    return [
      { label: 'All Prices', value: 'all' },
      { label: 'Under ₹1,000', value: '0-1000' },
      { label: '₹1,000 - ₹2,000', value: '1000-2000' },
      { label: '₹2,000 - ₹5,000', value: '2000-5000' },
      { label: 'Over ₹5,000', value: '5000+' },
    ];
  };

  return (
    <header className="price-header" style={{
      '--primary-color': theme.primaryColor || '#10b981',
      '--secondary-color': theme.secondaryColor || '#059669',
    }}>
      <nav className="price-navigation">
        <div className="nav-price-section">
          <Link to="/" className="price-logo-link">
            <h1 className="price-logo">Smart Shopping</h1>
          </Link>
          <div className="price-nav-links">
            <Link to="/" className="nav-link">Home</Link>
          </div>
          <SearchBar className="price-search" />
          <div className="price-controls">
            <div className="price-filters">
              <select className="price-select">
                {getPriceRangeOptions().map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {topCategories.length > 0 && (
                <select className="category-select">
                  <option>All Categories</option>
                  {topCategories.slice(0, 5).map(({ category }) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              )}
              <select className="sort-select">
                <option>Price: Low to High</option>
                <option>Price: High to Low</option>
                <option>Best Value</option>
                <option>Newest First</option>
              </select>
            </div>
          </div>
          <AuthNav />
        </div>
      </nav>
    </header>
  );
};

const InteractionNav = ({ behaviorData, theme }) => {
  const viewCount = behaviorData?.viewedCount || 0;

  return (
    <header className="interaction-header" style={{
      '--primary-color': theme.primaryColor || '#8b5cf6',
      '--secondary-color': theme.secondaryColor || '#a78bfa',
    }}>
      <nav className="interaction-navigation">
        <div className="nav-interaction-section">
          <Link to="/" className="interaction-logo-link">
            <h1 className="interaction-logo">Quick Shop</h1>
          </Link>
          <div className="interaction-links">
            <Link to="/" className="nav-link">Home</Link>
            <Link to="/" className="nav-link">Trending</Link>
            <Link to="/" className="nav-link">New Arrivals</Link>
          </div>
          <SearchBar className="interaction-search" />
          {viewCount > 0 && (
            <div className="engagement-badge">
              {viewCount} Views
            </div>
          )}
          <AuthNav />
        </div>
      </nav>
    </header>
  );
};

const ExplorationNav = ({ behaviorData, theme }) => {
  const topCategories = behaviorData?.topCategories || [];
  const uniqueCategories = behaviorData?.uniqueCategories || 0;

  return (
    <header className="exploration-header" style={{
      '--primary-color': theme.primaryColor || '#06b6d4',
      '--secondary-color': theme.secondaryColor || '#22d3ee',
    }}>
      <nav className="exploration-navigation">
        <div className="nav-exploration-section">
          <Link to="/" className="exploration-logo-link">
            <h1 className="exploration-logo">Discover</h1>
          </Link>
          <div className="exploration-links">
            <Link to="/" className="nav-link">Home</Link>
            {topCategories.slice(0, 4).map(({ category }) => (
              <Link key={category} to={`/?category=${category}`} className="nav-link">
                {category}
              </Link>
            ))}
            {uniqueCategories > 0 && (
              <span className="exploration-badge">{uniqueCategories} Categories</span>
            )}
          </div>
          <SearchBar className="exploration-search" />
          <AuthNav />
        </div>
      </nav>
    </header>
  );
};

const PremiumNav = ({ behaviorData, theme }) => {
  const orderCount = behaviorData?.orderCount || 0;

  return (
    <header className="premium-header" style={{
      '--primary-color': theme.primaryColor || '#1e293b',
      '--secondary-color': theme.secondaryColor || '#334155',
    }}>
      <nav className="premium-navigation">
        <div className="nav-premium-section">
          <Link to="/" className="premium-logo-link">
            <h1 className="premium-logo">Luxury Collection</h1>
            <p className="premium-tagline">Excellence Redefined</p>
          </Link>
          <div className="premium-links">
            <Link to="/" className="nav-link">Home</Link>
            <Link to="/" className="nav-link">Exclusive</Link>
            <Link to="/" className="nav-link">Limited Edition</Link>
          </div>
          {orderCount > 0 && (
            <div className="premium-badge">VIP Member</div>
          )}
          <SearchBar className="premium-search" />
          <AuthNav />
        </div>
      </nav>
    </header>
  );
};

