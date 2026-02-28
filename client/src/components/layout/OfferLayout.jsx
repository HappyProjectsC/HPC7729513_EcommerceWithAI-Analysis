import { useState, useEffect } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import { useAuth } from '../../hooks/useAuth';
import { PersonalizedNav } from '../navigation/PersonalizedNav';
import api from '../../services/api';
import './Layout.css';

export const OfferLayout = ({ children }) => {
  const { uiConfig, uiReorganization } = usePersonalization();
  const { user } = useAuth();
  const theme = uiConfig?.theme || {};
  const [activeOffers, setActiveOffers] = useState([]);

  useEffect(() => {
    const fetchOffers = async () => {
      // Only fetch offers if user is authenticated
      if (!user) {
        setActiveOffers([]);
        return;
      }
      
      try {
        const response = await api.get('/offers?active=true');
        setActiveOffers(response.data.offers || []);
      } catch (error) {
        // Silently handle 401 (unauthorized) - user is not logged in
        if (error.response?.status === 401) {
          setActiveOffers([]);
          return;
        }
        // Only log non-auth errors
        if (error.response?.status !== 401) {
          console.error('Error fetching offers:', error);
        }
      }
    };
    fetchOffers();
  }, [user]);

  // Get banner focus from uiReorganization
  const bannerFocus = uiReorganization?.bannerFocus || 'floating';

  return (
    <div 
      className="layout offer-layout" 
      style={{
        '--primary-color': theme.primaryColor || '#dc2626',
        '--secondary-color': theme.secondaryColor || '#ef4444',
        '--bg-color': theme.backgroundColor || '#fff1f2',
        '--text-color': theme.textColor || '#1f2937',
        '--accent-color': theme.accentColor || '#f59e0b',
        '--border-radius': theme.borderRadius || '8px',
        '--spacing': theme.spacing === 'compact' ? '1rem' : theme.spacing === 'normal' ? '1.5rem' : '2rem',
        '--font-size': theme.fontSize === 'large' ? '1.3rem' : '1rem',
        '--font-weight': theme.fontWeight === 'bold' ? '900' : '700',
        '--animation-intensity': theme.animationIntensity || 'high',
        '--gradient': theme.gradient || 'linear-gradient(135deg, #dc2626 0%, #f5576c 100%)',
        '--shadow-color': theme.shadowColor || 'rgba(220, 38, 38, 0.3)',
        '--border-width': theme.borderWidth || '3px',
        '--card-bg': theme.cardBackground || '#ffffff',
      }}
    >
      <PersonalizedNav />
      
      {/* Top Banner - Aggressive, Bold */}
      {bannerFocus === 'top' && activeOffers.length > 0 && (
        <div className="offer-top-banner">
          <span className="flash-text">⚡ FLASH SALE NOW ON ⚡</span>
          <span className="flash-text">UP TO {Math.max(...activeOffers.map(o => o.discount))}% OFF</span>
          <span className="flash-text">LIMITED TIME ONLY</span>
        </div>
      )}

      <main className="offer-main">
        {/* Floating Banner */}
        {bannerFocus === 'floating' && activeOffers.length > 0 && (
          <div className="offer-floating-banner">
            <div className="floating-banner-content">
              <span className="floating-icon">🔥</span>
              <div className="floating-text">
                <strong>MEGA DEALS!</strong> Up to {Math.max(...activeOffers.map(o => o.discount))}% OFF
              </div>
              <span className="floating-icon">🔥</span>
            </div>
          </div>
        )}

        {/* Deal Highlights Section */}
        {uiReorganization?.showOfferBlocks && (
          <section className="deal-highlights-section">
            <h2 className="deal-highlights-title">🔥 Today's Best Deals 🔥</h2>
            <p className="deal-highlights-subtitle">Don't miss these exclusive offers!</p>
          </section>
        )}
        
        {children}
      </main>
    </div>
  );
};
