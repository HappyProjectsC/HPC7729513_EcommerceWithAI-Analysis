import { useState, useEffect } from 'react';
import './PriceFilter.css';

export const PriceFilter = ({ onFilterChange, defaultRange = { min: 0, max: 50000 } }) => {
  const [priceRange, setPriceRange] = useState(defaultRange);

  // Sync with defaultRange prop changes
  useEffect(() => {
    setPriceRange(defaultRange);
  }, [defaultRange.min, defaultRange.max]);

  const handleRangeChange = (min, max) => {
    const newRange = { min, max };
    setPriceRange(newRange);
    if (onFilterChange) {
      onFilterChange(newRange);
    }
  };

  const quickFilters = [
    { label: 'Under ₹1,000', min: 0, max: 1000 },
    { label: '₹1,000 - ₹5,000', min: 1000, max: 5000 },
    { label: '₹5,000 - ₹10,000', min: 5000, max: 10000 },
    { label: '₹10,000 - ₹20,000', min: 10000, max: 20000 },
    { label: 'Over ₹20,000', min: 20000, max: 50000 },
  ];

  return (
    <div className="price-filter">
      <div className="price-filter-header">
        <h3 className="price-filter-title">Filter by Price</h3>
        <span className="price-range-display">
          ₹{priceRange.min.toLocaleString()} - ₹{priceRange.max.toLocaleString()}
        </span>
      </div>
      
      <div className="price-slider-container">
        <div className="price-slider-wrapper">
          <input
            type="range"
            min="0"
            max="50000"
            step="500"
            value={priceRange.min}
            onChange={(e) => handleRangeChange(Number(e.target.value), priceRange.max)}
            className="price-slider price-slider-min"
          />
          <input
            type="range"
            min="0"
            max="50000"
            step="500"
            value={priceRange.max}
            onChange={(e) => handleRangeChange(priceRange.min, Number(e.target.value))}
            className="price-slider price-slider-max"
          />
        </div>
      </div>

      <div className="quick-price-filters">
        {quickFilters.map((filter) => (
          <button
            key={filter.label}
            className={`quick-filter-btn ${priceRange.min === filter.min && priceRange.max === filter.max ? 'active' : ''}`}
            onClick={() => handleRangeChange(filter.min, filter.max)}
          >
            {filter.label}
          </button>
        ))}
      </div>
    </div>
  );
};

