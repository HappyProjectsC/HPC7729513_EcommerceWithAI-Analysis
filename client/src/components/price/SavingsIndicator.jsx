import './SavingsIndicator.css';

export const SavingsIndicator = ({ originalPrice, discountedPrice }) => {
  if (!originalPrice || !discountedPrice || discountedPrice >= originalPrice) {
    return null;
  }

  const savings = originalPrice - discountedPrice;
  const savingsPercent = Math.round(((savings / originalPrice) * 100));

  return (
    <div className="savings-indicator">
      <div className="savings-icon">💰</div>
      <div className="savings-content">
        <span className="savings-label">You Save</span>
        <span className="savings-amount">₹{savings.toFixed(2)}</span>
        <span className="savings-percent">({savingsPercent}% OFF)</span>
      </div>
    </div>
  );
};

