import { useState, useEffect } from 'react';
import { ProductCard } from './ProductCard';
import { PriceFilter } from '../price/PriceFilter';
import { SavingsIndicator } from '../price/SavingsIndicator';
import { EMIDisplay } from '../price/EMIDisplay';
import { usePriceFilter } from '../../contexts/PriceFilterContext';
import { useUserBehavior } from '../../hooks/useUserBehavior';
import { personalizationService } from '../../services/personalizationService';
import './ProductGrid.css';

export const PriceGrid = ({ products = [], uiReorganization = null }) => {
  const [behaviorData, setBehaviorData] = useState(null);
  const [sortBy, setSortBy] = useState('price-low');
  const { priceRange, setPriceRange } = usePriceFilter();
  const { trackPriceFilter, trackBrandFilter } = useUserBehavior();
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);

  useEffect(() => {
    const fetchBehaviorData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const data = await personalizationService.getBehaviorData();
          setBehaviorData(data);
          // Auto-set sort based on price sensitivity
          if (data.priceSensitivity === 'high') {
            setSortBy('price-low');
          } else if (data.priceSensitivity === 'low') {
            setSortBy('price-high');
          }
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
  const topCategories = behaviorData?.topCategories || [];

  // Handle price filter changes and track them
  const handlePriceFilterChange = (newRange) => {
    setPriceRange(newRange);
    if (trackPriceFilter) {
      trackPriceFilter(newRange.min, newRange.max);
    }
  };

  // Filter products by price range, brand, and category
  const filteredProducts = products.filter(p => {
    const price = p.offer?.discountedPrice || p.price;
    const priceMatch = price >= priceRange.min && price <= priceRange.max;
    
    const brandMatch = selectedBrands.length === 0 || selectedBrands.includes(p.brand);
    const categoryMatch = selectedCategories.length === 0 || selectedCategories.includes(p.category);
    
    return priceMatch && brandMatch && categoryMatch;
  });

  // Sort products based on selected sort option
  const sortedProducts = [...filteredProducts].sort((a, b) => {
    const priceA = a.offer?.discountedPrice || a.price;
    const priceB = b.offer?.discountedPrice || b.price;

    switch (sortBy) {
      case 'price-low':
        return priceA - priceB;
      case 'price-high':
        return priceB - priceA;
      case 'value':
        const discountA = a.offer ? ((a.originalPrice || a.price) - priceA) / (a.originalPrice || a.price) : 0;
        const discountB = b.offer ? ((b.originalPrice || b.price) - priceB) / (b.originalPrice || b.price) : 0;
        return discountB - discountA;
      default:
        return 0;
    }
  });

  // Group by price ranges based on price sensitivity
  const getPriceRanges = () => {
    if (priceSensitivity === 'high') {
      return [
        { label: 'Under ₹500', max: 500 },
        { label: '₹500 - ₹1,000', min: 500, max: 1000 },
        { label: '₹1,000 - ₹2,000', min: 1000, max: 2000 },
      ];
    } else if (priceSensitivity === 'low') {
      return [
        { label: '₹2,000 - ₹5,000', min: 2000, max: 5000 },
        { label: '₹5,000 - ₹10,000', min: 5000, max: 10000 },
        { label: 'Over ₹10,000', min: 10000 },
      ];
    }
    return [
      { label: 'Under ₹1,000', max: 1000 },
      { label: '₹1,000 - ₹2,000', min: 1000, max: 2000 },
      { label: '₹2,000 - ₹5,000', min: 2000, max: 5000 },
      { label: 'Over ₹5,000', min: 5000 },
    ];
  };

  const priceRanges = getPriceRanges();
  const groupedByPrice = priceRanges.map(range => {
    const rangeProducts = sortedProducts.filter(p => {
      const price = p.offer?.discountedPrice || p.price;
      if (range.max && range.min) {
        return price >= range.min && price < range.max;
      } else if (range.max) {
        return price < range.max;
      } else if (range.min) {
        return price >= range.min;
      }
      return true;
    });
    return { ...range, products: rangeProducts };
  });

  // Get unique brands and categories from filtered products
  const availableBrands = [...new Set(filteredProducts.map(p => p.brand).filter(Boolean))].sort();
  const availableCategories = [...new Set(filteredProducts.map(p => p.category).filter(Boolean))].sort();

  return (
    <div className="product-grid product-grid-price">
      <PriceFilter 
        onFilterChange={handlePriceFilterChange}
        defaultRange={priceRange}
      />

      {/* Brand Filter */}
      {availableBrands.length > 0 && (
        <div className="filter-section">
          <h4 className="filter-section-title">Filter by Brand</h4>
          <div className="filter-chips">
            {availableBrands.map(brand => (
              <button
                key={brand}
                className={`filter-chip ${selectedBrands.includes(brand) ? 'active' : ''}`}
                onClick={() => {
                  const newBrands = selectedBrands.includes(brand)
                    ? selectedBrands.filter(b => b !== brand)
                    : [...selectedBrands, brand];
                  setSelectedBrands(newBrands);
                  if (trackBrandFilter && newBrands.length > 0) {
                    trackBrandFilter(newBrands[newBrands.length - 1]);
                  }
                }}
              >
                {brand}
              </button>
            ))}
            {selectedBrands.length > 0 && (
              <button
                className="filter-chip clear-filter"
                onClick={() => setSelectedBrands([])}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Filter */}
      {availableCategories.length > 0 && (
        <div className="filter-section">
          <h4 className="filter-section-title">Filter by Category</h4>
          <div className="filter-chips">
            {availableCategories.map(category => (
              <button
                key={category}
                className={`filter-chip ${selectedCategories.includes(category) ? 'active' : ''}`}
                onClick={() => {
                  setSelectedCategories(prev => 
                    prev.includes(category) 
                      ? prev.filter(c => c !== category)
                      : [...prev, category]
                  );
                }}
              >
                {category}
              </button>
            ))}
            {selectedCategories.length > 0 && (
              <button
                className="filter-chip clear-filter"
                onClick={() => setSelectedCategories([])}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      <div className="price-controls-bar">
        <label>Sort by:</label>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="price-sort-select">
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="value">Best Value</option>
        </select>
        {filteredProducts.length !== products.length && (
          <span className="filter-results-count">
            Showing {filteredProducts.length} of {products.length} products
          </span>
        )}
      </div>

      {topCategories.length > 0 && (
        <div className="category-filters">
          <span className="filter-label">Your Top Categories:</span>
          {topCategories.slice(0, 3).map(({ category }) => (
            <span key={category} className="category-chip">{category}</span>
          ))}
        </div>
      )}

      {groupedByPrice.map((range) => {
        if (range.products.length === 0) return null;
        return (
          <div key={range.label} className="price-range-section">
            <div className="price-range-header">
              <h3 className="price-range-title">{range.label}</h3>
              <span className="price-range-count">{range.products.length} items</span>
            </div>
            <div className="price-products-grid">
              {range.products.map((product) => (
                <div key={product._id || product.id} className="price-product-wrapper">
                  <ProductCard product={product} />
                  <div className="price-product-extras">
                    {product.originalPrice && product.offer?.discountedPrice && (
                      <SavingsIndicator
                        originalPrice={product.originalPrice}
                        discountedPrice={product.offer.discountedPrice}
                      />
                    )}
                    {((product.offer?.discountedPrice || product.price) > 5000) && (
                      <EMIDisplay price={product.offer?.discountedPrice || product.price} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

