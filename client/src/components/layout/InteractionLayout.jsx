import { usePersonalization } from '../../hooks/usePersonalization';
import { PersonalizedNav } from '../navigation/PersonalizedNav';
import './Layout.css';

export const InteractionLayout = ({ children }) => {
  const { uiConfig, uiReorganization } = usePersonalization();
  const theme = uiConfig?.theme || {};

  // Get section order from uiReorganization
  const sectionOrder = uiReorganization?.sectionOrder || ['quickAccess', 'products'];
  const showQuickView = uiReorganization?.showQuickView !== false;

  return (
    <div 
      className="layout interaction-layout masonry-layout" 
      style={{
        '--primary-color': theme.primaryColor || '#8b5cf6',
        '--secondary-color': theme.secondaryColor || '#a78bfa',
        '--bg-color': theme.backgroundColor || '#fef3c7',
        '--text-color': theme.textColor || '#1e293b',
        '--accent-color': theme.accentColor || '#c084fc',
        '--border-radius': theme.borderRadius || '12px',
        '--spacing': theme.spacing === 'compact' ? '0.5rem' : theme.spacing === 'normal' ? '1rem' : '1.5rem',
        '--font-size': theme.fontSize === 'large' ? '1.1rem' : '0.95rem',
        '--font-weight': theme.fontWeight === 'bold' ? '600' : '400',
        '--animation-intensity': theme.animationIntensity || 'high',
        '--gradient': theme.gradient || 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
        '--shadow-color': theme.shadowColor || 'rgba(139, 92, 246, 0.3)',
        '--border-width': theme.borderWidth || '2px',
        '--card-bg': theme.cardBackground || '#ffffff',
      }}
    >
      <PersonalizedNav />
      <main className="interaction-main">
        {/* Quick Access Section - Masonry Layout Intro */}
        {sectionOrder.includes('quickAccess') && (
        <section className="quick-access-section">
          <h2 className="section-title-minimal">Your Recent Interactions</h2>
            <p className="section-subtitle-minimal">Products you've engaged with most - arranged by interaction depth</p>
            {showQuickView && (
              <div className="interaction-badge">
                <span className="badge-icon">⚡</span>
                <span>Quick View Enabled</span>
              </div>
            )}
        </section>
        )}
        
        {children}
      </main>
    </div>
  );
};

