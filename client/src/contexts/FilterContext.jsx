import { createContext, useContext, useState } from 'react';

const FilterContext = createContext();

export const useFilters = () => {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within FilterProvider');
  }
  return context;
};

export const FilterProvider = ({ children }) => {
  const [filters, setFilters] = useState({
    priceRange: { min: 0, max: 50000 },
    brands: [],
    categories: [],
    search: ''
  });

  const [appliedFilters, setAppliedFilters] = useState({
    priceRange: { min: 0, max: 50000 },
    brands: [],
    categories: []
  });

  const updatePriceRange = (min, max) => {
    setFilters(prev => ({
      ...prev,
      priceRange: { min, max }
    }));
  };

  const toggleBrand = (brand) => {
    setFilters(prev => {
      const brands = prev.brands.includes(brand)
        ? prev.brands.filter(b => b !== brand)
        : [...prev.brands, brand];
      return { ...prev, brands };
    });
  };

  const toggleCategory = (category) => {
    setFilters(prev => {
      const categories = prev.categories.includes(category)
        ? prev.categories.filter(c => c !== category)
        : [...prev.categories, category];
      return { ...prev, categories };
    });
  };

  const clearBrands = () => {
    setFilters(prev => ({ ...prev, brands: [] }));
  };

  const clearCategories = () => {
    setFilters(prev => ({ ...prev, categories: [] }));
  };

  const clearAllFilters = () => {
    const defaultFilters = {
      priceRange: { min: 0, max: 50000 },
      brands: [],
      categories: [],
      search: ''
    };
    setFilters(defaultFilters);
    setAppliedFilters(defaultFilters);
  };

  const applyFilters = () => {
    setAppliedFilters({ ...filters });
  };

  const hasActiveFilters = () => {
    return (
      filters.priceRange.min > 0 ||
      filters.priceRange.max < 50000 ||
      filters.brands.length > 0 ||
      filters.categories.length > 0
    );
  };

  return (
    <FilterContext.Provider
      value={{
        filters,
        appliedFilters,
        updatePriceRange,
        toggleBrand,
        toggleCategory,
        clearBrands,
        clearCategories,
        clearAllFilters,
        applyFilters,
        hasActiveFilters
      }}
    >
      {children}
    </FilterContext.Provider>
  );
};

