import React from 'react';

export const PersonalizedHeader = ({ title, subtitle, icon }) => {
  return (
    <header className="personalized-header">
      <div className="header-content">
        <div className="icon-container">
          <span className="icon">{icon}</span>
        </div>
        <div className="text-content">
          <h1>{title}</h1>
          <p className="subtitle">{subtitle}</p>
        </div>
      </div>
      
      <style jsx>{`
        .personalized-header {
          background: linear-gradient(135deg, var(--primary-color), var(--accent-color));
          color: white;
          padding: 2rem 1.5rem;
          border-radius: var(--border-radius);
          margin-bottom: 2rem;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
        }
        
        .header-content {
          display: flex;
          align-items: center;
          max-width: 1200px;
          margin: 0 auto;
        }
        
        .icon-container {
          background: rgba(255, 255, 255, 0.2);
          width: 64px;
          height: 64px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 1.5rem;
          flex-shrink: 0;
        }
        
        .icon {
          font-size: 2rem;
          line-height: 1;
        }
        
        .text-content h1 {
          margin: 0 0 0.5rem 0;
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.5px;
        }
        
        .subtitle {
          margin: 0;
          opacity: 0.9;
          font-size: 1.1rem;
          font-weight: 400;
        }
        
        @media (max-width: 768px) {
          .personalized-header {
            padding: 1.5rem 1rem;
            margin-bottom: 1.5rem;
          }
          
          .icon-container {
            width: 48px;
            height: 48px;
            margin-right: 1rem;
          }
          
          .icon {
            font-size: 1.5rem;
          }
          
          .text-content h1 {
            font-size: 1.5rem;
            margin-bottom: 0.25rem;
          }
          
          .subtitle {
            font-size: 1rem;
          }
        }
        
        @media (max-width: 480px) {
          .personalized-header {
            padding: 1.25rem 1rem;
            margin-bottom: 1.25rem;
          }
          
          .text-content h1 {
            font-size: 1.3rem;
          }
          
          .subtitle {
            font-size: 0.9rem;
          }
        }
      `}</style>
    </header>
  );
};
