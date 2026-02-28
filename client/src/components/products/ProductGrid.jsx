import { usePersonalization } from '../../hooks/usePersonalization';
import { ProductCard } from './ProductCard';
import './ProductGrid.css';

export const ProductGrid = ({ products = [], uiReorganization = null }) => {
  const { uiConfig, personalizationMode } = usePersonalization();
  const gridConfig = uiConfig?.layout?.productGrid || { columns: 4, spacing: 'normal' };
  
  // Aggressively apply UI reorganization config - prioritize it over mode defaults
  const layoutStructure = uiReorganization?.layoutStructure || (() => {
    // Fallback to mode-based layout only if no uiReorganization provided
    switch (personalizationMode) {
      case 'brand': return 'grid';
      case 'offer': return 'grid';
      case 'price': return 'grid';
      case 'interaction': return 'masonry';
      case 'exploration': return 'carousel';
      default: return 'grid';
    }
  })();
  
  const cardProminence = uiReorganization?.productCardProminence || (() => {
    switch (personalizationMode) {
      case 'brand': return 'featured';
      case 'offer': return 'featured';
      case 'price': return 'normal';
      case 'interaction': return 'normal';
      case 'exploration': return 'featured';
      default: return 'normal';
    }
  })();

  const getGridStyle = () => {
    // Apply spacing based on card prominence and layout structure
    const baseStyle = {
      gap: gridConfig.spacing === 'compact' ? '1rem' : gridConfig.spacing === 'wide' ? '2.5rem' : '2rem',
    };

    // Dramatic spacing differences based on layout structure
    if (layoutStructure === 'masonry') {
      return {
        ...baseStyle,
        gap: '1rem',
        padding: '1rem 0',
      };
    } else if (layoutStructure === 'carousel') {
      return {
        ...baseStyle,
        gap: '1.5rem',
        padding: '1.5rem 0',
      };
    } else if (cardProminence === 'hero') {
      return {
        ...baseStyle,
        gap: '3rem',
        padding: '2.5rem 0',
      };
    } else if (cardProminence === 'featured') {
      return {
        ...baseStyle,
        gap: '2.5rem',
        padding: '2rem 0',
      };
    } else if (cardProminence === 'minimal') {
      return {
        ...baseStyle,
        gap: '1rem',
        padding: '1rem 0',
      };
    } else if (personalizationMode === 'brand') {
      return {
        ...baseStyle,
        gap: '3rem',
        padding: '2rem 0',
      };
    } else if (personalizationMode === 'offer') {
      return {
        ...baseStyle,
        gap: '1.5rem',
        padding: '1rem 0',
      };
    } else {
      return {
        ...baseStyle,
        gap: '2rem',
        padding: '1.5rem 0',
      };
    }
  };

  const gridClass = `product-grid product-grid-${personalizationMode} product-grid-${layoutStructure} product-card-prominence-${cardProminence}`;

  // Render different layouts based on UI reorganization config
  if (layoutStructure === 'masonry') {
    return (
      <div className={gridClass} style={getGridStyle()}>
        {products.map((product) => (
          <ProductCard 
            key={product._id || product.id} 
            product={product}
            cardProminence={cardProminence}
          />
        ))}
      </div>
    );
  }

  if (layoutStructure === 'carousel') {
    return (
      <div className={gridClass} style={getGridStyle()}>
        <div className="carousel-container">
          {products.map((product) => (
            <ProductCard 
              key={product._id || product.id} 
              product={product}
              cardProminence={cardProminence}
            />
          ))}
        </div>
      </div>
    );
  }

  if (layoutStructure === 'list') {
    return (
      <div className={gridClass} style={getGridStyle()}>
        {products.map((product) => (
          <ProductCard 
            key={product._id || product.id} 
            product={product}
            cardProminence={cardProminence}
          />
        ))}
      </div>
    );
  }

  // Default grid layout
  return (
    <div className={gridClass} style={getGridStyle()}>
      {products.map((product) => (
        <ProductCard 
          key={product._id || product.id} 
          product={product}
          cardProminence={cardProminence}
        />
      ))}
    </div>
  );
};

