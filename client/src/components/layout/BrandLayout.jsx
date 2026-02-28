import { useState, useEffect } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import { PersonalizedNav } from '../navigation/PersonalizedNav';
import { BrandHero } from '../brand/BrandHero';
import { personalizationService } from '../../services/personalizationService';
import './Layout.css';

export const BrandLayout = ({ children }) => {
  const { uiConfig, uiReorganization } = usePersonalization();
  const theme = uiConfig?.theme || {};
  const [topBrands, setTopBrands] = useState([]);
  const [behaviorData, setBehaviorData] = useState(null);

  useEffect(() => {
    const fetchBrandData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const data = await personalizationService.getBehaviorData();
          setBehaviorData(data);
          setTopBrands(data?.topBrands || []);
        }
      } catch (error) {
        if (error.response?.status !== 401) {
          console.error('Error fetching brand data:', error);
        }
      }
    };
    fetchBrandData();
  }, []);

  // Get section order from uiReorganization
  const sectionOrder = uiReorganization?.sectionOrder || ['brandHero', 'brandSections', 'products'];
  const showBrandSections = uiReorganization?.showBrandSections !== false && topBrands.length > 0;

  return (
    <div 
      className="layout brand-layout" 
      style={{
        '--primary-color': theme.primaryColor || '#6366f1',
        '--secondary-color': theme.secondaryColor || '#8b5cf6',
        '--bg-color': theme.backgroundColor || '#faf5ff',
        '--text-color': theme.textColor || '#1e293b',
        '--accent-color': theme.accentColor || '#a78bfa',
        '--border-radius': theme.borderRadius || '16px',
        '--spacing': theme.spacing === 'generous' ? '3rem' : theme.spacing === 'normal' ? '2rem' : '1rem',
        '--font-size': theme.fontSize === 'large' ? '1.2rem' : '1rem',
        '--font-weight': theme.fontWeight === 'bold' ? '700' : '400',
        '--animation-intensity': theme.animationIntensity || 'low',
        '--gradient': theme.gradient || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        '--shadow-color': theme.shadowColor || 'rgba(99, 102, 241, 0.2)',
        '--border-width': theme.borderWidth || '2px',
        '--card-bg': theme.cardBackground || '#ffffff',
      }}
    >
      <PersonalizedNav />
      <main className="brand-main">
        {/* Render sections based on sectionOrder */}
        {sectionOrder.includes('brandHero') && topBrands.length > 0 && (
          <BrandHero topBrands={topBrands} />
        )}
        
        {sectionOrder.includes('brandSections') && showBrandSections && (
          <section className="brand-sections-intro">
            <h2 className="brand-sections-title">Your Favorite Brands</h2>
            <p className="brand-sections-subtitle">Discover products from brands you love</p>
          </section>
        )}
        
        {children}
      </main>
    </div>
  );
};
