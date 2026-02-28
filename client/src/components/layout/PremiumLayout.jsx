import { usePersonalization } from '../../hooks/usePersonalization';
import { PersonalizedNav } from '../navigation/PersonalizedNav';
import './Layout.css';

export const PremiumLayout = ({ children }) => {
  const { uiConfig } = usePersonalization();
  const theme = uiConfig?.theme || {};

  return (
    <div 
      className="layout premium-layout" 
      style={{
        '--primary-color': theme.primaryColor || '#1e293b',
        '--secondary-color': theme.secondaryColor || '#334155',
        '--bg-color': theme.backgroundColor || '#fafafa',
        '--text-color': theme.textColor || '#0f172a',
        '--accent-color': theme.accentColor || '#475569',
        '--border-radius': theme.borderRadius || '4px',
        '--spacing': theme.spacing === 'compact' ? '2rem' : theme.spacing === 'normal' ? '3rem' : '4rem',
        '--font-size': theme.fontSize === 'large' ? '1.2rem' : '1rem',
        '--font-weight': theme.fontWeight === 'bold' ? '500' : '400',
        '--animation-intensity': theme.animationIntensity || 'low',
        '--gradient': theme.gradient || 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
        '--shadow-color': theme.shadowColor || 'rgba(30, 41, 59, 0.1)',
        '--border-width': theme.borderWidth || '1px',
        '--card-bg': theme.cardBackground || '#ffffff',
      }}
    >
      <PersonalizedNav />
      <main className="premium-main">
        {children}
      </main>
    </div>
  );
};

