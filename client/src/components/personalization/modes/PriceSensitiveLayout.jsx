import React from 'react';
import { usePersonalization } from '../../../contexts/PersonalizationContext';
import { PriceAlert } from '../ui/PriceAlert';
import { ProductGrid } from '../ui/ProductGrid';
import { PersonalizedHeader } from '../ui/PersonalizedHeader';

export const PriceSensitiveLayout = ({ children, userSegment, priceSensitivity }) => {
  const { recommendations, trackBehavior } = usePersonalization();
  
  // Track view of price-sensitive content
  React.useEffect(() => {
    trackBehavior('view_price_focus', { 
      priceSensitivity,
      userSegment 
    });
  }, [priceSensitivity, trackBehavior, userSegment]);

  return (
    <div className="price-sensitive-layout">
      <PersonalizedHeader 
        title="Best Value Picks"
        subtitle="Great quality at the best prices"
        icon="💰"
      />
      
      <PriceAlert 
        budgetLevel={priceSensitivity}
        onBudgetUpdate={(newBudget) => {
          trackBehavior('update_budget', { newBudget });
        }}
      />
      
      <section className="top-deals">
        <h2>Top Value Picks</h2>
        <p className="subtitle">Best bang for your buck</p>
        <ProductGrid 
          products={recommendations?.bestValue} 
          variant="value"
        />
      </section>
      
      <section className="under-budget">
        <h2>Under ${recommendations?.budgetTier || '50'}</h2>
        <p className="subtitle">Quality products within your budget</p>
        <ProductGrid 
          products={recommendations?.underBudget} 
          variant="budget"
        />
      </section>
      
      <section className="price-drops">
        <h2>Price Drops</h2>
        <p className="subtitle">Recently reduced prices</p>
        <ProductGrid 
          products={recommendations?.priceDrops} 
          variant="sale"
        />
      </section>
      
      {children}
      
      <style jsx>{`
        .price-sensitive-layout {
          --primary-color: #00b96b;
          --secondary-color: #f6ffed;
          --accent-color: #ffa940;
          --text-color: #1a1a1a;
          --light-text: #666;
          --border-radius: 12px;
          --box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }
        
        .top-deals,
        .under-budget,
        .price-drops {
          margin: 2rem 0;
          padding: 1.5rem;
          background: white;
          border-radius: var(--border-radius);
          box-shadow: var(--box-shadow);
        }
        
        h2 {
          color: var(--primary-color);
          margin: 0 0 0.5rem 0;
          font-size: 1.5rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .subtitle {
          color: var(--light-text);
          margin: 0 0 1.5rem 0;
          font-size: 0.95rem;
        }
        
        .price-drops h2::after {
          content: '🔽';
          font-size: 1.2em;
        }
        
        @media (max-width: 768px) {
          .top-deals,
          .under-budget,
          .price-drops {
            padding: 1rem;
            margin: 1rem 0;
          }
          
          h2 {
            font-size: 1.25rem;
          }
          
          .subtitle {
            font-size: 0.85rem;
          }
        }
      `}</style>
    </div>
  );
};
