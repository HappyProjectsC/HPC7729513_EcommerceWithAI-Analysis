import { createContext, useContext, useState } from 'react';

const PriceFilterContext = createContext();

export const usePriceFilter = () => {
  const context = useContext(PriceFilterContext);
  if (!context) {
    // Return default values if context is not available
    return {
      priceRange: { min: 0, max: 50000 },
      setPriceRange: () => {},
    };
  }
  return context;
};

export const PriceFilterProvider = ({ children, initialRange = { min: 0, max: 50000 } }) => {
  const [priceRange, setPriceRange] = useState(initialRange);

  return (
    <PriceFilterContext.Provider value={{ priceRange, setPriceRange }}>
      {children}
    </PriceFilterContext.Provider>
  );
};

