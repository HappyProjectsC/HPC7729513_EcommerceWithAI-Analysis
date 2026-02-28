import { useState } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import { useAuth } from '../../hooks/useAuth';
import './ModeIndicator.css';

export const ModeIndicator = () => {
  const [isVisible, setIsVisible] = useState(false);
  const { personalizationMode, uiConfig, uiReorganization, userSegment, analysis } = usePersonalization();
  const { user } = useAuth();
  
  // Only show for admins or in dev mode
  const isAdmin = user?.role === 'admin';
  const isDevMode = process.env.NODE_ENV === 'development';
  
  if (!isAdmin && !isDevMode) {
    return null;
  }

  return (
    <>
      <button 
        className="mode-indicator-toggle"
        onClick={() => setIsVisible(!isVisible)}
        aria-label="Toggle personalization mode indicator"
      >
        {isVisible ? '▼' : '▲'} Mode: {personalizationMode}
      </button>
      
      {isVisible && (
        <div className="mode-indicator-panel">
          <div className="mode-indicator-header">
            <h3>Personalization Debug Info</h3>
            <button onClick={() => setIsVisible(false)}>×</button>
          </div>
          
          <div className="mode-indicator-content">
            <div className="info-section">
              <h4>Current Mode</h4>
              <div className="info-value mode-badge">{personalizationMode}</div>
            </div>
            
            <div className="info-section">
              <h4>User Segment</h4>
              <div className="info-value segment-badge">{userSegment || 'guest'}</div>
            </div>
            
            {uiReorganization && (
              <div className="info-section">
                <h4>UI Reorganization Config</h4>
                <div className="config-details">
                  <div className="config-item">
                    <span className="config-label">Layout Structure:</span>
                    <span className="config-value">{uiReorganization.layoutStructure}</span>
                  </div>
                  <div className="config-item">
                    <span className="config-label">Card Prominence:</span>
                    <span className="config-value">{uiReorganization.productCardProminence}</span>
                  </div>
                  <div className="config-item">
                    <span className="config-label">Section Order:</span>
                    <span className="config-value">{uiReorganization.sectionOrder?.join(' → ')}</span>
                  </div>
                  <div className="config-item">
                    <span className="config-label">Banner Focus:</span>
                    <span className="config-value">{uiReorganization.bannerFocus}</span>
                  </div>
                  <div className="config-item">
                    <span className="config-label">Filter Visibility:</span>
                    <span className="config-value">{uiReorganization.filterVisibility}</span>
                  </div>
                  <div className="config-item">
                    <span className="config-label">Default Sort:</span>
                    <span className="config-value">{uiReorganization.defaultSort}</span>
                  </div>
                </div>
              </div>
            )}
            
            {analysis && (
              <div className="info-section">
                <h4>Behavior Insights</h4>
                <div className="insights-details">
                  {analysis.priceSensitivity && (
                    <div className="insight-item">
                      <span className="insight-label">Price Sensitivity:</span>
                      <span className="insight-value">{analysis.priceSensitivity}</span>
                    </div>
                  )}
                  {analysis.topBrands && analysis.topBrands.length > 0 && (
                    <div className="insight-item">
                      <span className="insight-label">Top Brands:</span>
                      <span className="insight-value">{analysis.topBrands.join(', ')}</span>
                    </div>
                  )}
                  {analysis.topCategories && analysis.topCategories.length > 0 && (
                    <div className="insight-item">
                      <span className="insight-label">Top Categories:</span>
                      <span className="insight-value">{analysis.topCategories.join(', ')}</span>
                    </div>
                  )}
                  {analysis.avgDwellTime !== undefined && (
                    <div className="insight-item">
                      <span className="insight-label">Avg Dwell Time:</span>
                      <span className="insight-value">{Math.round(analysis.avgDwellTime)}ms</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {uiConfig && (
              <div className="info-section">
                <h4>Theme Config</h4>
                <div className="theme-preview">
                  <div 
                    className="theme-color-box"
                    style={{ backgroundColor: uiConfig.theme?.primaryColor }}
                    title={`Primary: ${uiConfig.theme?.primaryColor}`}
                  />
                  <div 
                    className="theme-color-box"
                    style={{ backgroundColor: uiConfig.theme?.secondaryColor }}
                    title={`Secondary: ${uiConfig.theme?.secondaryColor}`}
                  />
                  <div 
                    className="theme-color-box"
                    style={{ backgroundColor: uiConfig.theme?.accentColor }}
                    title={`Accent: ${uiConfig.theme?.accentColor}`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

