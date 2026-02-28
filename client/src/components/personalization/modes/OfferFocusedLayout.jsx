import React from 'react';
import { usePersonalization } from '../../../contexts/PersonalizationContext';
import { OfferBanner } from '../ui/OfferBanner';
import { ProductGrid } from '../ui/ProductGrid';
import { PersonalizedHeader } from '../ui/PersonalizedHeader';

export const OfferFocusedLayout = ({ children, userSegment, priceSensitivity }) => {
  const { recommendations, trackBehavior } = usePersonalization();
  
  // Track view of offer-focused content
  React.useEffect(() => {
    trackBehavior('view_offer_focus', { 
      offerCount: recommendations?.offers?.length || 0,
      userSegment 
    });
  }, [recommendations?.offers, trackBehavior, userSegment]);

  return (
    <div className="offer-focused-layout">
      <OfferBanner 
        offers={recommendations?.offers || []} 
        userSegment={userSegment}
      />
      
      <PersonalizedHeader 
        title="Today's Best Deals"
        subtitle="Handpicked just for you"
        icon="🎯"
      />
      
      <section className="featured-deals">
        <ProductGrid 
          products={recommendations?.featuredDeals} 
          variant="offer"
        />
      </section>
      
      <section className="time-sensitive">
        <h2>Ending Soon</h2>
        <ProductGrid 
          products={recommendations?.endingSoon} 
          variant="countdown"
        />
      </section>
      
      {recommendations?.recentlyViewed?.length > 0 && (
        <section className="recently-viewed">
          <h2>Recently Viewed</h2>
          <ProductGrid 
            products={recommendations.recentlyViewed} 
            variant="compact"
          />
        </section>
      )}
      
      {children}
      
      <style jsx>{`
        .offer-focused-layout {
          --primary-color: #ff4d4f;
          --secondary-color: #fff2f0;
          --accent-color: #ffa940;
          --text-color: #1a1a1a;
          --light-text: #666;
          --border-radius: 12px;
          --box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }
        
        .featured-deals, 
        .time-sensitive,
        .recently-viewed {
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
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .time-sensitive h2::after {
          content: '⏰';
          font-size: 1.2em;
        }
        
        @media (max-width: 768px) {
          .featured-deals, 
          .time-sensitive,
          .recently-viewed {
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
