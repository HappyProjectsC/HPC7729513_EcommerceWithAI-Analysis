import { useState, useEffect } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import { PersonalizedNav } from '../navigation/PersonalizedNav';
import { personalizationService } from '../../services/personalizationService';
import './Layout.css';

export const ExplorationLayout = ({ children }) => {
  const { uiConfig, uiReorganization } = usePersonalization();
  const theme = uiConfig?.theme || {};
  const [topCategories, setTopCategories] = useState([]);
  const [behaviorData, setBehaviorData] = useState(null);

  useEffect(() => {
    const fetchCategoryData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const data = await personalizationService.getBehaviorData();
          setBehaviorData(data);
          setTopCategories(data?.topCategories || []);
        }
      } catch (error) {
        if (error.response?.status !== 401) {
          console.error('Error fetching category data:', error);
        }
      }
    };
    fetchCategoryData();
  }, []);

  const handleCategoryClick = (category) => {
    // Dispatch event for behavior tracking
    window.dispatchEvent(new CustomEvent('category:navigate', {
      detail: { category, timeSpent: 0 }
    }));
  };

  // Get section order from uiReorganization
  const sectionOrder = uiReorganization?.sectionOrder || ['categoryCarousel', 'discovery', 'products'];
  const showCategorySections = uiReorganization?.showCategorySections !== false && topCategories.length > 0;
  const categorySections = uiReorganization?.categorySections || topCategories.map(({ category, count }) => ({
    category,
    position: 'carousel',
    count
  }));

  return (
    <div 
      className="layout exploration-layout carousel-layout" 
      style={{
        '--primary-color': theme.primaryColor || '#06b6d4',
        '--secondary-color': theme.secondaryColor || '#22d3ee',
        '--bg-color': theme.backgroundColor || '#f0f9ff',
        '--text-color': theme.textColor || '#0f172a',
        '--accent-color': theme.accentColor || '#14b8a6',
        '--border-radius': theme.borderRadius || '12px',
        '--spacing': theme.spacing === 'compact' ? '1rem' : theme.spacing === 'normal' ? '1.5rem' : '2rem',
        '--font-size': theme.fontSize === 'large' ? '1.15rem' : '1rem',
        '--font-weight': theme.fontWeight === 'bold' ? '500' : '400',
        '--animation-intensity': theme.animationIntensity || 'medium',
        '--gradient': theme.gradient || 'linear-gradient(135deg, #06b6d4 0%, #22d3ee 100%)',
        '--shadow-color': theme.shadowColor || 'rgba(6, 182, 212, 0.2)',
        '--border-width': theme.borderWidth || '2px',
        '--card-bg': theme.cardBackground || '#ffffff',
      }}
    >
      <PersonalizedNav />
      <main className="exploration-main">
        {/* Category Carousel */}
        {sectionOrder.includes('categoryCarousel') && showCategorySections && (
          <section className="category-carousel-section">
            <h2 className="carousel-title">🔍 Explore Categories</h2>
            <div className="category-carousel">
              {categorySections.slice(0, 5).map(({ category, count }) => (
                <button
                  key={category}
                  className="category-carousel-item"
                  onClick={() => handleCategoryClick(category)}
                >
                  <span className="category-name">{category}</span>
                  <span className="category-count">{count || 0} items</span>
                </button>
              ))}
            </div>
          </section>
        )}
        
        {/* Discovery Section */}
        {sectionOrder.includes('discovery') && (
        <section className="discovery-section">
            <h2 className="discovery-title">✨ Discover New Products</h2>
          <p className="discovery-subtitle">Explore products from categories you've shown interest in</p>
        </section>
        )}
        
        {children}
      </main>
    </div>
  );
};

