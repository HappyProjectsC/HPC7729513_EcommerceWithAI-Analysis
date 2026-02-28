import React from 'react';
import { usePersonalization } from '../../../contexts/PersonalizationContext';
import { ProductGrid } from '../ui/ProductGrid';
import { PersonalizedHeader } from '../ui/PersonalizedHeader';

export const DefaultLayout = ({ children, userSegment }) => {
  const { recommendations, trackBehavior } = usePersonalization();
  
  // Track view of default layout
  React.useEffect(() => {
    trackBehavior('view_default_layout', { userSegment });
  }, [trackBehavior, userSegment]);

  return (
    <div className="default-layout">
      <PersonalizedHeader 
        title={userSegment === 'guest' ? 'Welcome to Our Store' : 'Welcome Back'}
        subtitle={userSegment === 'guest' 
          ? 'Sign in for personalized recommendations' 
          : 'Here\'s what we found for you'}
        icon={userSegment === 'guest' ? '👋' : '✨'}
      />
      
      {recommendations?.featured && (
        <section className="featured-section">
          <h2>Featured Products</h2>
          <ProductGrid 
            products={recommendations.featured} 
            variant="featured"
          />
        </section>
      )}
      
      {recommendations?.trending && (
        <section className="trending-now">
          <h2>Trending Now</h2>
          <ProductGrid 
            products={recommendations.trending} 
            variant="trending"
          />
        </section>
      )}
      
      {recommendations?.newArrivals && (
        <section className="new-arrivals">
          <h2>New Arrivals</h2>
          <ProductGrid 
            products={recommendations.newArrivals} 
            variant="new"
          />
        </section>
      )}
      
      {children}
      
      <style jsx>{`
        .default-layout {
          --primary-color: #722ed1;
          --secondary-color: #f9f0ff;
          --accent-color: #9254de;
          --text-color: #1a1a1a;
          --light-text: #666;
          --border-radius: 12px;
          --box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }
        
        .featured-section,
        .trending-now,
        .new-arrivals {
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
          border-bottom: 2px solid var(--secondary-color);
          padding-bottom: 0.5rem;
          display: inline-block;
        }
        
        .trending-now h2::after {
          content: '🔥';
          margin-left: 0.5rem;
        }
        
        .new-arrivals h2::after {
          content: '🆕';
          margin-left: 0.5rem;
        }
        
        @media (max-width: 768px) {
          .featured-section,
          .trending-now,
          .new-arrivals {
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
