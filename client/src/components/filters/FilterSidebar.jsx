import { useState, useEffect } from 'react';
import { useFilters } from '../../contexts/FilterContext';
import { usePersonalization } from '../../hooks/usePersonalization';
import { useUserBehavior } from '../../hooks/useUserBehavior';
import './FilterSidebar.css';

export const FilterSidebar = ({ onFilterChange, availableBrands = [], availableCategories = [] }) => {
  const { filters, updatePriceRange, toggleBrand, toggleCategory, clearAllFilters, hasActiveFilters } = useFilters();
  const { personalizationMode } = usePersonalization();
  const { trackPriceFilter, trackBrandFilter } = useUserBehavior();
  const [isExpanded, setIsExpanded] = useState(true);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const handlePriceChange = (min, max) => {
    updatePriceRange(min, max);
    if (trackPriceFilter) {
      trackPriceFilter(min, max);
    }
    // Trigger filter change
    if (onFilterChange) {
      onFilterChange();
    }
  };

  const handleBrandToggle = (brand) => {
    toggleBrand(brand);
    if (trackBrandFilter) {
      trackBrandFilter(brand);
    }
    // Trigger filter change
    if (onFilterChange) {
      onFilterChange();
    }
  };

  const handleCategoryToggle = (category) => {
    toggleCategory(category);
    // Trigger filter change
    if (onFilterChange) {
      onFilterChange();
    }
  };

  const handleClearAll = () => {
    clearAllFilters();
    if (onFilterChange) {
      onFilterChange();
    }
  };

  // Quick price ranges
  const quickPriceFilters = [
    { label: 'Under ₹1K', min: 0, max: 1000 },
    { label: '₹1K - ₹5K', min: 1000, max: 5000 },
    { label: '₹5K - ₹10K', min: 5000, max: 10000 },
    { label: '₹10K - ₹20K', min: 10000, max: 20000 },
    { label: 'Over ₹20K', min: 20000, max: 50000 },
  ];

  const displayedBrands = showAllBrands ? availableBrands : availableBrands.slice(0, 6);
  const displayedCategories = showAllCategories ? availableCategories : availableCategories.slice(0, 6);

  return (
    <aside className={`filter-sidebar filter-sidebar-${personalizationMode}`}>
      <div className="filter-header">
        <h2 className="filter-title">
          <span className="filter-icon">🔍</span>
          Filters
        </h2>
        {hasActiveFilters() && (
          <button className="clear-all-btn" onClick={handleClearAll}>
            Clear All
          </button>
        )}
      </div>

      {/* Price Filter Section */}
      <div className="filter-section">
        <div className="filter-section-header" onClick={() => setIsExpanded(!isExpanded)}>
          <h3 className="filter-section-title">
            <span className="filter-section-icon">💰</span>
            Price Range
          </h3>
          <span className={`filter-toggle ${isExpanded ? 'expanded' : ''}`}>▼</span>
        </div>
        
        {isExpanded && (
          <div className="filter-section-content">
            <div className="price-range-display">
              ₹{filters.priceRange.min.toLocaleString()} - ₹{filters.priceRange.max.toLocaleString()}
            </div>

            <div className="price-slider-container">
              <input
                type="range"
                min="0"
                max="50000"
                step="500"
                value={filters.priceRange.min}
                onChange={(e) => handlePriceChange(Number(e.target.value), filters.priceRange.max)}
                className="price-slider price-slider-min"
                aria-label="Minimum price"
              />
              <input
                type="range"
                min="0"
                max="50000"
                step="500"
                value={filters.priceRange.max}
                onChange={(e) => handlePriceChange(filters.priceRange.min, Number(e.target.value))}
                className="price-slider price-slider-max"
                aria-label="Maximum price"
              />
            </div>

            <div className="quick-price-filters">
              {quickPriceFilters.map((filter) => (
                <button
                  key={filter.label}
                  className={`quick-filter-btn ${
                    filters.priceRange.min === filter.min && filters.priceRange.max === filter.max
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => handlePriceChange(filter.min, filter.max)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Brand Filter Section */}
      {availableBrands.length > 0 && (
        <div className="filter-section">
          <div className="filter-section-header">
            <h3 className="filter-section-title">
              <span className="filter-section-icon">🏷️</span>
              Brands
            </h3>
            {filters.brands.length > 0 && (
              <span className="filter-count">{filters.brands.length}</span>
            )}
          </div>
          
          <div className="filter-section-content">
            <div className="filter-options">
              {displayedBrands.map((brand) => (
                <label key={brand} className="filter-option">
                  <input
                    type="checkbox"
                    checked={filters.brands.includes(brand)}
                    onChange={() => handleBrandToggle(brand)}
                    className="filter-checkbox"
                  />
                  <span className="filter-label">{brand}</span>
                </label>
              ))}
            </div>
            
            {availableBrands.length > 6 && (
              <button
                className="show-more-btn"
                onClick={() => setShowAllBrands(!showAllBrands)}
              >
                {showAllBrands ? 'Show Less' : `Show ${availableBrands.length - 6} More`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Filter Section */}
      {availableCategories.length > 0 && (
        <div className="filter-section">
          <div className="filter-section-header">
            <h3 className="filter-section-title">
              <span className="filter-section-icon">📂</span>
              Categories
            </h3>
            {filters.categories.length > 0 && (
              <span className="filter-count">{filters.categories.length}</span>
            )}
          </div>
          
          <div className="filter-section-content">
            <div className="filter-options">
              {displayedCategories.map((category) => (
                <label key={category} className="filter-option">
                  <input
                    type="checkbox"
                    checked={filters.categories.includes(category)}
                    onChange={() => handleCategoryToggle(category)}
                    className="filter-checkbox"
                  />
                  <span className="filter-label">{category}</span>
                </label>
              ))}
            </div>
            
            {availableCategories.length > 6 && (
              <button
                className="show-more-btn"
                onClick={() => setShowAllCategories(!showAllCategories)}
              >
                {showAllCategories ? 'Show Less' : `Show ${availableCategories.length - 6} More`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active Filters Summary */}
      {hasActiveFilters() && (
        <div className="active-filters-summary">
          <h4 className="summary-title">Active Filters:</h4>
          <div className="active-filters-list">
            {(filters.priceRange.min > 0 || filters.priceRange.max < 50000) && (
              <span className="active-filter-tag">
                ₹{filters.priceRange.min.toLocaleString()} - ₹{filters.priceRange.max.toLocaleString()}
              </span>
            )}
            {filters.brands.map((brand) => (
              <span key={brand} className="active-filter-tag">
                {brand}
                <button
                  className="remove-filter"
                  onClick={() => handleBrandToggle(brand)}
                  aria-label={`Remove ${brand} filter`}
                >
                  ×
                </button>
              </span>
            ))}
            {filters.categories.map((category) => (
              <span key={category} className="active-filter-tag">
                {category}
                <button
                  className="remove-filter"
                  onClick={() => handleCategoryToggle(category)}
                  aria-label={`Remove ${category} filter`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};

