import { CountdownTimer } from './CountdownTimer';
import './FlashSaleBanner.css';

export const FlashSaleBanner = ({ offer, products = [] }) => {
  if (!offer || products.length === 0) return null;

  const endTime = new Date(offer.validTo);

  return (
    <section className="flash-sale-banner">
      <div className="flash-sale-content">
        <div className="flash-sale-header">
          <div className="flash-sale-icon">⚡</div>
          <div className="flash-sale-text">
            <h2 className="flash-sale-title">FLASH SALE</h2>
            <p className="flash-sale-subtitle">Limited Time Offers - Don't Miss Out!</p>
          </div>
        </div>
        <div className="flash-sale-timer">
          <CountdownTimer endTime={endTime} />
        </div>
        <div className="flash-sale-stats">
          <span className="flash-sale-count">{products.length} Products</span>
          <span className="flash-sale-discount">Up to {offer.discount}% OFF</span>
        </div>
      </div>
    </section>
  );
};

