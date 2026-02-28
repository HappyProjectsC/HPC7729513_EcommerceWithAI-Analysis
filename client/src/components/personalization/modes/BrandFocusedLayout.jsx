import React from 'react';
import { usePersonalization } from '../../../contexts/PersonalizationContext';
import { BrandShowcase } from '../ui/BrandShowcase';
import { ProductGrid } from '../ui/ProductGrid';
import { PersonalizedHeader } from '../ui/PersonalizedHeader';

export const BrandFocusedLayout = ({ children, userSegment, priceSensitivity }) => {
  const { recommendations, trackBehavior } = usePersonalization();
  
  // Track view of brand-focused content
  React.useEffect(() => {
    trackBehavior('view_brand_focus', { 
      brand: recommendations?.brands?.[0],
      userSegment 
    });
  }, [recommendations?.brands, trackBehavior, userSegment]);

  return (
    <div className="brand-focused-layout">
      <PersonalizedHeader 
        title={`Your Favorite Brands`}
        subtitle={`Discover more from brands you love`}
        icon="🛍️"
      />
      
      <BrandShowcase brands={recommendations?.brands || []} />
      
      <section className="featured-brands">
        <h2>Featured from Your Brands</h2>
        <ProductGrid 
          products={recommendations?.products?.filter(p => 
            recommendations.brands?.includes(p.brand)
          )} 
          variant="brand"
        />
      </section>
      
      <section className="new-arrivals">
        <h2>New Arrivals</h2>
        <ProductGrid 
          products={recommendations?.newArrivals} 
          variant="compact"
        />
      </section>
      
      {children}
      
      <style jsx>{`
        .brand-focused-layout {
          --primary-color: #4a6bff;
          --secondary-color: #f5f7ff;
          --accent-color: #ff6b6b;
          --text-color: #1a1a1a;
          --light-text: #666;
          --border-radius: 12px;
          --box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }
        
        .featured-brands, .new-arrivals {
          margin: 2rem 0;
          padding: 1.5rem;
          background: white;
          border-radius: var(--border-radius);
          box-shadow: var(--box-shadow);
        }
        
        h2 {
          color: var(--primary-color);
          margin-bottom: 1.5rem;
          font-size: 1.5rem;
          font-weight: 700;
        }
        
        @media (max-width: 768px) {
          .featured-brands, .new-arrivals {
            padding: 1rem;
            margin: 1rem 0;
          }
          
          h2 {
            font-size: 1.25rem;
          }
        }
      `}</style>
    </div>
  );
};
